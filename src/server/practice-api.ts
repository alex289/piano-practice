import { and, desc, eq, lt, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { Settings } from "../practice/exercises.ts";
import { attemptsToCsv, attemptsToJson } from "../practice/export.ts";
import { attemptInput, settingsSchema, type Attempt, type History } from "../practice/history.ts";
import { progressByKey, type KeyProgress } from "../practice/progress.ts";
import type { AppDatabase } from "./db.ts";
import { attempt } from "./schema.ts";

export type SessionResult = {
	session: { user: { id: string; name: string } } | null;
	/** Set-Cookie headers to forward on every response. */
	headers: Headers;
};

export type PracticeApiDeps = {
	db: AppDatabase;
	getSession: (request: Request) => Promise<SessionResult>;
	/** The browser-facing origin that writes must come from. */
	appOrigin: string;
	authProviderId: () => string | null;
};

export type ProgressResponse = { keys: KeyProgress[] };

const maxBodyBytes = 4096;
const modes = ["scale", "chord", "rhythm", "lick"] as const;

const listQuery = z.object({
	mode: z.enum(modes).optional(),
	cursor: z.string().min(1).max(200).optional(),
	limit: z.coerce.number().int().min(1).max(50).default(20),
});
const deleteQuery = z.union([
	z.object({ id: z.uuid() }).strict(),
	z.object({ all: z.literal("1") }).strict(),
]);
const exportQuery = z.object({ format: z.enum(["json", "csv"]).default("json") });

type Row = typeof attempt.$inferSelect;
type Cursor = { createdAt: number; id: string };

/** Opaque keyset position: the (createdAt, id) of the last attempt on a page. */
function encodeCursor(cursor: Cursor) {
	return Buffer.from(JSON.stringify([cursor.createdAt, cursor.id])).toString("base64url");
}

function decodeCursor(value: string): Cursor | undefined {
	try {
		const parsed: unknown = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
		if (
			Array.isArray(parsed) &&
			parsed.length === 2 &&
			Number.isSafeInteger(parsed[0]) &&
			typeof parsed[1] === "string"
		) {
			return { createdAt: parsed[0], id: parsed[1] };
		}
	} catch {
		// Fall through to reject the cursor.
	}
	return undefined;
}

const midiNote = z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(0).max(127));
const rangeQuery = z
	.object({ low: midiNote.optional(), high: midiNote.optional() })
	.refine(
		({ low, high }) => (low === undefined) === (high === undefined) && (low ?? 0) < (high ?? 1),
	)
	.transform(({ low, high }) =>
		low === undefined || high === undefined ? undefined : { low, high },
	);

function queryOf(request: Request) {
	return Object.fromEntries(new URL(request.url).searchParams);
}

function noStore(headers: Headers) {
	headers.set("Cache-Control", "private, no-store");
	return headers;
}

function empty(status: number, headers = new Headers()) {
	return new Response(null, { status, headers: noStore(headers) });
}

async function readJson(request: Request) {
	const declared = Number(request.headers.get("content-length"));
	if (declared > maxBodyBytes || !request.body) {
		return undefined;
	}
	const chunks: Uint8Array[] = [];
	let size = 0;
	for await (const chunk of request.body) {
		size += chunk.byteLength;
		if (size > maxBodyBytes) {
			return undefined;
		}
		chunks.push(chunk);
	}
	try {
		return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
	} catch {
		return undefined;
	}
}

/** Parses saved settings, filling defaults added since. Older rows may no longer validate. */
function parseSettings(value: unknown) {
	const result = settingsSchema.safeParse(value);
	return result.success ? result.data : undefined;
}

function serialize(row: Row, settings: Settings): Attempt {
	return {
		id: row.id,
		settings,
		correct: row.correct,
		mistakes: row.mistakes,
		elapsedMs: row.elapsedMs,
		createdAt: row.createdAt.toISOString(),
	};
}

export function createPracticeApi({ db, getSession, appOrigin, authProviderId }: PracticeApiDeps) {
	const owned = (userId: string, mode?: Settings["mode"]): SQL | undefined =>
		and(
			eq(attempt.userId, userId),
			mode ? sql`json_extract(${attempt.settings}, '$.mode') = ${mode}` : undefined,
		);

	const newestFirst = [desc(attempt.createdAt), desc(attempt.id)];

	function page(userId: string, mode: Settings["mode"] | undefined, limit: number, after?: Cursor) {
		const attempts: Attempt[] = [];
		let last = after;
		for (;;) {
			const position = last
				? or(
						lt(attempt.createdAt, new Date(last.createdAt)),
						and(eq(attempt.createdAt, new Date(last.createdAt)), lt(attempt.id, last.id)),
					)
				: undefined;
			const rows = db
				.select()
				.from(attempt)
				.where(and(owned(userId, mode), position))
				.orderBy(...newestFirst)
				.limit(limit + 1)
				.all();
			for (const row of rows) {
				if (attempts.length === limit) {
					return { attempts, nextCursor: last ? encodeCursor(last) : null };
				}
				last = { createdAt: row.createdAt.getTime(), id: row.id };
				const settings = parseSettings(row.settings);
				if (settings) {
					attempts.push(serialize(row, settings));
				}
			}
			// A short batch is the end. A full one may continue past skipped invalid rows.
			if (rows.length <= limit) {
				return { attempts, nextCursor: null };
			}
		}
	}

	function allRows(userId: string, mode?: Settings["mode"]) {
		return db
			.select()
			.from(attempt)
			.where(owned(userId, mode))
			.orderBy(...newestFirst)
			.all();
	}

	/** `GET /api/practice?mode=&cursor=&limit=` */
	async function list(request: Request) {
		const query = listQuery.safeParse(queryOf(request));
		const after = query.data?.cursor === undefined ? undefined : decodeCursor(query.data.cursor);
		if (!query.success || (query.data.cursor !== undefined && !after)) {
			return empty(400);
		}
		const { session, headers } = await getSession(request);
		const { attempts, nextCursor } = session
			? page(session.user.id, query.data.mode, query.data.limit, after)
			: { attempts: [], nextCursor: null };
		const body: History = {
			authProviderId: authProviderId(),
			user: session ? { id: session.user.id, name: session.user.name } : null,
			attempts,
			nextCursor,
		};
		return Response.json(body, { headers: noStore(headers) });
	}

	/** Whether the client acted for a different account than the one signed in now. */
	const switched = (request: Request, userId: string) => {
		const expected = request.headers.get("x-practice-user");
		return expected !== null && expected !== userId;
	};

	/**
	 * `POST /api/practice` with an {@link attemptInput} body. Retrying the same ID is a no-op. An
	 * `X-Practice-User` header names the account the attempt was recorded for. If another account
	 * is signed in now, the attempt is refused with 409 so it isn't saved to the wrong account.
	 * Deleting honors the same header.
	 */
	async function save(request: Request) {
		if (request.headers.get("origin") !== appOrigin) {
			return empty(403);
		}
		const { session, headers } = await getSession(request);
		if (!session) {
			return empty(401, headers);
		}
		if (switched(request, session.user.id)) {
			return empty(409, headers);
		}
		const result = attemptInput.safeParse(await readJson(request));
		if (!result.success) {
			return empty(400, headers);
		}
		db.insert(attempt)
			.values({ ...result.data, userId: session.user.id })
			.onConflictDoNothing()
			.run();
		return empty(204, headers);
	}

	/** `DELETE /api/practice?id=<uuid>` or `DELETE /api/practice?all=1` */
	async function remove(request: Request) {
		if (request.headers.get("origin") !== appOrigin) {
			return empty(403);
		}
		const { session, headers } = await getSession(request);
		if (!session) {
			return empty(401, headers);
		}
		const query = deleteQuery.safeParse(queryOf(request));
		if (!query.success) {
			return empty(400, headers);
		}
		const userId = session.user.id;
		if (switched(request, userId)) {
			return empty(409, headers);
		}
		db.delete(attempt)
			.where(
				"id" in query.data
					? and(eq(attempt.userId, userId), eq(attempt.id, query.data.id))
					: eq(attempt.userId, userId),
			)
			.run();
		return empty(204, headers);
	}

	/** `GET /api/practice/export?format=json|csv` */
	async function exportHistory(request: Request) {
		const query = exportQuery.safeParse(queryOf(request));
		if (!query.success) {
			return empty(400);
		}
		const { session, headers } = await getSession(request);
		if (!session) {
			return empty(401, headers);
		}
		const rows = allRows(session.user.id);
		const { format } = query.data;
		noStore(headers);
		headers.set("Content-Disposition", `attachment; filename="piano-practice-history.${format}"`);
		const exported = rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
		if (format === "csv") {
			headers.set("Content-Type", "text/csv; charset=utf-8");
			return new Response(attemptsToCsv(exported), { headers });
		}
		return Response.json(attemptsToJson(exported), { headers });
	}

	/** `GET /api/practice/progress?settings=<JSON>[&low=<MIDI>&high=<MIDI>]`, the keyboard range. */
	async function progress(request: Request) {
		const query = queryOf(request);
		let settings: Settings | undefined;
		try {
			settings = parseSettings(JSON.parse(query.settings ?? ""));
		} catch {
			settings = undefined;
		}
		const range = rangeQuery.safeParse(query);
		if (!settings || !range.success) {
			return empty(400);
		}
		const { session, headers } = await getSession(request);
		if (!session) {
			return empty(401, headers);
		}
		const attempts = allRows(session.user.id, settings.mode).flatMap((row) => {
			const saved = parseSettings(row.settings);
			return saved ? [{ ...row, settings: saved }] : [];
		});
		const body: ProgressResponse = { keys: progressByKey(attempts, settings, range.data) };
		return Response.json(body, { headers: noStore(headers) });
	}

	return { list, save, remove, exportHistory, progress };
}

export type PracticeApi = ReturnType<typeof createPracticeApi>;
