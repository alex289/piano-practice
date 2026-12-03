import { chords, pitchClass, scales, type Settings } from "./exercises.ts";
import { licks } from "./licks.ts";

export const backingStyles = ["Off", "Bass groove", "Bass & chords"] as const;
export type Backing = (typeof backingStyles)[number];
export const ticksPerBeat = 6;
export const ticksPerBar = 4 * ticksPerBeat;

export const feels = ["Auto", "Straight", "Swing"] as const;
export type Feel = (typeof feels)[number];
export type Harmony = { root: number; intervals: readonly number[] };
type Voice = { note: number; length: number; level: number; instrument: "bass" | "pad" };

/** Swing suits the blues and jazz material; scales and chords default to straight eighths. */
export function swingFor(settings: Settings, feel: Feel) {
	if (feel !== "Auto") {
		return feel === "Swing";
	}
	return settings.mode === "lick" || (settings.mode === "scale" && settings.scale === "Blues");
}

export function harmonyFor(settings: Settings, chord: Harmony | null, tick: number): Harmony {
	if (settings.mode === "lick") {
		const lick = licks[settings.lick];
		const bars = settings.section === "all" ? lick.bars : 1;
		const offset = settings.section === "all" ? 0 : (settings.section - 1) * 4;
		const beat = (tick % (bars * ticksPerBar)) / ticksPerBeat + offset;
		const [, root, intervals] =
			[...lick.harmony].reverse().find(([start]) => start <= beat) ?? lick.harmony[0];
		return { root: settings.root + root, intervals };
	}
	if (settings.mode === "chord") {
		return chord ?? { root: settings.root, intervals: chords[settings.chord] };
	}
	if (settings.mode === "scale") {
		// Build the vamp from the chosen scale, including its altered fifth or sixth when present.
		const scale: readonly number[] =
			settings.scale === "Melodic minor" && settings.direction === "Down"
				? scales["Natural minor"]
				: scales[settings.scale];
		const third = scale.find((interval) => interval === 3 || interval === 4);
		const fifth = scale.includes(7)
			? 7
			: scale.find((interval) => interval === 6 || interval === 8);
		const color = scale.find((interval) => interval >= 9);
		const intervals = [0, third, fifth, color].filter((interval) => interval !== undefined);
		if (settings.scale === "Melodic minor" && settings.direction === "Up & down") {
			return { root: settings.root, intervals: [0, 3, 7] };
		}
		// The blue fifth is a passing note if the natural fifth is also present.
		return { root: settings.root, intervals };
	}
	return { root: 0, intervals: chords["Major 7"] };
}

export function backingVoices(
	settings: Settings,
	chord: Harmony | null,
	tick: number,
	backing: Backing,
	swing = true,
): Voice[] {
	if (backing === "Off" || tick < 0) {
		return [];
	}
	const slot = tick % ticksPerBar;
	// The offbeat eighth lands two-thirds through a swung beat, or halfway when straight.
	const off = swing ? 4 : 3;
	const bassSlots = [0, 6, 12, 18, 18 + off];
	const chordSlots = [0, off, 12, 12 + off, 18 + off];
	const playsChord = backing === "Bass & chords" && chordSlots.includes(slot);
	if (!bassSlots.includes(slot) && !playsChord) {
		return [];
	}
	const { root, intervals } = harmonyFor(settings, chord, tick);
	const bass = 36 + pitchClass(root);
	const fifth = intervals.find((note) => note >= 6 && note <= 8) ?? 7;
	const third = intervals.find((note) => note === 3 || note === 4) ?? fifth;
	const voices: Voice[] = [];
	if (bassSlots.includes(slot)) {
		const offset = slot === 0 || slot === 12 ? 0 : slot === 6 ? fifth : slot === 18 ? 12 : third;
		voices.push({
			note: bass + offset,
			length: slot === 18 + off ? 0.24 : 0.68,
			level: slot === 0 ? 0.16 : 0.11,
			instrument: "bass",
		});
	}
	if (playsChord) {
		for (const offset of intervals) {
			voices.push({
				note: 53 + pitchClass(root + offset - 53),
				length: slot === 0 || slot === 12 ? 0.62 : 0.26,
				level: slot === 0 || slot === 12 ? 0.055 : 0.034,
				instrument: "pad",
			});
		}
	}
	return voices;
}
