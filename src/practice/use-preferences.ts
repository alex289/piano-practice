import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import { backingStyles, feels } from "./backing.ts";
import { defaults, keyboardRanges, type KeyboardSize, type Settings } from "./exercises.ts";
import { settingsSchema } from "./history.ts";

export const keyCycles = ["Chromatic", "Circle of 4ths", "Circle of 5ths", "Random"] as const;
export type KeyCycle = (typeof keyCycles)[number];

const fields = {
	settings: settingsSchema,
	hints: z.boolean(),
	sound: z.boolean(),
	fullKeyboard: z.boolean(),
	backing: z.enum(backingStyles),
	backingVolume: z.number().min(0).max(100),
	feel: z.enum(feels),
	clickVolume: z.number().min(0).max(100),
	previewVolume: z.number().min(0).max(100),
	loopPreview: z.boolean(),
	autoAdvance: z.boolean(),
	advanceThreshold: z.union([z.literal(0), z.literal(90)]),
	keyboard: z.enum(Object.keys(keyboardRanges) as KeyboardSize[]),
	keyCycle: z.enum(keyCycles),
	latencyMs: z.number().int().min(-300).max(300),
	chordWindowMs: z.number().int().min(40).max(400),
	playToStart: z.boolean(),
	autoRepeat: z.boolean(),
	tempoStep: z.number().int().min(0).max(20),
	monitor: z.boolean(),
	wakeLock: z.boolean(),
	fingering: z.enum(["Off", "Right hand", "Left hand"]),
	shortcuts: z.boolean(),
	computerKeys: z.boolean(),
	localHistory: z.boolean(),
};
export type Preferences = { [Key in keyof typeof fields]: z.infer<(typeof fields)[Key]> };
export const defaultPreferences: Preferences = {
	settings: defaults,
	hints: true,
	sound: true,
	fullKeyboard: false,
	backing: "Off",
	backingVolume: 65,
	feel: "Auto",
	clickVolume: 80,
	previewVolume: 80,
	loopPreview: false,
	autoAdvance: false,
	advanceThreshold: 0,
	keyboard: "88 keys",
	keyCycle: "Chromatic",
	latencyMs: 0,
	chordWindowMs: 120,
	playToStart: false,
	autoRepeat: false,
	tempoStep: 0,
	monitor: false,
	wakeLock: true,
	fingering: "Off",
	shortcuts: true,
	computerKeys: true,
	localHistory: true,
};

/** Restores each saved preference that is still valid, keeping defaults for the rest. */
export function restorePreferences(saved: unknown): Preferences {
	const restored: Record<string, unknown> = { ...defaultPreferences };
	if (saved && typeof saved === "object") {
		for (const [key, schema] of Object.entries(fields)) {
			const parsed = schema.safeParse((saved as Record<string, unknown>)[key]);
			if (parsed.success) {
				restored[key] = parsed.data;
			}
		}
	}
	return restored as Preferences;
}
const storageKey = "piano-practice-preferences";

/** Preferences and the last exercise, kept in this browser. */
export function usePreferences() {
	const [preferences, setPreferences] = useState(defaultPreferences);

	useEffect(() => {
		// The initial defaults are never written, so they can't overwrite stored preferences.
		if (preferences === defaultPreferences) {
			return;
		}
		try {
			localStorage.setItem(storageKey, JSON.stringify(preferences));
		} catch {
			// Keep preferences for this tab.
		}
	}, [preferences]);

	useEffect(() => {
		try {
			const saved = localStorage.getItem(storageKey);
			if (saved) {
				// oxlint-disable-next-line react/set-state-in-effect -- Read browser storage after hydration.
				setPreferences(restorePreferences(JSON.parse(saved)));
			}
		} catch {
			// Defaults still work when storage is unavailable or holds something unexpected.
		}
	}, []);

	const update = useCallback(
		(change: Partial<Preferences> | ((previous: Preferences) => Partial<Preferences>)) =>
			setPreferences((previous) => ({
				...previous,
				...(typeof change === "function" ? change(previous) : change),
			})),
		[],
	);
	const setSettings = useCallback(
		(change: Settings | ((previous: Settings) => Settings)) =>
			setPreferences((previous) => ({
				...previous,
				settings: typeof change === "function" ? change(previous.settings) : change,
			})),
		[],
	);
	return { preferences, update, setSettings };
}

/** The next root after `root` in the chosen key cycle. */
export function nextRoot(root: number, cycle: KeyCycle) {
	switch (cycle) {
		case "Circle of 4ths":
			return (root + 5) % 12;
		case "Circle of 5ths":
			return (root + 7) % 12;
		case "Random":
			return (root + 1 + Math.floor(Math.random() * 11)) % 12;
		default:
			return (root + 1) % 12;
	}
}

/** All twelve roots starting from `root`, in the order of the key cycle. */
export function rootsInCycle(root: number, cycle: KeyCycle) {
	if (cycle === "Random") {
		const rest = Array.from({ length: 11 }, (_, index) => (root + index + 1) % 12);
		for (let index = rest.length - 1; index > 0; index--) {
			const other = Math.floor(Math.random() * (index + 1));
			[rest[index], rest[other]] = [rest[other], rest[index]];
		}
		return [root, ...rest];
	}
	const roots = [root];
	while (roots.length < 12) {
		roots.push(nextRoot(roots.at(-1)!, cycle));
	}
	return roots;
}
