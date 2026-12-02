import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { audioContext, audioTimeFor, click, createBus, noteTone } from "./audio";
import { backingVoices, ticksPerBar, ticksPerBeat, type Backing, type Harmony } from "./backing";
import { exerciseFor, type Range, type Settings } from "./exercises";

const lookahead = 0.12;
const grace = 0.04;

/**
 * Schedules the metronome and backing. Times are aligned to when sound is heard, so a timed
 * run's beat one at `run.startAt` is the moment the player hears it.
 */
export function usePracticeAudio({
	settings,
	metronome,
	run,
	chord,
	backing,
	volume,
	clickVolume,
	swing,
}: {
	settings: Settings;
	metronome: boolean;
	/** The active run's start, and its length in beats when it is graded against the clock. */
	run: { startAt: number; length: number | null } | null;
	chord: Harmony | null;
	backing: Backing;
	volume: number;
	clickVolume: number;
	swing: boolean;
}) {
	const [beat, setBeat] = useState(-1);
	const [error, setError] = useState(false);
	const runStart = run?.startAt ?? null;
	const timedBeats = run?.length ?? null;
	const clicks = metronome || timedBeats !== null;
	const activeBacking = run === null ? "Off" : backing;
	const bpm = settings.bpm;
	/** Where the last scheduler left off, so a tempo change continues from the same beat. */
	const anchor = useRef<{ key: number | null; tick: number; at: number } | null>(null);
	const sound = useEffectEvent(
		(context: AudioContext, output: AudioNode, at: number, tick: number, beatLength: number) => {
			if (clicks && tick % ticksPerBeat === 0) {
				click(context, at, tick % ticksPerBar === 0, output, clickVolume);
			}
			if (activeBacking === "Off" || tick < 0) {
				return;
			}
			for (const voice of backingVoices(settings, chord, tick, backing, swing)) {
				noteTone(
					context,
					at,
					voice.note,
					voice.length * beatLength,
					voice.level * volume,
					output,
					voice.instrument,
				);
			}
		},
	);

	useEffect(() => {
		if (!clicks && activeBacking === "Off") {
			anchor.current = null;
			return;
		}
		let disposed = false;
		let timer: ReturnType<typeof setInterval> | undefined;
		let close: (() => void) | undefined;
		async function schedule() {
			try {
				const context = await audioContext();
				if (disposed) {
					return;
				}
				setError(false);
				const output = createBus(context);
				close = output.close;
				const beatLength = 60 / bpm;
				const tickLength = beatLength / ticksPerBeat;
				const previous = anchor.current;
				const resume = timedBeats === null && previous?.key === runStart && previous !== null;
				const first = resume
					? previous.at - previous.tick * tickLength
					: runStart === null
						? context.currentTime + 0.06
						: audioTimeFor(context, runStart);
				const lowest = timedBeats === null ? 0 : -ticksPerBar;
				const end = timedBeats === null ? Infinity : timedBeats * ticksPerBeat;
				let tick = Math.max(lowest, Math.ceil((context.currentTime - first - grace) / tickLength));
				function update() {
					const now = context.currentTime;
					// Skip missed ticks after a suspended tab instead of queuing a burst of notes.
					tick = Math.max(tick, Math.ceil((now - first - grace) / tickLength));
					while (tick < end && first + tick * tickLength < now + lookahead) {
						sound(context, output.bus, Math.max(first + tick * tickLength, now), tick, beatLength);
						tick++;
					}
					anchor.current = { key: runStart, tick, at: first + tick * tickLength };
					const heard = audioTimeFor(context, performance.now());
					const current = Math.floor((heard - first) / tickLength);
					setBeat(
						current >= lowest && current < end
							? ((Math.floor(current / ticksPerBeat) % 4) + 4) % 4
							: -1,
					);
				}
				update();
				timer = setInterval(update, 25);
			} catch {
				if (!disposed) {
					setBeat(-1);
					setError(true);
				}
			}
		}
		void schedule();
		return () => {
			disposed = true;
			clearInterval(timer);
			close?.();
		};
	}, [activeBacking, bpm, clicks, timedBeats, runStart]);

	return { beat: clicks || activeBacking !== "Off" ? beat : -1, error };
}

export type PreviewOptions = {
	settings: Settings;
	range: Range;
	loop: boolean;
	countIn: boolean;
	backing: Backing;
	backingVolume: number;
	previewVolume: number;
	clickVolume: number;
	swing: boolean;
};

/** Plays a lick at the current tempo, optionally with a count-in, backing, and looping. */
export function useLickPreview() {
	const [status, setStatus] = useState<"idle" | "loading" | "playing" | "unavailable">("idle");
	const [noteIndex, setNoteIndex] = useState(-1);
	const cancel = useRef<(() => void) | null>(null);

	const stop = useCallback(() => {
		cancel.current?.();
		cancel.current = null;
		setStatus("idle");
		setNoteIndex(-1);
	}, []);

	useEffect(() => () => cancel.current?.(), []);

	async function play(options: PreviewOptions) {
		stop();
		setStatus("loading");
		let disposed = false;
		let timer: ReturnType<typeof setInterval> | undefined;
		let close: (() => void) | undefined;
		cancel.current = () => {
			disposed = true;
			clearInterval(timer);
			close?.();
		};
		try {
			const context = await audioContext();
			if (disposed) {
				return;
			}
			const output = createBus(context);
			close = output.close;
			const { settings } = options;
			const exercise = exerciseFor({ ...settings, timed: true }, options.range, options.swing);
			if (exercise.kind !== "notes" || !exercise.times) {
				stop();
				return;
			}
			const { notes, times, length = 4 } = exercise;
			const beatLength = 60 / settings.bpm;
			const tickLength = beatLength / ticksPerBeat;
			const loopTicks = length * ticksPerBeat;
			const noteTicks = times.map((beat) => Math.round(beat * ticksPerBeat));
			const lowest = options.countIn ? -ticksPerBar : 0;
			const first = context.currentTime + 0.08 - lowest * tickLength;
			const last = options.loop ? Infinity : loopTicks;
			let tick = lowest;
			setStatus("playing");
			function update() {
				const now = context.currentTime;
				while (tick < last && first + tick * tickLength < now + lookahead) {
					const at = Math.max(first + tick * tickLength, now);
					if (tick < 0) {
						if (tick % ticksPerBeat === 0) {
							click(context, at, tick % ticksPerBar === 0, output.bus, options.clickVolume);
						}
					} else {
						const position = tick % loopTicks;
						for (const [index, noteTick] of noteTicks.entries()) {
							if (noteTick === position) {
								const next = times[index + 1] ?? length;
								const duration = Math.min(0.85, (next - times[index]) * 0.9) * beatLength;
								noteTone(
									context,
									at,
									notes[index],
									duration,
									0.15 * options.previewVolume,
									output.bus,
								);
							}
						}
						for (const voice of backingVoices(
							settings,
							null,
							position,
							options.backing,
							options.swing,
						)) {
							noteTone(
								context,
								at,
								voice.note,
								voice.length * beatLength,
								voice.level * options.backingVolume,
								output.bus,
								voice.instrument,
							);
						}
					}
					tick++;
				}
				const heard = Math.floor((audioTimeFor(context, performance.now()) - first) / tickLength);
				if (heard >= last + ticksPerBeat) {
					stop();
					return;
				}
				const position = heard < 0 ? -1 : heard % loopTicks;
				let index = -1;
				for (const [candidate, noteTick] of noteTicks.entries()) {
					if (noteTick <= position) {
						index = candidate;
					}
				}
				setNoteIndex(index);
			}
			update();
			timer = setInterval(update, 25);
		} catch {
			if (!disposed) {
				stop();
				setStatus("unavailable");
			}
		}
	}
	return { status, noteIndex, play, stop };
}
