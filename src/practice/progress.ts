import { accuracy, fitSettings, isProgression, type Range, type Settings } from "./exercises.ts";
import { settingsSchema, type AttemptInput } from "./history.ts";

/** Progress in one key of an exercise family. */
export type KeyProgress = {
	/** Root pitch class, 0 (C) to 11 (B). */
	root: number;
	attempts: number;
	/** Best accuracy percentage, or null without attempts. */
	bestAccuracy: number | null;
	/** Fastest tempo played at {@link masteryAccuracy} or better, or null. */
	bestBpm: number | null;
};

/** The accuracy an attempt needs to count toward `bestBpm`. */
export const masteryAccuracy = 90;

/** Fills defaults for fields added after the settings were saved. */
function normalize(settings: Settings): Settings {
	const parsed = settingsSchema.safeParse(settings);
	return parsed.success ? parsed.data : settings;
}

/** The settings that define an exercise in each mode. Others are leftovers from other tabs. */
function relevant(settings: Settings): (keyof Settings)[] {
	const timing: (keyof Settings)[] = settings.timed ? ["timed", "subdivision"] : ["timed"];
	switch (settings.mode) {
		case "scale":
			return ["mode", "scale", "direction", "octaves", ...timing];
		case "chord":
			if (isProgression(settings.chordDrill)) {
				return ["mode", "chordDrill"];
			}
			return settings.chordDrill === "Arpeggio"
				? ["mode", "chord", "chordDrill", "inversion", "direction", "octaves", ...timing]
				: ["mode", "chord", "chordDrill", "inversion", "direction"];
		case "rhythm":
			return ["mode", "pattern", "bars"];
		case "lick":
			return ["mode", "lick", "section", "timed"];
	}
}

function keyOf(settings: Settings) {
	const keys = [...relevant(settings)].sort();
	// An arpeggio "all" starts on the root, the same exercise as starting on inversion 0.
	const normalized =
		settings.mode === "chord" && settings.chordDrill === "Arpeggio" && settings.inversion === "all"
			? { ...settings, inversion: 0 as const }
			: settings;
	return JSON.stringify(Object.fromEntries(keys.map((key) => [key, normalized[key]])));
}

/**
 * Identifies an exercise independent of its key, tempo, and starting octave: the settings that
 * matter for its mode, with sorted keys, after filling defaults.
 */
export function familyKey(settings: Settings) {
	return keyOf(normalize(settings));
}

/**
 * Progress in each of the 12 keys, indexed by root pitch class, for the family of `settings`.
 * With a keyboard `range`, each key is matched as it was played there, since a smaller keyboard
 * fits fewer octaves from some roots than others.
 */
export function progressByKey(
	attempts: readonly Pick<AttemptInput, "settings" | "correct" | "mistakes">[],
	settings: Settings,
	range?: Range,
): KeyProgress[] {
	const families = Array.from({ length: 12 }, (_, root) =>
		familyKey(range ? fitSettings({ ...settings, root }, range) : settings),
	);
	const keys: KeyProgress[] = Array.from({ length: 12 }, (_, root) => ({
		root,
		attempts: 0,
		bestAccuracy: null,
		bestBpm: null,
	}));
	for (const attempt of attempts) {
		const played = normalize(attempt.settings);
		const entry = keys[played.root];
		if (!entry || keyOf(played) !== families[played.root]) {
			continue;
		}
		const score = accuracy(attempt.correct, attempt.mistakes);
		entry.attempts += 1;
		entry.bestAccuracy = Math.max(entry.bestAccuracy ?? score, score);
		if (score >= masteryAccuracy) {
			entry.bestBpm = Math.max(entry.bestBpm ?? played.bpm, played.bpm);
		}
	}
	return keys;
}
