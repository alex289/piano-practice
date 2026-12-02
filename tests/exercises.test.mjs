import { test } from "node:test";
import assert from "node:assert/strict";
import {
	beatsFor,
	chordMatches,
	chordSteps,
	chordVoicing,
	closestBeat,
	defaults,
	pianoHigh,
	pianoLow,
	pitchClass,
	sequence,
} from "../src/practice/exercises.ts";

test("Lydian raises scale degree four and changes direction at the top", () => {
	assert.deepEqual(
		sequence({ ...defaults, scale: "Lydian" }),
		[48, 50, 52, 54, 55, 57, 59, 60, 59, 57, 55, 54, 52, 50, 48],
	);
});

test("classical melodic minor descends as natural minor across octaves", () => {
	const notes = sequence({ ...defaults, scale: "Melodic minor", octaves: 2, direction: "Down" });
	assert.deepEqual(notes, [72, 70, 68, 67, 65, 63, 62, 60, 58, 56, 55, 53, 51, 50, 48]);
});

test("inversions use the bass and accept octave doublings or open voicings", () => {
	const { notes: target } = chordVoicing(48, "Dominant 7", 2);
	assert.deepEqual(target, [55, 58, 60, 64]);
	assert.equal(chordMatches(target, [43, 52, 60, 70, 79]), true);
	assert.equal(chordMatches(target, [48, 55, 58, 64]), false);
	assert.equal(chordMatches(target, [43, 52, 60, 70, 73]), false);
	assert.equal(chordMatches(target, [43, 52, 60, 70, 79], "exact"), false);
	assert.equal(chordMatches(target, [55, 60, 64, 70, 79], "exact"), true);
});

test("rhythm grading matches each subdivision at most once", () => {
	const beats = beatsFor({ ...defaults, pattern: "Triplets", bars: 2 });
	assert.equal(beats.length, 24);
	assert.equal(beats[12], 4);
	assert.equal(closestBeat(beats, 310, 750, {}), 1);
	assert.equal(closestBeat(beats, 310, 750, { 1: true }), -1);
});

test("keyboard drills reach the lowest and highest playable voicings and reverse without repeating the turn", () => {
	const settings = { ...defaults, mode: "chord", root: 9, chord: "Minor" };
	const up = chordSteps({ ...settings, direction: "Up" });
	assert.deepEqual(up[0].notes, [21, 24, 28]);
	assert.deepEqual(up.at(-1).notes, [100, 105, 108]);
	assert.ok(up.every(({ notes }) => notes.every((note) => note >= pianoLow && note <= pianoHigh)));
	assert.ok(up.slice(1).every((step, index) => step.notes[0] > up[index].notes[0]));
	assert.deepEqual(chordSteps({ ...settings, direction: "Down" }), up.toReversed());
	assert.deepEqual(chordSteps(settings), [...up, ...up.toReversed().slice(1)]);
});

test("chromatic drills cover all twelve roots for each inversion", () => {
	const settings = {
		...defaults,
		mode: "chord",
		chordDrill: "Chromatic",
		direction: "Up",
		root: 9,
	};
	const steps = chordSteps(settings);
	assert.equal(steps.length, 36);
	const expectedRoots = [9, 10, 11, 0, 1, 2, 3, 4, 5, 6, 7, 8];
	for (const inversion of [0, 1, 2]) {
		assert.deepEqual(
			steps.filter((step) => step.inversion === inversion).map((step) => pitchClass(step.root)),
			expectedRoots,
		);
	}
	const fixed = chordSteps({ ...settings, inversion: 2, direction: "Up & down" });
	assert.equal(fixed.length, 23);
	assert.deepEqual(fixed[0], fixed.at(-1));
	assert.ok(fixed.every((step) => step.inversion === 2));
});
