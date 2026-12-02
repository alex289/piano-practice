import { readOidcConfig } from "./oidc-config.ts";

export type HealthDeps = {
	env: NodeJS.ProcessEnv;
	/** Throws when the database is unavailable. */
	ping: () => void;
	log?: (message: string) => void;
};

/** `GET /api/health`: 200 `{ ok: true }`, or 503 `{ ok: false, error }` for operators. */
export function createHealthCheck({ env, ping, log = defaultLog }: HealthDeps) {
	const headers = { "Cache-Control": "no-store" };
	let reported: string | undefined;
	const fail = (error: string) => {
		// Log each distinct problem once instead of on every container health probe.
		if (reported !== error) {
			reported = error;
			log(`[health] ${error}`);
		}
		return Response.json({ ok: false, error }, { status: 503, headers });
	};

	return () => {
		try {
			readOidcConfig(env);
		} catch (error) {
			return fail(`Invalid OIDC configuration: ${(error as Error).message}`);
		}
		try {
			ping();
		} catch (error) {
			return fail(`Database unavailable: ${(error as Error).message}`);
		}
		reported = undefined;
		return Response.json({ ok: true }, { headers });
	};
}

function defaultLog(message: string) {
	// oxlint-disable-next-line no-console
	console.error(message);
}
