import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { genericOAuth } from "better-auth/plugins";
import { database } from "./db.ts";
import { readOidcConfig } from "./oidc-config.ts";
import * as schema from "./schema.ts";

export const appOrigin = new URL(process.env.APP_URL || "http://localhost:4187").origin;

export function getAuthProviderId() {
	return readOidcConfig(process.env)?.provider.providerId ?? null;
}

function setupAuth() {
	const config = readOidcConfig(process.env);
	if (!config) {
		return null;
	}
	return betterAuth({
		appName: "Piano Practice",
		baseURL: appOrigin,
		secret: config.secret,
		database: drizzleAdapter(database().db, { provider: "sqlite", schema }),
		account: { encryptOAuthTokens: true },
		plugins: [genericOAuth({ config: [config.provider] })],
	});
}

let instance: ReturnType<typeof setupAuth> | undefined;
export function getAuth() {
	if (instance === undefined) {
		instance = setupAuth();
	}
	return instance;
}

/**
 * Reads the session and returns the cookies Better Auth wants to set. Better Auth
 * extends active sessions in the database, so callers must forward these cookies
 * or the browser will drop the session when the original cookie expires.
 */
export async function getSession(request: Request) {
	const auth = getAuth();
	if (!auth) {
		return { session: null, headers: new Headers() };
	}
	const { response, headers } = await auth.api.getSession({
		headers: request.headers,
		returnHeaders: true,
	});
	const cookies = new Headers();
	for (const cookie of headers.getSetCookie()) {
		cookies.append("Set-Cookie", cookie);
	}
	return { session: response, headers: cookies };
}
