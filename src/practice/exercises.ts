import { licks, type LickId } from "./licks.ts";

export const scales = {
	Major: [0, 2, 4, 5, 7, 9, 11],
	"Natural minor": [0, 2, 3, 5, 7, 8, 10],
	"Harmonic minor": [0, 2, 3, 5, 7, 8, 11],
	"Melodic minor": [0, 2, 3, 5, 7, 9, 11],
	Dorian: [0, 2, 3, 5, 7, 9, 10],
	Phrygian: [0, 1, 3, 5, 7, 8, 10],
	Lydian: [0, 2, 4, 6, 7, 9, 11],
	Mixolydian: [0, 2, 4, 5, 7, 9, 10],
	Locrian: [0, 1, 3, 5, 6, 8, 10],
	Altered: [0, 1, 3, 4, 6, 8, 10],
	"Major pentatonic": [0, 2, 4, 7, 9],
	"Minor pentatonic": [0, 3, 5, 7, 10],
	Blues: [0, 3, 5, 6, 7, 10],
	"Whole tone": [0, 2, 4, 6, 8, 10],
} as const;
/** Letter steps above the root for scales that skip or repeat letters. */
const scaleDegrees: Partial<Record<Scale, readonly number[]>> = {
	Altered: [0, 1, 1, 2, 4, 5, 6],
	"Major pentatonic": [0, 1, 2, 4, 5],
	"Minor pentatonic": [0, 2, 3, 4, 6],
	Blues: [0, 2, 3, 4, 4, 6],
	"Whole tone": [0, 1, 2, 3, 4, 6],
};
export const chords = {
	Major: [0, 4, 7],
	Minor: [0, 3, 7],
	Diminished: [0, 3, 6],
	Augmented: [0, 4, 8],
	Sus4: [0, 5, 7],
	"Major 6": [0, 4, 7, 9],
	"Minor 6": [0, 3, 7, 9],
	"Major 7": [0, 4, 7, 11],
	"Dominant 7": [0, 4, 7, 10],
	"Minor 7": [0, 3, 7, 10],
	"Half-diminished 7": [0, 3, 6, 10],
	"Diminished 7": [0, 3, 6, 9],
} as const;
/** Lead-sheet suffixes, as in Cmaj7 or Dø7. */
export const chordSymbols: Record<Chord, string> = {
	Major: "",
	Minor: "m",
	Diminished: "dim",
	Augmented: "aug",
	Sus4: "sus4",
	"Major 6": "6",
	"Minor 6": "m6",
	"Major 7": "maj7",
	"Dominant 7": "7",
	"Minor 7": "m7",
	"Half-diminished 7": "ø7",
	"Diminished 7": "°7",
};
const chordDegrees: Record<Chord, readonly number[]> = {
	Major: [0, 2, 4],
	Minor: [0, 2, 4],
	Diminished: [0, 2, 4],
	Augmented: [0, 2, 4],
	Sus4: [0, 3, 4],
	"Major 6": [0, 2, 4, 5],
	"Minor 6": [0, 2, 4, 5],
	"Major 7": [0, 2, 4, 6],
	"Dominant 7": [0, 2, 4, 6],
	"Minor 7": [0, 2, 4, 6],
	"Half-diminished 7": [0, 2, 4, 6],
	"Diminished 7": [0, 2, 4, 6],
};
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
export const chordDrills = [
	"Across keyboard",
	"Chromatic",
	"One register",
	"Arpeggio",
	"ii–V–I",
	"Minor ii–V–i",
] as const;
export const subdivisions = {
	1: "Quarter notes",
	2: "Eighth notes",
	3: "Triplets",
	4: "Sixteenths",
};
export const lickSections = ["all", 1, 2] as const;
export const pianoLow = 21;
export const pianoHigh = 108;

/** Common MIDI keyboard sizes, in MIDI note numbers with middle C at 60. */
export const keyboardRanges = {
	"88 keys": { low: 21, high: 108 },
	"76 keys": { low: 28, high: 103 },
	"61 keys": { low: 36, high: 96 },
	"49 keys": { low: 36, high: 84 },
} as const;
export type KeyboardSize = keyof typeof keyboardRanges;
export type Range = { low: number; high: number };
export const fullRange: Range = keyboardRanges["88 keys"];

export type ChordStep = { root: number; inversion: number; quality: Chord; notes: number[] };
/** How strictly a chord's lowest note is checked. */
export type BassRule = "exact" | "class" | "any";
export type Exercise =
	| {
			kind: "notes";
			notes: number[];
			/** Beat positions after the count-in, when the drill is played in time. */
			times?: number[];
			/** The timed drill's length in beats. */
			length?: number;
	  }
	| { kind: "chords"; steps: ChordStep[]; bass: BassRule }
	| { kind: "rhythm"; beats: number[] };

export type Mode = "scale" | "chord" | "rhythm" | "lick";
export type Scale = keyof typeof scales;
export type Chord = keyof typeof chords;
export type Pattern = keyof typeof patterns;
export type ChordDrill = (typeof chordDrills)[number];
export type Settings = {
	mode: Mode;
	root: number;
	scale: Scale;
	chord: Chord;
	inversion: number | "all";
	chordDrill: ChordDrill;
	lick: LickId;
	direction: (typeof directions)[number];
	octaves: 1 | 2 | 3 | 4;
	pattern: Pattern;
	bars: 1 | 2 | 4;
	bpm: number;
	/** The octave the drill starts in, where 3 starts on the C below middle C. */
	register: 1 | 2 | 3 | 4 | 5;
	/** Grade scales, arpeggios and licks against the beat. */
	timed: boolean;
	/** Scale notes per beat in a timed drill. */
	subdivision: 1 | 2 | 3 | 4;
	section: (typeof lickSections)[number];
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
	register: 3,
	timed: false,
	subdivision: 2,
	section: "all",
};

export const pitchClass = (midi: number) => ((midi % 12) + 12) % 12;

// Note spelling ----------------------------------------------------------------------------

const letters = ["C", "D", "E", "F", "G", "A", "B"] as const;
const letterPitch = [0, 2, 4, 5, 7, 9, 11];
export type Spelling = { letter: number; accidental: number };
/** Pitch-class spellings indexed 0–11. */
export type NameTable = readonly Spelling[];
type Collection = { intervals: readonly number[]; degrees: readonly number[] };

/** Key names a pianist would usually choose out of context. */
export const conventional: NameTable = [
	[0, 0],
	[1, -1],
	[1, 0],
	[2, -1],
	[2, 0],
	[3, 0],
	[3, 1],
	[4, 0],
	[5, -1],
	[5, 0],
	[6, -1],
	[6, 0],
].map(([letter, accidental]) => ({ letter, accidental }));
export const roots = conventional.map(formatSpelling);

export function formatSpelling({ letter, accidental }: Spelling) {
	const sign =
		accidental === 2
			? "x"
			: accidental > 0
				? "♯".repeat(accidental)
				: "♭".repeat(Math.max(0, -accidental));
	return `${letters[letter]}${sign}`;
}

function spellFrom(root: Spelling, rootPc: number, interval: number, degree: number): Spelling {
	const letter = (root.letter + degree) % 7;
	const accidental = ((((rootPc + interval - letterPitch[letter]) % 12) + 18) % 12) - 6;
	return { letter, accidental };
}

function rootCandidates(pc: number): Spelling[] {
	const natural = letterPitch.indexOf(pc);
	if (natural >= 0) {
		return [{ letter: natural, accidental: 0 }];
	}
	const sharp = { letter: letterPitch.indexOf(pc - 1), accidental: 1 };
	const flat = { letter: letterPitch.indexOf((pc + 1) % 12), accidental: -1 };
	return conventional[pc].accidental < 0 ? [flat, sharp] : [sharp, flat];
}

/** Picks the root spelling that needs the fewest accidentals across a scale or chord. */
function spellRoot(pc: number, collection: Collection) {
	let best: { root: Spelling; cost: number } | undefined;
	for (const root of rootCandidates(pc)) {
		const cost = collection.intervals.reduce((sum, interval, index) => {
			const { accidental } = spellFrom(root, pc, interval, collection.degrees[index]);
			return sum + Math.abs(accidental) + (Math.abs(accidental) > 1 ? 4 : 0);
		}, 0);
		if (!best || cost < best.cost) {
			best = { root, cost };
		}
	}
	return best!.root;
}

/** Spells every pitch class in the context of a key, chord, or scale. */
export function nameTable(rootPc: number, collections: Collection[]): NameTable {
	const root = spellRoot(rootPc, collections[0]);
	const table: (Spelling | undefined)[] = Array.from({ length: 12 });
	for (const { intervals, degrees } of collections) {
		intervals.forEach((interval, index) => {
			const pc = (rootPc + interval) % 12;
			table[pc] ??= spellFrom(root, rootPc, interval, degrees[index]);
		});
	}
	const sharps = table.some((name) => name && name.accidental > 0);
	const flats = table.some((name) => name && name.accidental < 0);
	return table.map((name, pc) => {
		if (name) {
			return name;
		}
		const natural = letterPitch.indexOf(pc);
		if (natural >= 0) {
			return { letter: natural, accidental: 0 };
		}
		if (sharps && !flats) {
			return { letter: letterPitch.indexOf(pc - 1), accidental: 1 };
		}
		return flats
			? { letter: letterPitch.indexOf((pc + 1) % 12), accidental: -1 }
			: conventional[pc];
	});
}

const scaleCollection = (scale: Scale): Collection => ({
	intervals: scales[scale],
	degrees: scaleDegrees[scale] ?? scales[scale].map((_, index) => index),
});
const chordCollection = (chord: Chord): Collection => ({
	intervals: chords[chord],
	degrees: chordDegrees[chord],
});

/** Spells notes for the current drill, or for one chord in a chord drill. */
export function namesFor(settings: Settings, step?: ChordStep): NameTable {
	switch (settings.mode) {
		case "scale":
			return nameTable(
				settings.root,
				settings.scale === "Melodic minor"
					? [scaleCollection("Melodic minor"), scaleCollection("Natural minor")]
					: [scaleCollection(settings.scale)],
			);
		case "chord": {
			const progression = progressions[settings.chordDrill as Progression];
			if (step) {
				return nameTable(pitchClass(step.root), [chordCollection(step.quality)]);
			}
			return progression
				? nameTable(settings.root, [scaleCollection(progression.key)])
				: nameTable(settings.root, [chordCollection(settings.chord)]);
		}
		case "lick":
			return nameTable(settings.root, [scaleCollection(licks[settings.lick].spelling)]);
		default:
			return conventional;
	}
}

export function noteName(midi: number, names: NameTable = conventional) {
	const spelling = names[pitchClass(midi)];
	return `${formatSpelling(spelling)}${Math.floor((midi - spelling.accidental) / 12) - 1}`;
}

/** The name of a root in the root picker for the current drill type. */
export function rootName(settings: Settings, root: number) {
	return formatSpelling(namesFor({ ...settings, root })[root]);
}

// Exercise generation ----------------------------------------------------------------------

/** Moves a block of notes by octaves until it fits the keyboard, if it can. */
function fit(notes: number[], range: Range) {
	let shift = 0;
	const low = Math.min(...notes);
	const high = Math.max(...notes);
	while (high + shift > range.high && low + shift - 12 >= range.low) {
		shift -= 12;
	}
	while (low + shift < range.low && high + shift + 12 <= range.high) {
		shift += 12;
	}
	return shift ? notes.map((note) => note + shift) : notes;
}

const registerRoot = (settings: Settings) => 12 * (settings.register + 1) + settings.root;

function inDirection<T>(ascending: T[], direction: Settings["direction"]) {
	if (direction === "Up") {
		return ascending;
	}
	const descending = [...ascending].reverse();
	return direction === "Down" ? descending : [...ascending, ...descending.slice(1)];
}

function lickNotes(settings: Settings) {
	const notes = licks[settings.lick].notes;
	if (settings.section === "all") {
		return notes.map(([beat, offset]) => [beat, offset] as const);
	}
	const start = (settings.section - 1) * 4;
	return notes
		.filter(([beat]) => beat >= start && beat < start + 4)
		.map(([beat, offset]) => [beat - start, offset] as const);
}

export function sequence(settings: Settings, range: Range = fullRange): number[] {
	const root = registerRoot(settings);
	if (settings.mode === "lick") {
		return fit(
			lickNotes(settings).map(([, semitones]) => root + semitones),
			range,
		);
	}
	if (settings.mode === "chord" && settings.chordDrill === "Arpeggio") {
		return fit(arpeggio(settings), range);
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
	let notes: number[];
	if (settings.direction === "Down") {
		notes = [up[up.length - 1], ...descending];
	} else if (settings.direction === "Up") {
		notes = up;
	} else {
		notes = [...up, ...descending];
	}
	return fit(notes, range);
}

function arpeggio(settings: Settings) {
	const intervals = chords[settings.chord];
	const start = settings.inversion === "all" ? 0 : settings.inversion;
	const rotated = [
		...intervals.slice(start),
		...intervals.slice(0, start).map((interval) => interval + 12),
	];
	const root = registerRoot(settings);
	const up = Array.from({ length: settings.octaves }, (_, octave) =>
		rotated.map((interval) => root + interval + octave * 12),
	).flat();
	up.push(root + rotated[0] + settings.octaves * 12);
	return inDirection(up, settings.direction);
}

export function chordVoicing(root: number, quality: Chord, inversion: number): ChordStep {
	const intervals = chords[quality];
	return {
		root,
		inversion,
		quality,
		notes: [
			...intervals.slice(inversion).map((interval) => root + interval),
			...intervals.slice(0, inversion).map((interval) => root + interval + 12),
		],
	};
}

type Progression = "ii–V–I" | "Minor ii–V–i";
const progressions: Record<
	Progression,
	{ key: Scale; chords: readonly (readonly [number, Chord])[] }
> = {
	"ii–V–I": {
		key: "Major",
		chords: [
			[2, "Minor 7"],
			[7, "Dominant 7"],
			[0, "Major 7"],
		],
	},
	"Minor ii–V–i": {
		key: "Harmonic minor",
		chords: [
			[2, "Half-diminished 7"],
			[7, "Dominant 7"],
			[0, "Minor 7"],
		],
	},
};

export const isProgression = (drill: ChordDrill): drill is Progression => drill in progressions;

const movement = (from: number[], to: number[]) =>
	from.reduce((sum, note, index) => sum + Math.abs(note - to[index]), 0);

/** Each chord takes the inversion nearest to the previous chord, as a pianist would voice it. */
function progressionSteps(settings: Settings, drill: Progression, range: Range) {
	const center = registerRoot(settings) + 12;
	const steps: ChordStep[] = [];
	for (const [offset, quality] of progressions[drill].chords) {
		const root = settings.root + offset;
		let best: ChordStep | undefined;
		for (let register = root - 12; register <= pianoHigh; register += 12) {
			for (let inversion = 0; inversion < chords[quality].length; inversion++) {
				const step = chordVoicing(register, quality, inversion);
				if (step.notes[0] < range.low || step.notes.at(-1)! > range.high) {
					continue;
				}
				const previous = steps.at(-1);
				const cost = previous
					? movement(previous.notes, step.notes)
					: Math.abs(step.notes[0] - (center - 7));
				const bestCost = best
					? previous
						? movement(previous.notes, best.notes)
						: Math.abs(best.notes[0] - (center - 7))
					: Infinity;
				if (cost < bestCost) {
					best = step;
				}
			}
		}
		if (best) {
			steps.push(best);
		}
	}
	return steps;
}

export function chordSteps(settings: Settings, range: Range = fullRange): ChordStep[] {
	const { chord, chordDrill, direction, inversion, root } = settings;
	if (isProgression(chordDrill)) {
		return progressionSteps(settings, chordDrill, range);
	}
	const positions = inversion === "all" ? chords[chord].map((_, index) => index) : [inversion];
	const center = registerRoot(settings);
	const fits = (step: ChordStep) =>
		step.notes[0] >= range.low && step.notes[step.notes.length - 1] <= range.high;
	const fitted = (step: ChordStep) => {
		const notes = fit(step.notes, range);
		const shift = notes[0] - step.notes[0];
		return { ...step, root: step.root + shift, notes };
	};
	if (chordDrill === "One register") {
		return positions.map((position) => fitted(chordVoicing(center, chord, position)));
	}
	if (chordDrill === "Chromatic") {
		return positions.flatMap((position) =>
			inDirection(
				Array.from({ length: 12 }, (_, index) =>
					fitted(chordVoicing(center + index, chord, position)),
				),
				direction,
			),
		);
	}
	const ascending: ChordStep[] = [];
	for (let register = root; register <= range.high; register += 12) {
		for (const position of positions) {
			const step = chordVoicing(register, chord, position);
			if (fits(step)) {
				ascending.push(step);
			}
		}
	}
	return inDirection(ascending, direction);
}

/** Whether the drill is played against a count-in and graded for timing. */
export const isTimed = (settings: Settings) =>
	settings.mode === "rhythm" ||
	(settings.timed &&
		(settings.mode === "scale" ||
			settings.mode === "lick" ||
			(settings.mode === "chord" && settings.chordDrill === "Arpeggio")));

/** Swung eighths: an offbeat on the "and" moves to the last triplet of its beat. */
const swingBeat = (beat: number) =>
	beat - Math.floor(beat) === 0.5 ? Math.floor(beat) + 2 / 3 : beat;

/** Swings a part written in eighths. Sixteenths and triplets stay as written. */
const swingTimes = (times: number[], swing: boolean) =>
	swing && times.every((time) => Number.isInteger(time * 2)) ? times.map(swingBeat) : times;

/**
 * Lowers the octave count until a scale or arpeggio fits the keyboard, since a 49-key
 * keyboard can't play four octaves from every root.
 */
export function fitSettings(settings: Settings, range: Range = fullRange): Settings {
	const spans =
		settings.mode === "scale" || (settings.mode === "chord" && settings.chordDrill === "Arpeggio");
	let octaves = settings.octaves;
	while (spans && octaves > 1) {
		const notes = sequence({ ...settings, octaves }, range);
		if (Math.min(...notes) >= range.low && Math.max(...notes) <= range.high) {
			break;
		}
		octaves = (octaves - 1) as Settings["octaves"];
	}
	return octaves === settings.octaves ? settings : { ...settings, octaves };
}

/**
 * The notes or chords to play. Timed eighths are swung when `swing` is on, so grading matches
 * the backing and the lick preview.
 */
export function exerciseFor(
	requested: Settings,
	range: Range = fullRange,
	swing = false,
): Exercise {
	const settings = fitSettings(requested, range);
	if (settings.mode === "rhythm") {
		return { kind: "rhythm", beats: swingTimes(beatsFor(settings), swing) };
	}
	if (settings.mode === "chord" && settings.chordDrill !== "Arpeggio") {
		return {
			kind: "chords",
			steps: chordSteps(settings, range),
			bass: isProgression(settings.chordDrill)
				? "any"
				: settings.chordDrill === "One register"
					? "class"
					: "exact",
		};
	}
	const notes = sequence(settings, range);
	if (!isTimed(settings)) {
		return { kind: "notes", notes };
	}
	const straight =
		settings.mode === "lick"
			? lickNotes(settings).map(([beat]) => beat)
			: notes.map((_, index) => index / settings.subdivision);
	const times = swingTimes(straight, swing);
	const last = times.at(-1) ?? 0;
	const length =
		settings.mode === "lick"
			? settings.section === "all"
				? licks[settings.lick].bars * 4
				: 4
			: Math.ceil((last + 1) / 4) * 4;
	return { kind: "notes", notes, times, length };
}

export function chordMatches(target: number[], played: Iterable<number>, bass: BassRule = "class") {
	const notes = [...played].sort((a, b) => a - b);
	const classes = new Set(notes.map(pitchClass));
	if (!notes.length || classes.size !== new Set(target.map(pitchClass)).size) {
		return false;
	}
	if (bass === "exact" && notes[0] !== target[0]) {
		return false;
	}
	if (bass === "class" && pitchClass(notes[0]) !== pitchClass(target[0])) {
		return false;
	}
	return target.every((note) => classes.has(pitchClass(note)));
}

export function beatsFor(settings: Settings) {
	return Array.from({ length: settings.bars }, (_, bar) =>
		patterns[settings.pattern].map((beat) => beat + bar * 4),
	).flat();
}

/** How far from a beat a hit still counts as on time. */
export const hitWindow = (beatMs: number) => Math.min(beatMs / 7, 160);

export function closestBeat(
	beats: number[],
	elapsed: number,
	beatMs: number,
	graded: Record<number, boolean>,
	window = hitWindow(beatMs),
) {
	let index = -1;
	let distance = window;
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
	const root = rootName(settings, settings.root);
	switch (settings.mode) {
		case "scale":
			return `${root} ${settings.scale}`;
		case "chord":
			if (isProgression(settings.chordDrill)) {
				return `${settings.chordDrill} in ${root}`;
			}
			return settings.chordDrill === "Arpeggio"
				? `${root} ${settings.chord} arpeggio`
				: `${root} ${settings.chord}`;
		case "rhythm":
			return settings.pattern;
		case "lick":
			return `${root} ${licks[settings.lick].name}`;
	}
}

const octaveText = (octaves: number) => `${octaves} ${octaves === 1 ? "octave" : "octaves"}`;
const timing = (settings: Settings) => (settings.timed ? ` · In time at ${settings.bpm} BPM` : "");

export function detailFor(settings: Settings) {
	switch (settings.mode) {
		case "scale":
			return `${settings.direction} · ${octaveText(settings.octaves)}${timing(settings)}`;
		case "chord": {
			const position =
				settings.inversion === "all" ? "All inversions" : inversions[settings.inversion];
			if (isProgression(settings.chordDrill)) {
				return "Voice-led seventh chords";
			}
			if (settings.chordDrill === "Arpeggio") {
				return `${settings.inversion === "all" ? "Root position" : position} · ${settings.direction} · ${octaveText(settings.octaves)}${timing(settings)}`;
			}
			return settings.chordDrill === "One register"
				? position
				: `${settings.chordDrill} · ${position} · ${settings.direction}`;
		}
		case "rhythm":
			return `${settings.bars} ${settings.bars === 1 ? "bar" : "bars"} · ${settings.bpm} BPM`;
		case "lick": {
			const section = settings.section === "all" ? "" : ` · Bar ${settings.section}`;
			return `${licks[settings.lick].description}${section}${timing(settings)}`;
		}
	}
}

export function accuracy(correct: number, mistakes: number) {
	return correct + mistakes ? Math.round((100 * correct) / (correct + mistakes)) : 0;
}

// Fingering --------------------------------------------------------------------------------

/** Standard one-octave major-scale fingerings, indexed by root pitch class. */
const majorFingering: Record<"right" | "left", readonly (readonly number[])[]> = {
	right: [
		[1, 2, 3, 1, 2, 3, 4, 5],
		[2, 3, 1, 2, 3, 4, 1, 2],
		[1, 2, 3, 1, 2, 3, 4, 5],
		[3, 1, 2, 3, 4, 1, 2, 3],
		[1, 2, 3, 1, 2, 3, 4, 5],
		[1, 2, 3, 4, 1, 2, 3, 4],
		[2, 3, 4, 1, 2, 3, 1, 2],
		[1, 2, 3, 1, 2, 3, 4, 5],
		[3, 4, 1, 2, 3, 1, 2, 3],
		[1, 2, 3, 1, 2, 3, 4, 5],
		[4, 1, 2, 3, 1, 2, 3, 4],
		[1, 2, 3, 1, 2, 3, 4, 5],
	],
	left: [
		[5, 4, 3, 2, 1, 3, 2, 1],
		[3, 2, 1, 4, 3, 2, 1, 3],
		[5, 4, 3, 2, 1, 3, 2, 1],
		[3, 2, 1, 4, 3, 2, 1, 3],
		[5, 4, 3, 2, 1, 3, 2, 1],
		[5, 4, 3, 2, 1, 3, 2, 1],
		[4, 3, 2, 1, 3, 2, 1, 4],
		[5, 4, 3, 2, 1, 3, 2, 1],
		[3, 2, 1, 4, 3, 2, 1, 3],
		[5, 4, 3, 2, 1, 3, 2, 1],
		[3, 2, 1, 4, 3, 2, 1, 3],
		[4, 3, 2, 1, 4, 3, 2, 1],
	],
};

/** Fingers for each note of a major-scale drill, or null for drills without a standard fingering. */
export function fingeringFor(settings: Settings, notes: number[], hand: "right" | "left") {
	if (settings.mode !== "scale" || settings.scale !== "Major" || !notes.length) {
		return null;
	}
	const pattern = majorFingering[hand][settings.root];
	const ascending =
		hand === "right"
			? [...Array.from({ length: settings.octaves }, () => pattern.slice(0, 7)).flat(), pattern[7]]
			: [pattern[0], ...Array.from({ length: settings.octaves }, () => pattern.slice(1)).flat()];
	const lowest = Math.min(...notes);
	return notes.map((note) => {
		const degree = scales.Major.indexOf(
			pitchClass(note - settings.root) as (typeof scales.Major)[number],
		);
		return ascending[Math.floor((note - lowest) / 12) * 7 + degree];
	});
}
