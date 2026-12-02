import { test } from "node:test";
import assert from "node:assert/strict";
import {
	chordSteps,
	defaults,
	exerciseFor,
	fitSettings,
	fingeringFor,
	keyboardRanges,
	namesFor,
	noteName,
	rootName,
	sequence,
} from "../src/practice/exercises.ts";
import { settingsSchema } from "../src/practice/history.ts";
import { parseMidi } from "../src/practice/use-midi.ts";
import { restorePreferences, rootsInCycle } from "../src/practice/use-preferences.ts";

const names = (settings) => {
	const table = namesFor(settings);
	return sequence(settings).map((note) => noteName(note, table));
};

test("scales are spelled with one letter per degree in their key", () => {
	assert.deepEqual(names({ ...defaults, root: 4, direction: "Up" }), [
		"E3",
		"F♯3",
		"G♯3",
		"A3",
		"B3",
		"C♯4",
		"D♯4",
		"E4",
	]);
	assert.deepEqual(names({ ...defaults, root: 6, scale: "Major", direction: "Up" }).slice(6, 7), [
		"E♯4",
	]);
	assert.deepEqual(
		names({ ...defaults, root: 9, scale: "Blues", direction: "Up" }).map((name) =>
			name.slice(0, -1),
		),
		["A", "C", "D", "E♭", "E", "G", "A"],
	);
	// E♭ minor spells B as C♭, in the octave of its letter: MIDI 59 is C♭4, not C♭3.
	const eFlatMinor = namesFor({ ...defaults, root: 3, scale: "Natural minor" });
	assert.equal(noteName(59, eFlatMinor), "C♭4");
});

test("root names follow the key a pianist would choose", () => {
	assert.equal(rootName({ ...defaults, scale: "Major" }, 1), "D♭");
	assert.equal(rootName({ ...defaults, scale: "Natural minor" }, 1), "C♯");
	assert.equal(rootName({ ...defaults, scale: "Major" }, 8), "A♭");
	assert.equal(rootName({ ...defaults, mode: "chord", chord: "Minor" }, 8), "G♯");
});

test("diminished sevenths spell the double flat", () => {
	const settings = {
		...defaults,
		mode: "chord",
		chord: "Diminished 7",
		chordDrill: "One register",
		inversion: 0,
	};
	const [step] = chordSteps(settings);
	const table = namesFor(settings, step);
	assert.deepEqual(
		step.notes.map((note) => noteName(note, table).slice(0, -1)),
		["C", "E♭", "G♭", "B♭♭"],
	);
});

test("major-scale fingerings repeat across octaves for each hand", () => {
	const c = { ...defaults, octaves: 2, direction: "Up" };
	assert.deepEqual(
		fingeringFor(c, sequence(c), "right"),
		[1, 2, 3, 1, 2, 3, 4, 1, 2, 3, 1, 2, 3, 4, 5],
	);
	assert.deepEqual(
		fingeringFor(c, sequence(c), "left"),
		[5, 4, 3, 2, 1, 3, 2, 1, 4, 3, 2, 1, 3, 2, 1],
	);
	const f = { ...defaults, root: 5, direction: "Up & down" };
	assert.deepEqual(
		fingeringFor(f, sequence(f), "right"),
		[1, 2, 3, 4, 1, 2, 3, 4, 3, 2, 1, 4, 3, 2, 1],
	);
	assert.equal(fingeringFor({ ...defaults, scale: "Dorian" }, sequence(defaults), "right"), null);
});

test("arpeggios start on the chosen inversion and run over the octaves", () => {
	const settings = {
		...defaults,
		mode: "chord",
		chordDrill: "Arpeggio",
		inversion: "all",
		octaves: 2,
		direction: "Up",
	};
	assert.deepEqual(sequence(settings), [48, 52, 55, 60, 64, 67, 72]);
	assert.deepEqual(sequence({ ...settings, inversion: 1, octaves: 1 }), [52, 55, 60, 64]);
	assert.equal(exerciseFor(settings).kind, "notes");
});

test("ii–V–I drills voice-lead the three seventh chords", () => {
	const steps = chordSteps({ ...defaults, mode: "chord", chordDrill: "ii–V–I", root: 0 });
	assert.deepEqual(
		steps.map((step) => [step.root % 12, step.quality]),
		[
			[2, "Minor 7"],
			[7, "Dominant 7"],
			[0, "Major 7"],
		],
	);
	for (let index = 1; index < steps.length; index++) {
		const moved = steps[index].notes.reduce(
			(sum, note, voice) => sum + Math.abs(note - steps[index - 1].notes[voice]),
			0,
		);
		assert.ok(moved <= 6, `chord ${index} moves ${moved} semitones`);
	}
});

test("drills fit smaller keyboards and the start octave", () => {
	const settings = { ...defaults, register: 1, octaves: 2 };
	assert.equal(sequence(settings)[0], 24);
	assert.ok(
		sequence(settings, keyboardRanges["49 keys"]).every((note) => note >= 36 && note <= 84),
	);
	// Four octaves of G don't fit C2–C6, so the drill drops to three.
	const wide = { ...defaults, root: 7, octaves: 4 };
	assert.equal(fitSettings(wide, keyboardRanges["49 keys"]).octaves, 3);
	assert.equal(fitSettings({ ...wide, root: 0 }, keyboardRanges["49 keys"]).octaves, 4);
	assert.ok(
		exerciseFor(wide, keyboardRanges["49 keys"]).notes.every((note) => note >= 36 && note <= 84),
	);
	const across = chordSteps({ ...defaults, mode: "chord" }, keyboardRanges["61 keys"]);
	assert.ok(across.every((step) => step.notes[0] >= 36 && step.notes.at(-1) <= 96));
});

test("timed drills place notes on subdivisions and lick bars", () => {
	const scale = exerciseFor({ ...defaults, timed: true, subdivision: 2 });
	assert.deepEqual(scale.times.slice(0, 3), [0, 0.5, 1]);
	assert.equal(scale.length, 8);
	const bar = exerciseFor({
		...defaults,
		mode: "lick",
		lick: "major-two-five-one",
		timed: true,
		section: 2,
	});
	assert.equal(bar.length, 4);
	assert.equal(bar.times[0], 0);
	assert.equal(exerciseFor({ ...defaults, mode: "lick", timed: false }).times, undefined);
	// A swing feel moves offbeat eighths to the last triplet, matching the backing.
	const swung = exerciseFor({ ...defaults, timed: true, subdivision: 2 }, undefined, true);
	assert.deepEqual(swung.times.slice(0, 3), [0, 2 / 3, 1]);
	const triplets = exerciseFor({ ...defaults, timed: true, subdivision: 3 }, undefined, true);
	assert.deepEqual(triplets.times.slice(0, 2), [0, 1 / 3]);
	const rhythm = { ...defaults, mode: "rhythm", pattern: "Eighth notes", bars: 1 };
	assert.deepEqual(exerciseFor(rhythm, undefined, true).beats.slice(0, 3), [0, 2 / 3, 1]);
});

test("settings saved by older releases still load", () => {
	const {
		register: _register,
		timed: _timed,
		subdivision: _subdivision,
		section: _section,
		...older
	} = defaults;
	const parsed = settingsSchema.parse({ ...older, scale: "Aeolian (natural minor)" });
	assert.equal(parsed.scale, "Natural minor");
	assert.equal(parsed.register, 3);
	assert.equal(parsed.timed, false);
	assert.equal(parsed.section, "all");
});

test("preferences keep valid fields and replace invalid ones with defaults", () => {
	const restored = restorePreferences({
		hints: false,
		latencyMs: 9999,
		keyboard: "61 keys",
		extra: 1,
	});
	assert.equal(restored.hints, false);
	assert.equal(restored.latencyMs, 0);
	assert.equal(restored.keyboard, "61 keys");
	assert.equal("extra" in restored, false);
	assert.deepEqual(restorePreferences("nonsense").settings, defaults);
});

test("MIDI parsing merges channels, reads velocity, and reports the sustain pedal", () => {
	assert.deepEqual(parseMidi([0x90, 60, 100], 5), {
		type: "on",
		source: "midi:60",
		note: 60,
		velocity: 100,
		time: 5,
	});
	assert.equal(parseMidi([0x91, 60, 90], 5).source, "midi:60");
	assert.equal(parseMidi([0x90, 60, 0], 5).type, "off");
	assert.deepEqual(parseMidi([0xb0, 64, 127], 7), { type: "pedal", down: true, time: 7 });
	assert.equal(parseMidi([0xb0, 1, 127], 7), null);
	assert.equal(parseMidi([0xf8], 7), null);
});

test("key cycles visit all twelve roots", () => {
	assert.deepEqual(rootsInCycle(0, "Circle of 4ths"), [0, 5, 10, 3, 8, 1, 6, 11, 4, 9, 2, 7]);
	assert.deepEqual(rootsInCycle(0, "Circle of 5ths").slice(0, 3), [0, 7, 2]);
	const random = rootsInCycle(4, "Random");
	assert.equal(random[0], 4);
	assert.equal(new Set(random).size, 12);
});
