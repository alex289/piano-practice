import { useCallback, useEffect, useRef, useState } from "react";
import { audioContext } from "./audio";
import {
	advanceClock,
	cancelPendingChord,
	createRun,
	flushChord,
	gradeChord,
	insights,
	press,
	release,
	timedLength,
	type Config,
	type Feedback,
	type Mark,
	type Outcome,
	type Run,
} from "./engine";
import { swingFor, type Feel } from "./backing";
import { exerciseFor, fitSettings, isTimed, type Range, type Settings } from "./exercises";
import { randomId } from "./history";

export type RunView = Run & { insights: string[] };
export type Finished = { run: Run; elapsedMs: number; calibrate: boolean };
const idleFeedback: Feedback = { kind: "neutral", text: "Press Start when you’re ready." };
/** Time between Start and the first count-in click, so audio can be scheduled ahead. */
const countInLead = 300;

export function usePractice({
	settings,
	range,
	config,
	feel,
	onFinish,
}: {
	settings: Settings;
	range: Range;
	config: Config;
	feel: Feel;
	onFinish: (finished: Finished) => void;
}) {
	const [view, setView] = useState<RunView | null>(null);
	const [phase, setPhase] = useState<"idle" | "active" | "complete">("idle");
	const [pending, setPending] = useState(false);
	const [calibrating, setCalibrating] = useState(false);
	const [feedback, setFeedback] = useState<Feedback>(idleFeedback);
	const [pressed, setPressed] = useState<number[]>([]);
	const [marked, setMarked] = useState<Mark | null>(null);
	const [selected, setSelected] = useState<number[]>([]);
	const active = useRef<Run | null>(null);
	const calibration = useRef(false);
	const generation = useRef(0);
	const held = useRef(new Map<string, number>());
	const chordTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const markTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const configRef = useRef(config);
	const finished = useRef(onFinish);
	useEffect(() => {
		configRef.current = config;
		finished.current = onFinish;
	}, [config, onFinish]);
	const publish = (run: Run) =>
		setView({ ...run, graded: { ...run.graded }, insights: run.done ? insights(run) : [] });

	const mark = useCallback((next: Mark) => {
		clearTimeout(markTimer.current);
		setMarked(next);
		markTimer.current = setTimeout(() => setMarked(null), 500);
	}, []);

	const clearChord = useCallback(() => {
		clearTimeout(chordTimer.current);
		chordTimer.current = undefined;
		if (active.current) {
			cancelPendingChord(active.current);
		}
	}, []);

	const stop = useCallback(
		(text = idleFeedback.text) => {
			generation.current++;
			clearChord();
			active.current = null;
			calibration.current = false;
			setCalibrating(false);
			clearTimeout(markTimer.current);
			setMarked(null);
			setSelected([]);
			setView(null);
			setPending(false);
			setFeedback({ kind: "neutral", text });
			setPhase("idle");
		},
		[clearChord],
	);

	const finish = useCallback((run: Run, at: number) => {
		if (active.current !== run) {
			return;
		}
		clearTimeout(chordTimer.current);
		chordTimer.current = undefined;
		active.current = null;
		setSelected([]);
		setPhase("complete");
		publish(run);
		finished.current({
			run,
			elapsedMs: Math.max(0, Math.round(at - run.startAt)),
			calibrate: calibration.current,
		});
		// `calibrating` stays set on the results screen, until the next start or stop.
		calibration.current = false;
	}, []);

	const apply = useCallback(
		function apply(run: Run, outcome: Outcome) {
			if (outcome.mark) {
				mark(outcome.mark);
			}
			if (outcome.mark?.kind === "correct" && run.exercise.kind === "chords") {
				setSelected([]);
			}
			if (outcome.finished !== undefined) {
				finish(run, outcome.finished);
				return;
			}
			if (outcome.chordDeadline !== undefined && chordTimer.current === undefined) {
				chordTimer.current = setTimeout(
					() => {
						chordTimer.current = undefined;
						if (active.current === run) {
							apply(run, flushChord(run, performance.now()));
						}
					},
					Math.max(0, outcome.chordDeadline - performance.now()),
				);
			} else if (outcome.chordDeadline === undefined && run.pending.length === 0) {
				clearTimeout(chordTimer.current);
				chordTimer.current = undefined;
			}
			if (outcome.changed) {
				publish(run);
			}
		},
		[finish, mark],
	);

	async function start(requested = settings, options: { calibrate?: boolean } = {}) {
		stop();
		const next = fitSettings(requested, range);
		const id = generation.current;
		calibration.current = Boolean(options.calibrate);
		setCalibrating(calibration.current);
		let startAt = performance.now();
		if (isTimed(next)) {
			setPending(true);
			try {
				await audioContext();
			} catch {
				if (id === generation.current) {
					stop("The metronome could not start. Check that this tab may play audio.");
				}
				return;
			}
			if (id !== generation.current) {
				return;
			}
			startAt = performance.now() + countInLead + (4 * 60_000) / next.bpm;
		}
		const swing = swingFor(next, feel);
		const run = createRun(randomId(), next, exerciseFor(next, range, swing), startAt, {
			calibrate: calibration.current,
			swing,
		});
		active.current = run;
		setFeedback({
			kind: "neutral",
			text: isTimed(next) ? "Listen for the count-in." : "Play the highlighted notes.",
		});
		setPending(false);
		publish(run);
		setPhase("active");
	}

	function noteOn(source: string, note: number, at = performance.now(), velocity = 0) {
		if (held.current.has(source)) {
			return;
		}
		held.current.set(source, note);
		setPressed([...new Set(held.current.values())]);
		const run = active.current;
		if (run) {
			apply(run, press(run, note, at, velocity, configRef.current));
		}
	}

	function noteOff(source: string, at = performance.now()) {
		const note = held.current.get(source);
		if (note === undefined) {
			return;
		}
		held.current.delete(source);
		setPressed([...new Set(held.current.values())]);
		if (active.current && ![...held.current.values()].includes(note)) {
			release(active.current, note, at);
		}
	}

	/** Releases every held key from one input, such as a MIDI port that disconnected. */
	function releaseMatching(prefix: string) {
		let released = false;
		for (const key of held.current.keys()) {
			if (key.startsWith(prefix)) {
				held.current.delete(key);
				released = true;
			}
		}
		// Attacks collected for a chord are dropped even when no key was still held.
		clearChord();
		if (released) {
			setPressed([...new Set(held.current.values())]);
		}
	}

	const timed = phase === "active" && view !== null && timedLength(view.exercise, view.settings);
	useEffect(() => {
		if (!timed) {
			return;
		}
		const timer = setInterval(() => {
			const run = active.current;
			if (run) {
				apply(run, advanceClock(run, performance.now(), configRef.current));
			}
		}, 25);
		return () => clearInterval(timer);
	}, [timed, apply]);

	useEffect(() => {
		if (!timed) {
			return;
		}
		// A hidden tab or suspended audio breaks the beat, so restart with a fresh count-in.
		const pause = () => {
			if (document.visibilityState === "hidden") {
				stop("Paused while the tab was hidden. Press Start for a fresh count-in.");
			}
		};
		document.addEventListener("visibilitychange", pause);
		return () => document.removeEventListener("visibilitychange", pause);
	}, [timed, stop]);

	useEffect(
		() => () => {
			clearTimeout(chordTimer.current);
			clearTimeout(markTimer.current);
		},
		[],
	);

	return {
		phase,
		pending,
		calibrating,
		view,
		feedback: view?.feedback ?? feedback,
		pressed,
		marked,
		selected,
		start,
		stop,
		noteOn,
		noteOff,
		releaseMatching,
		toggleSelected: (note: number) =>
			setSelected((previous) =>
				previous.includes(note) ? previous.filter((x) => x !== note) : [...previous, note],
			),
		clearSelected: () => setSelected([]),
		checkSelected: () => {
			const run = active.current;
			if (run) {
				clearChord();
				apply(run, gradeChord(run, selected, performance.now()));
			}
		},
	};
}
