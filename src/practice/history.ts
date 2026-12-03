import { z } from "zod";
import {
	chordDrills,
	chords,
	directions,
	lickSections,
	patterns,
	scales,
	type Settings,
} from "./exercises.ts";
import { licks } from "./licks.ts";

/** Scale names from earlier releases that now map to another entry. */
const renamedScales: Record<string, string> = { "Aeolian (natural minor)": "Natural minor" };

/**
 * Settings saved in history, the queue, or preferences. Fields added after the first release
 * have defaults so older saved settings still load.
 */
export const settingsSchema = z
	.object({
		mode: z.enum(["scale", "chord", "rhythm", "lick"]),
		root: z.number().int().min(0).max(11),
		scale: z.preprocess(
			(value) => (typeof value === "string" ? (renamedScales[value] ?? value) : value),
			z.enum(Object.keys(scales) as (keyof typeof scales)[]),
		),
		chord: z.enum(Object.keys(chords) as (keyof typeof chords)[]),
		inversion: z.union([z.number().int().min(0).max(3), z.literal("all")]),
		chordDrill: z.enum(chordDrills),
		lick: z.enum(Object.keys(licks) as (keyof typeof licks)[]),
		direction: z.enum(directions),
		octaves: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
		pattern: z.enum(Object.keys(patterns) as (keyof typeof patterns)[]),
		bars: z.union([z.literal(1), z.literal(2), z.literal(4)]),
		bpm: z.number().int().min(30).max(240),
		register: z
			.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)])
			.default(3),
		timed: z.boolean().default(false),
		subdivision: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).default(2),
		section: z.union([z.literal(lickSections[0]), z.literal(1), z.literal(2)]).default("all"),
	})
	.refine(
		(settings) =>
			settings.inversion === "all" || settings.inversion < chords[settings.chord].length,
	) satisfies z.ZodType<Settings, unknown>;

/** A v4 UUID. `crypto.randomUUID` is missing outside secure contexts, such as plain-HTTP LAN hosts. */
export function randomId() {
	if (typeof crypto.randomUUID === "function") {
		return crypto.randomUUID();
	}
	const bytes = crypto.getRandomValues(new Uint8Array(16));
	bytes[6] = (bytes[6] & 0x0f) | 0x40;
	bytes[8] = (bytes[8] & 0x3f) | 0x80;
	const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
	return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export const attemptInput = z.object({
	id: z.uuid(),
	settings: settingsSchema,
	correct: z.number().int().min(0).max(1000),
	mistakes: z.number().int().min(0).max(10000),
	elapsedMs: z.number().int().min(0).max(86_400_000),
});
export type AttemptInput = z.infer<typeof attemptInput>;
/** A saved attempt. `createdAt` is an ISO timestamp. */
export type Attempt = AttemptInput & { createdAt: string };
export type History = {
	authProviderId: string | null;
	user: { id: string; name: string } | null;
	/** Newest first. */
	attempts: Attempt[];
	/** Pass as `cursor` to load the next page, or null on the last page. */
	nextCursor: string | null;
};
