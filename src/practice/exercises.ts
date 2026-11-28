import { licks, type LickId } from "./licks.ts";

export const roots = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"] as const;
export const scales = {
	Major: [0, 2, 4, 5, 7, 9, 11],
	"Natural minor": [0, 2, 3, 5, 7, 8, 10],
	"Harmonic minor": [0, 2, 3, 5, 7, 8, 11],
	"Melodic minor": [0, 2, 3, 5, 7, 9, 11],
	Dorian: [0, 2, 3, 5, 7, 9, 10],
	Phrygian: [0, 1, 3, 5, 7, 8, 10],
	Lydian: [0, 2, 4, 6, 7, 9, 11],
	Mixolydian: [0, 2, 4, 5, 7, 9, 10],
	"Aeolian (natural minor)": [0, 2, 3, 5, 7, 8, 10],
	Locrian: [0, 1, 3, 5, 6, 8, 10],
	"Major pentatonic": [0, 2, 4, 7, 9],
	Blues: [0, 3, 5, 6, 7, 10],
} as const;
export const chords = {
	Major: [0, 4, 7],
	Minor: [0, 3, 7],
	Diminished: [0, 3, 6],
	"Major 7": [0, 4, 7, 11],
	"Dominant 7": [0, 4, 7, 10],
	"Minor 7": [0, 3, 7, 10],
	"Half-diminished 7": [0, 3, 6, 10],
} as const;
export const patterns = {
	"Quarter notes": [0, 1, 2, 3],
	"Eighth notes": [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5],
	Triplets: Array.from({ length: 12 }, (_, i) => i / 3),
	Syncopation: [0, 0.5, 1.5, 2, 3.5],
} as const;
export const inversions = [
	"Root position",
	"1st inversion",
	"2nd inversion",
	"3rd inversion",
] as const;
export const directions = ["Up & down", "Up", "Down"] as const;
export const chordDrills = ["Across keyboard", "Chromatic", "One register"] as const;
export const pianoLow = 21;
export const pianoHigh = 108;

export type ChordStep = { root: number; inversion: number; notes: number[] };
export type Exercise =
	| { kind: "notes"; notes: number[] }
	| { kind: "chords"; steps: ChordStep[] }
	| { kind: "rhythm"; beats: number[] };

export type Mode = "scale" | "chord" | "rhythm" | "lick";
export type Scale = keyof typeof scales;
export type Chord = keyof typeof chords;
export type Pattern = keyof typeof patterns;
export type Settings = {
	mode: Mode;
	root: number;
	scale: Scale;
	chord: Chord;
	inversion: number | "all";
	chordDrill: (typeof chordDrills)[number];
	lick: LickId;
	direction: (typeof directions)[number];
	octaves: 1 | 2;
	pattern: Pattern;
	bars: 1 | 2 | 4;
	bpm: number;
};
export const defaults: Settings = {
	mode: "scale",
	root: 0,
	scale: "Major",
	chord: "Major",
	inversion: "all",
	chordDrill: "Across keyboard",
	lick: "blues-shuffle",
	direction: "Up & down",
	octaves: 1,
	pattern: "Quarter notes",
	bars: 2,
	bpm: 80,
};

export const pitchClass = (midi: number) => ((midi % 12) + 12) % 12;
export const noteName = (midi: number) => `${roots[pitchClass(midi)]}${Math.floor(midi / 12) - 1}`;

export function sequence(settings: Settings): number[] {
	// Two octaves always fit the same three-octave practice keyboard.
	const root = 48 + settings.root;
	if (settings.mode === "lick") {
		return licks[settings.lick].notes.map(([, semitones]) => root + semitones);
	}
	if (settings.mode !== "scale") {
		return [];
	}
	const scale = scales[settings.scale];
	const up = Array.from({ length: settings.octaves }, (_, octave) =>
		scale.map((x) => root + x + octave * 12),
	).flat();
	up.push(root + settings.octaves * 12);
	const descending =
		settings.scale === "Melodic minor"
			? Array.from({ length: settings.octaves }, (_, i) =>
					scales["Natural minor"].map((x) => root + x + i * 12),
				)
					.flat()
					.reverse()
			: up.slice(0, -1).reverse();
	if (settings.direction === "Down") {
		return [up[up.length - 1], ...descending];
	}
	if (settings.direction === "Up") {
		return up;
	}
	return [...up, ...descending];
}

function inDirection<T>(ascending: T[], direction: Settings["direction"]) {
	if (direction === "Up") {
		return ascending;
	}
	const descending = [...ascending].reverse();
	return direction === "Down" ? descending : [...ascending, ...descending.slice(1)];
}

export function chordVoicing(root: number, quality: Chord, inversion: number): ChordStep {
	const intervals = chords[quality];
	return {
		root,
		inversion,
		notes: [
			...intervals.slice(inversion).map((interval) => root + interval),
			...intervals.slice(0, inversion).map((interval) => root + interval + 12),
		],
	};
}

export function chordSteps(settings: Settings): ChordStep[] {
	const { chord, chordDrill, direction, inversion, root } = settings;
	const positions = inversion === "all" ? chords[chord].map((_, index) => index) : [inversion];
	const center = 48 + root;
	if (chordDrill === "One register") {
		return positions.map((position) => chordVoicing(center, chord, position));
	}
	if (chordDrill === "Chromatic") {
		return positions.flatMap((position) =>
			inDirection(
				Array.from({ length: 12 }, (_, index) => chordVoicing(center + index, chord, position)),
				direction,
			),
		);
	}
	const ascending: ChordStep[] = [];
	for (let register = root; register <= pianoHigh; register += 12) {
		for (const position of positions) {
			const step = chordVoicing(register, chord, position);
			if (step.notes[0] >= pianoLow && step.notes[step.notes.length - 1] <= pianoHigh) {
				ascending.push(step);
			}
		}
	}
	return inDirection(ascending, direction);
}

export function exerciseFor(settings: Settings): Exercise {
	switch (settings.mode) {
		case "chord":
			return { kind: "chords", steps: chordSteps(settings) };
		case "rhythm":
			return { kind: "rhythm", beats: beatsFor(settings) };
		default:
			return { kind: "notes", notes: sequence(settings) };
	}
}

export function chordMatches(target: number[], played: Iterable<number>, exactBass = false) {
	const notes = [...played].sort((a, b) => a - b);
	const classes = new Set(notes.map(pitchClass));
	return (
		classes.size === target.length &&
		(exactBass ? notes[0] === target[0] : pitchClass(notes[0]) === pitchClass(target[0])) &&
		target.every((note) => classes.has(pitchClass(note)))
	);
}

export function beatsFor(settings: Settings) {
	return Array.from({ length: settings.bars }, (_, bar) =>
		patterns[settings.pattern].map((beat) => beat + bar * 4),
	).flat();
}

export function closestBeat(
	beats: number[],
	elapsed: number,
	beatMs: number,
	graded: Record<number, boolean>,
) {
	let index = -1;
	let distance = Math.min(beatMs / 7, 160);
	for (let i = 0; i < beats.length; i++) {
		const diff = Math.abs(elapsed - beats[i] * beatMs);
		if (!(i in graded) && diff <= distance) {
			index = i;
			distance = diff;
		}
	}
	return index;
}

export function titleFor(settings: Settings) {
	const root = roots[settings.root];
	switch (settings.mode) {
		case "scale":
			return `${root} ${settings.scale}`;
		case "chord":
			return `${root} ${settings.chord}`;
		case "rhythm":
			return settings.pattern;
		case "lick":
			return `${root} ${licks[settings.lick].name}`;
	}
}

export function detailFor(settings: Settings) {
	switch (settings.mode) {
		case "scale":
			return `${settings.direction} · ${settings.octaves} ${settings.octaves === 1 ? "octave" : "octaves"}`;
		case "chord":
			const position =
				settings.inversion === "all" ? "All inversions" : inversions[settings.inversion];
			return settings.chordDrill === "One register"
				? position
				: `${settings.chordDrill} · ${position} · ${settings.direction}`;
		case "rhythm":
			return `${settings.bars} ${settings.bars === 1 ? "bar" : "bars"} · ${settings.bpm} BPM`;
		case "lick":
			return licks[settings.lick].description;
	}
}

export function accuracy(correct: number, mistakes: number) {
	return correct + mistakes ? Math.round((100 * correct) / (correct + mistakes)) : 0;
}
