import { appOrigin, getAuthProviderId, getSession } from "./auth.ts";
import { database } from "./db.ts";
import { createPracticeApi, type PracticeApi } from "./practice-api.ts";

let api: PracticeApi | undefined;

/** The practice API wired to the app database and Better Auth, created on first use. */
export function practiceApi() {
	api ??= createPracticeApi({
		db: database().db,
		getSession,
		appOrigin,
		authProviderId: getAuthProviderId,
	});
	return api;
}
