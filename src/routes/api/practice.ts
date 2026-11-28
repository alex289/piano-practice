import { createFileRoute } from "@tanstack/react-router";
import { desc, eq } from "drizzle-orm";
import { attemptInput, settingsSchema } from "../../practice/history";
import { appOrigin, getAuth, getAuthProviderId } from "../../server/auth";
import { database } from "../../server/db";
import { attempt } from "../../server/schema";

export const Route = createFileRoute("/api/practice")({
	server: {
		handlers: {
			GET: async ({ request }) => {
				const auth = getAuth();
				const session = await auth?.api.getSession({ headers: request.headers });
				const attempts = session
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
				return Response.json(
					{
						authProviderId: getAuthProviderId(),
						user: session ? { name: session.user.name } : null,
						attempts: attempts.map((row) => ({
							...row,
							settings: settingsSchema.parse(row.settings),
						})),
					},
					{ headers: { "Cache-Control": "private, no-store" } },
				);
			},
			POST: async ({ request }) => {
				if (request.headers.get("origin") !== appOrigin) {
					return new Response(null, { status: 403 });
				}
				const session = await getAuth()?.api.getSession({ headers: request.headers });
				if (!session) {
					return new Response(null, { status: 401 });
				}
				let input: unknown;
				try {
					input = await request.json();
				} catch {
					return new Response(null, { status: 400 });
				}
				const result = attemptInput.safeParse(input);
				if (!result.success) {
					return new Response(null, { status: 400 });
				}
				database()
					.db.insert(attempt)
					.values({ ...result.data, userId: session.user.id })
					.onConflictDoNothing()
					.run();
				return new Response(null, { status: 204 });
			},
		},
	},
});
