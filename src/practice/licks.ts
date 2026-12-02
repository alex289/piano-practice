import type { Scale } from "./exercises.ts";

type Lick = {
	name: string;
	description: string;
	/** The scale used to spell the lick's notes. */
	spelling: Scale;
	bars: 1 | 2;
	// Beat offset, then semitones above the selected key.
	notes: readonly (readonly [number, number])[];
	// Beat offset, chord root above the key, then intervals from that root.
	harmony: readonly (readonly [number, number, readonly number[]])[];
};

export const licks = {
	"blues-shuffle": {
		name: "Blues shuffle",
		spelling: "Blues",
		description: "Swung eighths, a blue-note turn, and a landing on the root.",
		bars: 2,
		notes: [
			[0, 7],
			[2 / 3, 10],
			[1, 12],
			[1 + 2 / 3, 15],
			[2, 12],
			[3, 10],
			[3 + 2 / 3, 6],
			[4, 7],
			[5, 3],
			[5 + 2 / 3, 5],
			[6, 0],
		],
		harmony: [[0, 0, [0, 4, 7, 10]]],
	},
	"major-two-five-one": {
		name: "Major ii–V–I",
		spelling: "Major",
		description: "Outline the ii and V chords, then resolve into the major tonic.",
		bars: 2,
		notes: [
			[0, 2],
			[0.5, 5],
			[1, 9],
			[1.5, 12],
			[2, 11],
			[2.5, 14],
			[3, 17],
			[3.5, 20],
			[4, 19],
			[4.5, 16],
			[5, 12],
			[6, 11],
			[6.5, 12],
		],
		harmony: [
			[0, 2, [0, 3, 7, 10]],
			[2, 7, [0, 4, 7, 10]],
			[4, 0, [0, 4, 7, 11]],
		],
	},
	"bebop-enclosure": {
		name: "Bebop enclosure",
		spelling: "Major",
		description: "Approach the major third from above and below, then resolve the line.",
		bars: 2,
		notes: [
			[0, 7],
			[0.5, 5],
			[1, 3],
			[1.5, 4],
			[2, 7],
			[2.5, 11],
			[3, 12],
			[3.5, 14],
			[4, 16],
			[4.5, 14],
			[5, 12],
			[5.5, 9],
			[6, 7],
			[6.5, 4],
			[7, 0],
		],
		harmony: [[0, 0, [0, 4, 7, 11]]],
	},
	"minor-two-five-one": {
		name: "Minor ii–V–i",
		spelling: "Harmonic minor",
		description: "A half-diminished arpeggio and an altered dominant lead into minor.",
		bars: 2,
		notes: [
			[0, 2],
			[0.5, 5],
			[1, 8],
			[1.5, 12],
			[2, 11],
			[2.5, 14],
			[3, 17],
			[3.5, 15],
			[4, 12],
			[4.5, 10],
			[5, 7],
			[5.5, 3],
			[6, 0],
		],
		harmony: [
			[0, 2, [0, 3, 6, 10]],
			[2, 7, [0, 4, 7, 10]],
			[4, 0, [0, 3, 7, 10]],
		],
	},
	"dorian-vamp": {
		name: "Dorian vamp",
		spelling: "Dorian",
		description: "A syncopated minor phrase that brings out Dorian’s natural sixth.",
		bars: 2,
		notes: [
			[0.5, 0],
			[1, 3],
			[1.5, 5],
			[2, 7],
			[3, 10],
			[3.5, 9],
			[4, 7],
			[4.5, 9],
			[5.5, 7],
			[6, 5],
			[6.5, 3],
			[7, 0],
		],
		harmony: [
			[0, 0, [0, 3, 7, 10]],
			[4, 5, [0, 4, 7, 10]],
		],
	},
	"blues-turnaround": {
		name: "Blues turnaround",
		spelling: "Blues",
		description: "A short blues phrase with a chromatic approach to the tonic.",
		bars: 2,
		notes: [
			[0, 7],
			[0.5, 10],
			[1, 12],
			[2, 15],
			[2.5, 14],
			[3, 12],
			[4, 10],
			[4.5, 7],
			[5, 0],
		],
		harmony: [[0, 0, [0, 4, 7, 10]]],
	},
} as const satisfies Record<string, Lick>;

export type LickId = keyof typeof licks;
