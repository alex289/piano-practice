import { test } from "node:test";
import assert from "node:assert/strict";
import {
	advanceClock,
	createRun,
	defaultConfig,
	flushChord,
	insights,
	medianOffset,
	press,
	release,
} from "../src/practice/engine.ts";
import { defaults, exerciseFor } from "../src/practice/exercises.ts";

const config = { ...defaultConfig };
const runFor = (overrides, startAt = 0) => {
	const settings = { ...defaults, ...overrides };
	return createRun("run", settings, exerciseFor(settings), startAt);
};

test("a scale advances on correct notes and names the recurring wrong note", () => {
	const run = runFor({ root: 7, direction: "Up" });
	const [g, a, b, c] = run.exercise.notes;
	press(run, g, 0, 80, config);
	press(run, a, 100, 80, config);
	// F natural instead of F♯, twice, then the scale finishes.
	press(run, b, 200, 80, config);
	press(run, c, 300, 80, config);
	press(run, 62, 400, 80, config);
	press(run, 64, 500, 80, config);
	press(run, 65, 600, 80, config);
	press(run, 65, 700, 80, config);
	press(run, 66, 800, 80, config);
	const outcome = press(run, 67, 900, 80, config);
	assert.equal(outcome.finished, 900);
	assert.equal(run.correct, 8);
	assert.equal(run.mistakes, 2);
	assert.match(run.feedback.text, /G4/);
	assert.deepEqual(insights(run), ["You played F instead of F♯ 2 times."]);
});

test("a held chord is graded as soon as it matches, and its late doubling is ignored", () => {
	const run = runFor({ mode: "chord", chordDrill: "One register", inversion: 0 });
	assert.equal(press(run, 48, 0, 80, config).chordDeadline, 120);
	press(run, 52, 10, 80, config);
	const outcome = press(run, 55, 20, 80, config);
	assert.equal(outcome.mark.kind, "correct");
	assert.equal(run.step, 1);
	// The pianist adds the top C a moment later: not a new attempt at the next chord.
	assert.deepEqual(press(run, 60, 60, 80, config), { changed: false });
	assert.equal(run.mistakes, 0);
});

test("a quick arpeggio does not count as a block chord", () => {
	const run = runFor({ mode: "chord", chordDrill: "One register", inversion: 0 });
	press(run, 48, 0, 80, config);
	release(run, 48, 30);
	press(run, 52, 40, 80, config);
	release(run, 52, 70);
	press(run, 55, 80, 80, config);
	assert.equal(run.step, 0);
	const outcome = flushChord(run, 120);
	assert.equal(outcome.mark.kind, "wrong");
	assert.match(run.feedback.text, /together/);
	assert.equal(run.mistakes, 1);
});

test("an incomplete chord is graded wrong when its window closes", () => {
	const run = runFor({ mode: "chord", chordDrill: "Across keyboard", inversion: 0 });
	const target = run.exercise.steps[0].notes;
	press(run, target[0], 0, 80, config);
	press(run, target[1], 5, 80, config);
	assert.equal(flushChord(run, 120).mark.kind, "wrong");
	assert.match(run.feedback.text, /in the bass/);
});

test("progression drills accept any inversion of the chord", () => {
	const run = runFor({ mode: "chord", chordDrill: "ii–V–I" });
	// D minor 7 in root position, whatever voicing the drill suggested.
	for (const note of [50, 53, 57, 60]) {
		press(run, note, 0, 80, config);
	}
	assert.equal(run.step, 1);
});

test("rhythm hits ignore count-in playing, merge two-key hits, and count missed beats", () => {
	const run = runFor({ mode: "rhythm", pattern: "Quarter notes", bars: 1, bpm: 240 }, 1000);
	// 100 ms before beat one at 240 BPM is outside the 36 ms window: warm-up, not an extra hit.
	assert.deepEqual(press(run, 60, 900, 80, config), { changed: false });
	press(run, 60, 1005, 80, config);
	// Two hands on the same beat.
	assert.deepEqual(press(run, 48, 1020, 80, config), { changed: false });
	assert.equal(run.correct, 1);
	assert.equal(run.mistakes, 0);
	assert.equal(run.offsets[0], 5);
	advanceClock(run, 1400, config);
	assert.equal(run.missed, 1);
	const outcome = advanceClock(run, 2000, config);
	assert.equal(outcome.finished, 2000);
	assert.equal(run.missed, 3);
});

test("timing adjustment shifts where the beat is expected", () => {
	const run = runFor({ mode: "rhythm", pattern: "Quarter notes", bars: 1, bpm: 60 }, 0);
	press(run, 60, 80, 80, { ...config, latencyMs: 80 });
	assert.equal(run.offsets[0], 0);
	assert.match(run.feedback.text, /On the beat/);
});

test("timed scales grade each note against its beat and mark missed notes", () => {
	const run = runFor({ direction: "Up", timed: true, subdivision: 1, bpm: 60 }, 0);
	const notes = run.exercise.notes;
	press(run, notes[0], 10, 80, config);
	assert.equal(run.graded[0], true);
	// Half a beat late: right note, off time.
	press(run, notes[1], 1500, 80, config);
	assert.equal(run.graded[1], false);
	assert.equal(run.feedback.kind, "timing");
	// The third note passes without being played.
	advanceClock(run, 2700, config);
	assert.equal(run.step, 3);
	assert.equal(run.missed, 1);
	assert.match(run.feedback.text, /Missed/);
	// Notes long before the first beat are a warm-up.
	const fresh = runFor({ direction: "Up", timed: true, subdivision: 1, bpm: 60 }, 5000);
	assert.deepEqual(press(fresh, notes[0], 1000, 80, config), { changed: false });
});

test("insights report a rushing tendency and calibration uses the median offset", () => {
	const run = runFor({ mode: "rhythm", pattern: "Quarter notes", bars: 2, bpm: 60 }, 0);
	for (const [beat, offset] of [
		[0, -30],
		[1, -40],
		[2, -35],
		[3, -25],
		[4, -90],
	]) {
		press(run, 60, beat * 1000 + offset, 80, config);
	}
	assert.equal(medianOffset(run), -35);
	assert.ok(insights(run).some((tip) => tip.includes("rush")));
});

test("uneven velocity from a MIDI keyboard becomes a touch tip", () => {
	const run = runFor({ direction: "Up", octaves: 1 });
	run.exercise.notes.forEach((note, index) =>
		press(run, note, index * 100, index % 2 ? 30 : 110, config),
	);
	assert.ok(insights(run).some((tip) => tip.includes("touch")));
	// Computer keys report velocity 0 and never trigger it.
	const quiet = runFor({ direction: "Up", octaves: 1 });
	quiet.exercise.notes.forEach((note, index) => press(quiet, note, index * 100, 0, config));
	assert.deepEqual(insights(quiet), []);
});

test("a timed lick bar counts a skipped last note as missed, even past the bar line", () => {
	const run = runFor({
		mode: "lick",
		lick: "major-two-five-one",
		timed: true,
		section: 1,
		bpm: 60,
	});
	const { notes, times } = run.exercise;
	for (const [index, note] of notes.slice(0, -1).entries()) {
		press(run, note, times[index] * 1000, 80, config);
	}
	assert.equal(advanceClock(run, 4000, config).finished, undefined);
	assert.equal(advanceClock(run, 6000, config).finished, 6000);
	assert.equal(run.missed, 1);
	assert.equal(run.correct, notes.length - 1);
	assert.equal(run.mistakes, 1);
});

test("an off-time note on the right pitch is marked wrong", () => {
	const run = runFor({ direction: "Up", timed: true, subdivision: 1, bpm: 60 });
	assert.equal(press(run, run.exercise.notes[0], 500, 80, config).mark.kind, "wrong");
});

test("a released note can start the next chord right away", () => {
	const run = runFor({ mode: "chord", chordDrill: "ii–V–I" });
	const [two, five] = run.exercise.steps;
	for (const [index, note] of two.notes.entries()) {
		press(run, note, index, 80, config);
	}
	assert.equal(run.step, 1);
	for (const note of two.notes) {
		release(run, note, 20);
	}
	let outcome;
	for (const [index, note] of five.notes.entries()) {
		outcome = press(run, note, 40 + index, 80, config);
	}
	assert.equal(outcome.mark.kind, "correct");
	assert.equal(run.step, 2);
});

test("calibration measures a delay larger than the normal hit window", () => {
	const settings = { ...defaults, mode: "rhythm", pattern: "Quarter notes", bars: 2, bpm: 80 };
	const run = createRun("run", settings, exerciseFor(settings), 0, { calibrate: true });
	for (let beat = 0; beat < 8; beat++) {
		press(run, 60, beat * 750 + 200, 80, config);
		advanceClock(run, beat * 750 + 260, config);
	}
	assert.equal(run.offsets.length, 8);
	assert.equal(medianOffset(run), 200);
	assert.equal(run.missed, 0);
});
