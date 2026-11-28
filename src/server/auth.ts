import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { genericOAuth } from "better-auth/plugins";
import { database } from "./db";
import { readOidcConfig } from "./oidc-config";
import * as schema from "./schema";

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
