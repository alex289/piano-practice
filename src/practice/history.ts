import { z } from "zod";
import { chordDrills, chords, directions, patterns, scales } from "./exercises.ts";
import { licks } from "./licks.ts";

export const settingsSchema = z
	.object({
		mode: z.enum(["scale", "chord", "rhythm", "lick"]),
		root: z.number().int().min(0).max(11),
		scale: z.enum(Object.keys(scales) as (keyof typeof scales)[]),
		chord: z.enum(Object.keys(chords) as (keyof typeof chords)[]),
		inversion: z.union([z.number().int().min(0).max(3), z.literal("all")]),
		chordDrill: z.enum(chordDrills).default("Single chord"),
		lick: z.enum(Object.keys(licks) as (keyof typeof licks)[]).default("blues-turnaround"),
		direction: z.enum(directions),
		octaves: z.union([z.literal(1), z.literal(2)]),
		pattern: z.enum(Object.keys(patterns) as (keyof typeof patterns)[]),
		bars: z.union([z.literal(1), z.literal(2), z.literal(4)]),
		bpm: z.number().int().min(30).max(240),
	})
	.refine(
		(settings) =>
			settings.inversion === "all" || settings.inversion < chords[settings.chord].length,
	);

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
export type Attempt = AttemptInput & { createdAt: string };
export type History = {
	authProviderId: string | null;
	user: { name: string } | null;
	attempts: Attempt[];
};
