import { chords, pitchClass, scales, type Settings } from "./exercises.ts";
import { licks } from "./licks.ts";

export const backingStyles = ["Off", "Bass groove", "Bass & chords"] as const;
export type Backing = (typeof backingStyles)[number];
export const ticksPerBeat = 6;
export const ticksPerBar = 4 * ticksPerBeat;

type Harmony = { root: number; intervals: readonly number[] };
type Voice = { note: number; length: number; level: number; instrument: "bass" | "chord" };

export function harmonyFor(settings: Settings, chordRoot: number, tick: number): Harmony {
	if (settings.mode === "lick") {
		const lick = licks[settings.lick];
		const beat = (tick % (lick.bars * ticksPerBar)) / ticksPerBeat;
		const [, offset, intervals] =
			[...lick.harmony].reverse().find(([start]) => start <= beat) ?? lick.harmony[0];
		return { root: settings.root + offset, intervals };
	}
	if (settings.mode === "chord") {
		return { root: chordRoot, intervals: chords[settings.chord] };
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
	chordRoot: number,
	tick: number,
	backing: Backing,
): Voice[] {
	if (backing === "Off" || tick < 0) {
		return [];
	}
	const slot = tick % ticksPerBar;
	if (
		slot !== 0 &&
		slot !== 4 &&
		slot !== 6 &&
		slot !== 12 &&
		slot !== 16 &&
		slot !== 18 &&
		slot !== 22
	) {
		return [];
	}
	const { root, intervals } = harmonyFor(settings, chordRoot, tick);
	const bass = 36 + pitchClass(root);
	const fifth = intervals.find((note) => note >= 6 && note <= 8) ?? 7;
	const third = intervals.find((note) => note === 3 || note === 4) ?? fifth;
	const voices: Voice[] = [];
	if (slot === 0 || slot === 6 || slot === 12 || slot === 18 || slot === 22) {
		const offset = slot === 0 || slot === 12 ? 0 : slot === 6 ? fifth : slot === 18 ? 12 : third;
		voices.push({
			note: bass + offset,
			length: slot === 22 ? 0.24 : 0.68,
			level: slot === 0 ? 0.16 : 0.11,
			instrument: "bass",
		});
	}
	if (
		backing === "Bass & chords" &&
		(slot === 0 || slot === 4 || slot === 12 || slot === 16 || slot === 22)
	) {
		for (const offset of intervals) {
			voices.push({
				note: 53 + pitchClass(root + offset - 53),
				length: slot === 0 || slot === 12 ? 0.62 : 0.26,
				level: slot === 0 || slot === 12 ? 0.055 : 0.034,
				instrument: "chord",
			});
		}
	}
	return voices;
}
