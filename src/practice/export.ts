import { accuracy, titleFor } from "./exercises.ts";
import { settingsSchema } from "./history.ts";

/** An attempt as stored. Settings from an older release may no longer validate. */
export type ExportRow = {
	id: string;
	createdAt: string;
	correct: number;
	mistakes: number;
	elapsedMs: number;
	settings: unknown;
};

const csvColumns = [
	"createdAt",
	"id",
	"mode",
	"title",
	"root",
	"bpm",
	"correct",
	"mistakes",
	"accuracy",
	"elapsedMs",
	"settings",
] as const;

function csvField(value: string | number) {
	const text = String(value);
	return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function csvRow(row: ExportRow) {
	const parsed = settingsSchema.safeParse(row.settings);
	const raw = (row.settings ?? {}) as Partial<Record<string, unknown>>;
	const field = (value: unknown) =>
		typeof value === "string" || typeof value === "number" ? value : "";
	const values: Record<(typeof csvColumns)[number], string | number> = {
		createdAt: row.createdAt,
		id: row.id,
		mode: field(raw.mode),
		title: parsed.success ? titleFor(parsed.data) : "",
		root: field(raw.root),
		bpm: field(raw.bpm),
		correct: row.correct,
		mistakes: row.mistakes,
		accuracy: accuracy(row.correct, row.mistakes),
		elapsedMs: row.elapsedMs,
		settings: JSON.stringify(parsed.success ? parsed.data : row.settings),
	};
	return csvColumns.map((column) => csvField(values[column])).join(",");
}

/** One row per attempt, with a byte order mark so spreadsheet apps read note names as UTF-8. */
export function attemptsToCsv(rows: readonly ExportRow[]) {
	return `﻿${[csvColumns.join(","), ...rows.map(csvRow)].join("\r\n")}\r\n`;
}

/** The JSON export: newer settings are filled in, older invalid ones are kept as stored. */
export function attemptsToJson(rows: readonly ExportRow[]) {
	return {
		exportedAt: new Date().toISOString(),
		attempts: rows.map((row) => {
			const parsed = settingsSchema.safeParse(row.settings);
			return { ...row, settings: parsed.success ? parsed.data : row.settings };
		}),
	};
}
