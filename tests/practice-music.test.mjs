import { test } from "node:test";
import assert from "node:assert/strict";
import { backingVoices, harmonyFor, ticksPerBar, ticksPerBeat } from "../src/practice/backing.ts";
import { chordSteps, defaults, sequence, titleFor } from "../src/practice/exercises.ts";
import { settingsSchema } from "../src/practice/history.ts";
import { licks } from "../src/practice/licks.ts";

test("legacy history retains its single chord or original lick", () => {
	const legacy = { ...defaults, inversion: 2 };
	delete legacy.chordDrill;
	delete legacy.lick;
	const chord = settingsSchema.parse({ ...legacy, mode: "chord", chord: "Dominant 7" });
	assert.deepEqual(
		chordSteps(chord).map((step) => step.notes),
		[[55, 58, 60, 64]],
	);
	const lick = settingsSchema.parse({ ...legacy, mode: "lick" });
	assert.equal(titleFor(lick), "C Blues turnaround");
	assert.deepEqual(sequence(lick), [55, 58, 60, 63, 62, 60, 58, 55, 48]);
	assert.equal(settingsSchema.safeParse({ ...defaults, inversion: "all" }).success, true);
	assert.equal(settingsSchema.safeParse({ ...defaults, inversion: 3 }).success, false);
});

test("each lick transposes and has ordered beats inside its loop", () => {
	assert.ok(Object.keys(licks).length >= 5);
	for (const [lick, definition] of Object.entries(licks)) {
		const settings = { ...defaults, mode: "lick", lick };
		assert.deepEqual(
			sequence({ ...settings, root: 5 }),
			sequence(settings).map((note) => note + 5),
		);
		assert.ok(
			definition.notes.every(
				([beat], index) =>
					beat >= 0 &&
					beat < definition.bars * 4 &&
					(!index || beat > definition.notes[index - 1][0]),
			),
		);
		assert.ok(sequence({ ...settings, root: 11 }).every((note) => note <= 84));
	}
});

test("a lick backing follows its chord changes and loops on the downbeat", () => {
	const settings = { ...defaults, mode: "lick", lick: "major-two-five-one", root: 2 };
	assert.equal(harmonyFor(settings, 0, 0).root, 4);
	assert.equal(harmonyFor(settings, 0, 2 * ticksPerBeat).root, 9);
	assert.equal(harmonyFor(settings, 0, ticksPerBar).root, 2);
	assert.deepEqual(harmonyFor(settings, 0, 2 * ticksPerBar), harmonyFor(settings, 0, 0));
});

test("bass and chords share the scale or current chromatic chord harmony", () => {
	const scale = { ...defaults, scale: "Locrian" };
	assert.deepEqual(harmonyFor(scale, 0, 0).intervals, [0, 3, 6, 10]);
	assert.deepEqual(backingVoices(scale, 0, -ticksPerBar, "Bass & chords"), []);
	assert.deepEqual(backingVoices(scale, 0, 0, "Off"), []);
	const bass = backingVoices(scale, 0, 0, "Bass groove");
	assert.deepEqual(
		bass.map((voice) => voice.instrument),
		["bass"],
	);
	const withChords = backingVoices(scale, 0, 0, "Bass & chords");
	assert.equal(withChords.filter((voice) => voice.instrument === "chord").length, 4);
	const chord = { ...defaults, mode: "chord", chordDrill: "Chromatic", chord: "Minor" };
	assert.equal(backingVoices(chord, 49, 0, "Bass groove")[0].note, 37);
	assert.equal(backingVoices(chord, 50, 0, "Bass groove")[0].note, 38);
});
