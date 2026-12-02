/**
 * The grading state machine for one practice run. Everything here is pure and driven by
 * timestamps, so tests can feed it notes and clock ticks without a browser. The React hook in
 * `use-practice.ts` owns timers and rendering.
 */
import {
	chordMatches,
	closestBeat,
	formatSpelling,
	hitWindow,
	inversions,
	namesFor,
	noteName,
	pitchClass,
	type Exercise,
	type NameTable,
	type Settings,
} from "./exercises.ts";

export type FeedbackKind = "correct" | "wrong" | "timing" | "neutral";
export type Feedback = { kind: FeedbackKind; text: string };
export type Mark = { notes: number[]; kind: "correct" | "wrong" };
export type Config = {
	/** Added to every expected time: positive when the player hears and plays later than scheduled. */
	latencyMs: number;
	/** How long to collect attacks into one chord before grading what arrived. */
	chordWindowMs: number;
};
export const defaultConfig: Config = { latencyMs: 0, chordWindowMs: 120 };

type PendingNote = { note: number; on: number; off?: number };
export type Run = {
	id: string;
	settings: Settings;
	exercise: Exercise;
	/** Performance time of beat one after the count-in, or of the start for untimed drills. */
	startAt: number;
	correct: number;
	mistakes: number;
	step: number;
	streak: number;
	/** Per step or beat: true when played correctly and on time, false when missed or off time. */
	graded: Record<number, boolean>;
	feedback: Feedback | null;
	names: NameTable;
	/** Timing offsets in ms of graded hits, negative when early. */
	offsets: number[];
	velocities: number[];
	/** Mistake counts keyed by `expected:played` for notes, or `inversion:N` for chords. */
	wrong: Record<string, number>;
	missed: number;
	pending: PendingNote[];
	pendingStart: number | null;
	/** The chord just accepted, so its slightly late doublings don't start the next chord. */
	recent: { at: number; classes: number[] } | null;
	/** A calibration run accepts hits far from the beat, since measuring that offset is its job. */
	calibrate: boolean;
	/** Whether offbeat eighths were swung, so the backing keeps the feel the run is graded with. */
	swing: boolean;
	lastHit: number | null;
	done: boolean;
	/** When the run finished. */
	endAt: number | null;
};

export type Outcome = {
	changed: boolean;
	mark?: Mark;
	/** Set when the run has just finished, to the finishing time. */
	finished?: number;
	/** Grade the collected chord at this time unless more notes complete it first. */
	chordDeadline?: number;
};

const none: Outcome = { changed: false };
const recentWindow = 90;
const doubleHitWindow = 50;

export function createRun(
	id: string,
	settings: Settings,
	exercise: Exercise,
	startAt: number,
	{ calibrate = false, swing = false }: { calibrate?: boolean; swing?: boolean } = {},
): Run {
	return {
		id,
		settings,
		exercise,
		startAt,
		correct: 0,
		mistakes: 0,
		step: 0,
		streak: 0,
		graded: {},
		feedback: null,
		names: namesFor(settings),
		offsets: [],
		velocities: [],
		wrong: {},
		missed: 0,
		pending: [],
		pendingStart: null,
		recent: null,
		calibrate,
		swing,
		lastHit: null,
		done: false,
		endAt: null,
	};
}

export const beatLength = (run: Run) => 60_000 / run.settings.bpm;

/** Total length in beats for drills graded against the clock, or null for untimed drills. */
export function timedLength(exercise: Exercise, settings: Settings) {
	if (exercise.kind === "rhythm") {
		return settings.bars * 4;
	}
	return exercise.kind === "notes" && exercise.times ? (exercise.length ?? null) : null;
}

const name = (run: Run, midi: number) => noteName(midi, run.names);

function success(run: Run, feedback: Feedback) {
	run.correct++;
	run.streak++;
	run.feedback = feedback;
}

function failure(run: Run, feedback: Feedback, key?: string) {
	run.mistakes++;
	run.streak = 0;
	run.feedback = feedback;
	if (key) {
		run.wrong[key] = (run.wrong[key] ?? 0) + 1;
	}
}

function finish(run: Run, at: number): Outcome {
	run.done = true;
	run.endAt = at;
	run.pending = [];
	run.pendingStart = null;
	return { changed: true, finished: at };
}

function timingText(offset: number, window: number) {
	return Math.abs(offset) <= Math.min(20, window)
		? "On the beat."
		: `${offset < 0 ? "Early" : "Late"} by ${Math.abs(offset)} ms.`;
}

/** How far from the beat a calibration tap still counts, so a large output delay is measured. */
const calibrationWindow = 300;
const rhythmWindow = (run: Run, beatMs: number) =>
	run.calibrate ? Math.min(calibrationWindow, beatMs * 0.45) : hitWindow(beatMs);

function pressRhythm(run: Run, note: number, at: number, config: Config): Outcome {
	if (run.exercise.kind !== "rhythm") {
		return none;
	}
	const beatMs = beatLength(run);
	const window = rhythmWindow(run, beatMs);
	const elapsed = at - config.latencyMs - run.startAt;
	if (elapsed < -window || elapsed >= run.settings.bars * 4 * beatMs) {
		return none;
	}
	// Two hands or a chord on one beat count as a single hit.
	if (run.lastHit !== null && Math.abs(at - run.lastHit) < doubleHitWindow) {
		return none;
	}
	run.lastHit = at;
	const { beats } = run.exercise;
	const index = closestBeat(beats, elapsed, beatMs, run.graded, window);
	if (index < 0) {
		failure(run, { kind: "timing", text: "Extra hit. Follow the marked beats." });
		return { changed: true, mark: { notes: [note], kind: "wrong" } };
	}
	const offset = Math.round(elapsed - beats[index] * beatMs);
	run.graded[index] = true;
	run.offsets.push(offset);
	success(run, { kind: "correct", text: timingText(offset, window) });
	return { changed: true, mark: { notes: [note], kind: "correct" } };
}

function pressNotes(run: Run, note: number, at: number, config: Config): Outcome {
	if (run.exercise.kind !== "notes") {
		return none;
	}
	const { notes, times } = run.exercise;
	const expected = notes[run.step];
	if (expected === undefined) {
		return none;
	}
	let offset: number | undefined;
	let window = 0;
	if (times) {
		const beatMs = beatLength(run);
		window = hitWindow(beatMs);
		offset = Math.round(at - config.latencyMs - run.startAt - times[run.step] * beatMs);
		// Notes during the count-in are warm-up, not attempts.
		if (run.step === 0 && offset < -Math.max(window, beatMs / 2)) {
			return none;
		}
	}
	if (note !== expected) {
		failure(
			run,
			{
				kind: pitchClass(note) === pitchClass(expected) ? "timing" : "wrong",
				text: `Played ${name(run, note)} · expected ${name(run, expected)}`,
			},
			`${expected}:${note}`,
		);
		return { changed: true, mark: { notes: [note], kind: "wrong" } };
	}
	const index = run.step++;
	if (offset === undefined) {
		run.graded[index] = true;
		success(run, { kind: "correct", text: `Correct · ${name(run, note)}` });
	} else {
		run.offsets.push(offset);
		const onTime = Math.abs(offset) <= window;
		run.graded[index] = onTime;
		if (onTime) {
			success(run, { kind: "correct", text: `${name(run, note)} · ${timingText(offset, window)}` });
		} else {
			failure(run, { kind: "timing", text: `${name(run, note)} · ${timingText(offset, window)}` });
		}
	}
	const mark: Mark = { notes: [note], kind: run.graded[index] ? "correct" : "wrong" };
	if (run.step === notes.length) {
		return { ...finish(run, at), mark };
	}
	return { changed: true, mark };
}

/** Grades a set of notes as the current chord. Also used by on-screen "Check chord". */
export function gradeChord(run: Run, played: number[], at: number): Outcome {
	if (run.exercise.kind !== "chords" || !played.length || run.done) {
		return none;
	}
	run.pending = [];
	run.pendingStart = null;
	const { steps, bass } = run.exercise;
	const step = steps[run.step];
	const names = namesFor(run.settings, step);
	if (chordMatches(step.notes, played, bass)) {
		run.recent = { at, classes: step.notes.map(pitchClass) };
		run.step++;
		success(run, {
			kind: "correct",
			text:
				bass === "exact"
					? `Correct · ${noteName(step.notes[0], names)} in the bass`
					: bass === "class"
						? "Correct chord and inversion."
						: "Correct chord.",
		});
		const mark: Mark = { notes: played, kind: "correct" };
		return run.step === steps.length ? { ...finish(run, at), mark } : { changed: true, mark };
	}
	const lowest = step.notes[0];
	failure(
		run,
		{
			kind: "wrong",
			text:
				bass === "any"
					? `Check the chord tones: ${step.notes.map((note) => formatSpelling(names[pitchClass(note)])).join(" ")}.`
					: `Check the chord tones and put ${bass === "exact" ? noteName(lowest, names) : formatSpelling(names[pitchClass(lowest)])} in the bass.`,
		},
		`inversion:${step.inversion}`,
	);
	return { changed: true, mark: { notes: played, kind: "wrong" } };
}

function pressChord(run: Run, note: number, at: number, config: Config): Outcome {
	if (run.exercise.kind !== "chords") {
		return none;
	}
	if (
		run.recent &&
		at - run.recent.at < recentWindow &&
		run.recent.classes.includes(pitchClass(note))
	) {
		return none;
	}
	run.pending.push({ note, on: at });
	run.pendingStart ??= at;
	const step = run.exercise.steps[run.step];
	const notes = run.pending.map((pending) => pending.note);
	// Grade as soon as a held chord matches, so brisk drills don't wait for the window.
	if (
		run.pending.every((pending) => pending.off === undefined) &&
		chordMatches(step.notes, notes, run.exercise.bass)
	) {
		return gradeChord(run, notes, at);
	}
	return { changed: false, chordDeadline: run.pendingStart + config.chordWindowMs };
}

/** Records a key press and grades it. */
export function press(run: Run, note: number, at: number, velocity: number, config: Config) {
	if (run.done) {
		return none;
	}
	run.velocities.push(velocity);
	switch (run.exercise.kind) {
		case "rhythm":
			return pressRhythm(run, note, at, config);
		case "chords":
			return pressChord(run, note, at, config);
		default:
			return pressNotes(run, note, at, config);
	}
}

/** Records a key release, which tells a block chord apart from a quick arpeggio. */
export function release(run: Run, note: number, at: number) {
	// A released note can start the next chord, even one that shares its pitch class.
	if (run.recent) {
		run.recent.classes = run.recent.classes.filter((pitch) => pitch !== pitchClass(note));
	}
	for (const pending of run.pending) {
		if (pending.note === note && pending.off === undefined) {
			pending.off = at;
		}
	}
}

/** Grades the collected chord once its window closes. */
export function flushChord(run: Run, at: number): Outcome {
	if (!run.pending.length || run.done) {
		return none;
	}
	const lastAttack = Math.max(...run.pending.map((pending) => pending.on));
	const broken =
		run.pending.length > 1 &&
		run.pending.some((pending) => pending.off !== undefined && pending.off < lastAttack);
	if (broken) {
		const notes = run.pending.map((pending) => pending.note);
		run.pending = [];
		run.pendingStart = null;
		const step = run.exercise.kind === "chords" ? run.exercise.steps[run.step] : undefined;
		failure(
			run,
			{ kind: "wrong", text: "Play the chord tones together, not one after another." },
			step ? `inversion:${step.inversion}` : undefined,
		);
		return { changed: true, mark: { notes, kind: "wrong" } };
	}
	return gradeChord(
		run,
		run.pending.map((pending) => pending.note),
		at,
	);
}

export function cancelPendingChord(run: Run) {
	run.pending = [];
	run.pendingStart = null;
}

/** Marks beats or notes whose time has passed and finishes timed drills. */
export function advanceClock(run: Run, now: number, config: Config): Outcome {
	if (run.done) {
		return none;
	}
	const beatMs = beatLength(run);
	const window = hitWindow(beatMs);
	const elapsed = now - config.latencyMs - run.startAt;
	let changed = false;
	if (run.exercise.kind === "rhythm") {
		const late = rhythmWindow(run, beatMs);
		for (const [index, beat] of run.exercise.beats.entries()) {
			if (!(index in run.graded) && elapsed > beat * beatMs + late) {
				run.graded[index] = false;
				run.missed++;
				failure(run, { kind: "timing", text: "Missed a beat. Keep going." });
				changed = true;
			}
		}
		if (elapsed >= run.settings.bars * 4 * beatMs) {
			return finish(run, now);
		}
		return { changed };
	}
	if (run.exercise.kind !== "notes" || !run.exercise.times) {
		return none;
	}
	const { notes, times } = run.exercise;
	// Each note is graded or missed before the run ends, even if its window runs past the bar.
	while (run.step < notes.length) {
		const next = times[run.step + 1] ?? times[run.step] + 1;
		const late = Math.max(window, 0.6 * (next - times[run.step]) * beatMs);
		if (elapsed <= times[run.step] * beatMs + late) {
			break;
		}
		run.graded[run.step] = false;
		run.missed++;
		failure(run, {
			kind: "timing",
			text: `Missed ${name(run, notes[run.step])}. Keep going.`,
		});
		run.step++;
		changed = true;
	}
	if (run.step === notes.length) {
		return finish(run, now);
	}
	return { changed };
}

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const spread = (values: number[]) => {
	const average = mean(values);
	return Math.sqrt(mean(values.map((value) => (value - average) ** 2)));
};

/** The median timing offset, used to calibrate latency from a rhythm run. */
export function medianOffset(run: Run) {
	if (!run.offsets.length) {
		return null;
	}
	const sorted = [...run.offsets].sort((a, b) => a - b);
	const middle = Math.floor(sorted.length / 2);
	return Math.round(sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2);
}

/** Up to two specific things to work on next, most useful first. */
export function insights(run: Run): string[] {
	const tips: string[] = [];
	const [worst, count] = Object.entries(run.wrong).sort((a, b) => b[1] - a[1])[0] ?? [];
	if (worst && count >= 2) {
		const [kind, value] = worst.split(":");
		if (kind === "inversion") {
			tips.push(`The ${inversions[Number(value)].toLowerCase()} caused ${count} mistakes.`);
		} else {
			const expected = formatSpelling(run.names[pitchClass(Number(kind))]);
			const played = formatSpelling(run.names[pitchClass(Number(value))]);
			tips.push(`You played ${played} instead of ${expected} ${count} times.`);
		}
	}
	if (run.missed) {
		const unit = run.exercise.kind === "rhythm" ? "beat" : "note";
		tips.push(`${run.missed} missed ${run.missed === 1 ? unit : `${unit}s`}. Try a slower tempo.`);
	}
	if (run.offsets.length >= 4) {
		const average = Math.round(mean(run.offsets));
		const window = hitWindow(beatLength(run));
		if (Math.abs(average) >= 15) {
			tips.push(
				`You tended to ${average < 0 ? "rush" : "drag"} by ${Math.abs(average)} ms on average.`,
			);
		} else if (spread(run.offsets) > window / 2) {
			tips.push(`Your timing varied by ±${Math.round(spread(run.offsets))} ms. Aim for evenness.`);
		}
	}
	const velocities = run.velocities.filter((velocity) => velocity > 0);
	if (velocities.length >= 6 && new Set(velocities).size > 1 && spread(velocities) > 12) {
		tips.push(
			`Your touch varied by ±${Math.round(spread(velocities))} velocity. Aim for an even tone.`,
		);
	}
	return tips.slice(0, 2);
}
