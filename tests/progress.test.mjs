import { test } from "node:test";
import assert from "node:assert/strict";
import { defaults, fitSettings, keyboardRanges } from "../src/practice/exercises.ts";
import { familyKey, progressByKey } from "../src/practice/progress.ts";

const attempt = (settings, correct = 10, mistakes = 0) => ({
	id: crypto.randomUUID(),
	settings: { ...defaults, ...settings },
	correct,
	mistakes,
	elapsedMs: 1000,
});

test("family keys ignore root, tempo, start octave, and settings from other modes", () => {
	const base = familyKey(defaults);
	assert.equal(familyKey({ ...defaults, root: 7, bpm: 140, register: 4 }), base);
	assert.equal(familyKey({ ...defaults, chord: "Minor 7", pattern: "Triplets" }), base);
	assert.notEqual(
		familyKey({ ...defaults, timed: true, subdivision: 4 }),
		familyKey({ ...defaults, timed: true }),
	);
	assert.notEqual(familyKey({ ...defaults, scale: "Dorian" }), base);
	assert.notEqual(familyKey({ ...defaults, mode: "chord" }), base);
	assert.notEqual(familyKey({ ...defaults, timed: true }), base);
	// Key order does not matter.
	const reversed = Object.fromEntries(Object.entries(defaults).toReversed());
	assert.equal(familyKey(reversed), base);
	assert.ok(!base.includes('"root"') && !base.includes('"bpm"'));
});

test("family keys fill defaults for settings saved before newer fields existed", () => {
	const { register: _register, subdivision: _subdivision, section: _section, ...older } = defaults;
	assert.equal(familyKey(older), familyKey(defaults));
	assert.notEqual(familyKey(older), familyKey({ ...defaults, timed: true }));
});

test("progress has one entry per key with best accuracy and mastered tempo", () => {
	const keys = progressByKey(
		[
			attempt({ root: 0, bpm: 60 }, 10, 0),
			attempt({ root: 0, bpm: 100 }, 9, 1),
			attempt({ root: 0, bpm: 160 }, 8, 2),
			attempt({ root: 3, bpm: 200 }, 1, 9),
			attempt({ root: 0, bpm: 240, scale: "Lydian" }, 10, 0),
			attempt({ root: 11, bpm: 120, timed: undefined }, 19, 1),
		],
		{ ...defaults, root: 5 },
	);
	assert.equal(keys.length, 12);
	assert.deepEqual(
		keys.map((key) => key.root),
		Array.from({ length: 12 }, (_, index) => index),
	);
	assert.deepEqual(keys[0], { root: 0, attempts: 3, bestAccuracy: 100, bestBpm: 100 });
	assert.deepEqual(keys[3], { root: 3, attempts: 1, bestAccuracy: 10, bestBpm: null });
	assert.deepEqual(keys[11], { root: 11, attempts: 1, bestAccuracy: 95, bestBpm: 120 });
	assert.deepEqual(keys[5], { root: 5, attempts: 0, bestAccuracy: null, bestBpm: null });
});

test("progress treats an attempt with no notes as zero accuracy", () => {
	const keys = progressByKey([attempt({ root: 2 }, 0, 0)], defaults);
	assert.deepEqual(keys[2], { root: 2, attempts: 1, bestAccuracy: 0, bestBpm: null });
});

test("on a small keyboard each key is matched as it fits there", () => {
	const range = keyboardRanges["49 keys"];
	const requested = { ...defaults, mode: "scale", scale: "Major", octaves: 4 };
	const played = Array.from({ length: 12 }, (_, root) => ({
		settings: fitSettings({ ...requested, root }, range),
		correct: 10,
		mistakes: 0,
	}));
	// C fits four octaves on C2–C6, the other keys only three.
	assert.equal(played[0].settings.octaves, 4);
	assert.equal(played[7].settings.octaves, 3);
	const keys = progressByKey(played, requested, range);
	assert.ok(keys.every((key) => key.bestAccuracy === 100));
	assert.equal(progressByKey(played, requested).filter((key) => key.attempts).length, 1);
});
