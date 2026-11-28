import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { audioContext, click, noteTone } from "./audio";
import { backingVoices, ticksPerBar, ticksPerBeat, type Backing } from "./backing";
import type { Settings } from "./exercises";
import { licks } from "./licks";

export function usePracticeAudio({
	settings,
	metronome,
	runStart,
	chordRoot,
	backing,
	volume,
}: {
	settings: Settings;
	metronome: boolean;
	runStart: number | null;
	chordRoot: number;
	backing: Backing;
	volume: number;
}) {
	const [beat, setBeat] = useState(-1);
	const rhythmBars = runStart !== null && settings.mode === "rhythm" ? settings.bars : null;
	const clicks = metronome || rhythmBars !== null;
	const activeBacking = runStart === null ? "Off" : backing;
	const bpm = settings.bpm;
	const accompany = useEffectEvent(
		(context: AudioContext, output: AudioNode, at: number, tick: number, beatLength: number) => {
			for (const voice of backingVoices(settings, chordRoot, tick, backing)) {
				noteTone(
					context,
					at,
					voice.note,
					voice.length * beatLength,
					voice.level * volume,
					output,
					voice.instrument === "bass" ? "triangle" : "sine",
				);
			}
		},
	);

	useEffect(() => {
		if (!clicks && activeBacking === "Off") {
			return;
		}
		let disposed = false;
		let timer: ReturnType<typeof setInterval> | undefined;
		let output: GainNode | undefined;
		async function schedule() {
			try {
				const context = await audioContext();
				if (disposed) {
					return;
				}
				const bus = context.createGain();
				bus.connect(context.destination);
				output = bus;
				const beatLength = 60 / bpm;
				const tickLength = beatLength / ticksPerBeat;
				const first =
					runStart === null
						? context.currentTime + 0.06
						: context.currentTime + (runStart - performance.now()) / 1000;
				const lowest = rhythmBars === null ? 0 : -ticksPerBar;
				const end = rhythmBars === null ? Infinity : rhythmBars * ticksPerBar;
				const grace = 0.04;
				let tick = Math.max(lowest, Math.ceil((context.currentTime - first - grace) / tickLength));
				function update() {
					const now = context.currentTime;
					// Skip missed ticks after a suspended tab instead of queuing a burst of notes.
					tick = Math.max(tick, Math.ceil((now - first - grace) / tickLength));
					while (tick < end && first + tick * tickLength < now + 0.12) {
						const at = Math.max(first + tick * tickLength, now);
						if (clicks && tick % ticksPerBeat === 0) {
							click(context, at, tick % ticksPerBar === 0, bus);
						}
						if (activeBacking !== "Off" && tick >= 0) {
							accompany(context, bus, at, tick, beatLength);
						}
						tick++;
					}
					const current = Math.floor((now - first) / tickLength);
					setBeat(
						current >= lowest && current < end ? (Math.floor(current / ticksPerBeat) + 4) % 4 : -1,
					);
				}
				update();
				timer = setInterval(update, 25);
			} catch {
				if (!disposed) {
					setBeat(-1);
				}
			}
		}
		void schedule();
		return () => {
			disposed = true;
			clearInterval(timer);
			output?.disconnect();
		};
	}, [activeBacking, bpm, clicks, rhythmBars, runStart]);

	return clicks || activeBacking !== "Off" ? beat : -1;
}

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

	async function play(settings: Settings) {
		stop();
		setStatus("loading");
		let disposed = false;
		let timer: ReturnType<typeof setInterval> | undefined;
		let bus: GainNode | undefined;
		cancel.current = () => {
			disposed = true;
			clearInterval(timer);
			bus?.disconnect();
		};
		try {
			const context = await audioContext();
			if (disposed) {
				return;
			}
			const output = context.createGain();
			output.connect(context.destination);
			bus = output;
			const lick = licks[settings.lick];
			const beatLength = 60 / settings.bpm;
			const first = context.currentTime + 0.06;
			const root = 48 + settings.root;
			for (const [index, [beat, offset]] of lick.notes.entries()) {
				const nextBeat = lick.notes[index + 1]?.[0] ?? beat + 1;
				const length = Math.min(0.85, (nextBeat - beat) * 0.9);
				noteTone(
					context,
					first + beat * beatLength,
					root + offset,
					length * beatLength,
					0.15,
					output,
				);
			}
			setStatus("playing");
			timer = setInterval(() => {
				const beat = (context.currentTime - first) / beatLength;
				if (beat >= lick.notes[lick.notes.length - 1][0] + 0.9) {
					stop();
					return;
				}
				const next = lick.notes.findIndex(([startsAt]) => startsAt > beat);
				setNoteIndex(next < 0 ? lick.notes.length - 1 : next - 1);
			}, 25);
		} catch {
			if (!disposed) {
				stop();
				setStatus("unavailable");
			}
		}
	}
	return { status, noteIndex, play, stop };
}
