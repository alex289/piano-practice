import { createFileRoute } from "@tanstack/react-router";
import { desc, eq } from "drizzle-orm";
import { attemptInput, settingsSchema } from "../../practice/history";
import { appOrigin, getAuthProviderId, getSession } from "../../server/auth";
import { database } from "../../server/db";
import { attempt } from "../../server/schema";

const maxBodyBytes = 4096;

function respond(status: number, headers: Headers) {
	return new Response(null, { status, headers });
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

export const Route = createFileRoute("/api/practice")({
	server: {
		handlers: {
			GET: async ({ request }) => {
				const { session, headers } = await getSession(request);
				const rows = session
					? database()
							.db.select({
								id: attempt.id,
								settings: attempt.settings,
								correct: attempt.correct,
								mistakes: attempt.mistakes,
								elapsedMs: attempt.elapsedMs,
								createdAt: attempt.createdAt,
							})
							.from(attempt)
							.where(eq(attempt.userId, session.user.id))
							.orderBy(desc(attempt.createdAt))
							.limit(20)
							.all()
					: [];
				// Skip rows saved by an older release whose settings no longer validate.
				const attempts = rows.flatMap((row) => {
					const settings = settingsSchema.safeParse(row.settings);
					return settings.success ? [{ ...row, settings: settings.data }] : [];
				});
				headers.set("Cache-Control", "private, no-store");
				return Response.json(
					{
						authProviderId: getAuthProviderId(),
						user: session ? { name: session.user.name } : null,
						attempts,
					},
					{ headers },
				);
			},
			POST: async ({ request }) => {
				if (request.headers.get("origin") !== appOrigin) {
					return new Response(null, { status: 403 });
				}
				const { session, headers } = await getSession(request);
				if (!session) {
					return respond(401, headers);
				}
				const result = attemptInput.safeParse(await readJson(request));
				if (!result.success) {
					return respond(400, headers);
				}
				database()
					.db.insert(attempt)
					.values({ ...result.data, userId: session.user.id })
					.onConflictDoNothing()
					.run();
				return respond(204, headers);
			},
		},
	},
});
