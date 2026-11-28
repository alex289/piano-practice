export function readOidcConfig(env: NodeJS.ProcessEnv) {
	const generic = Boolean(env.OIDC_DISCOVERY_URL || env.OIDC_CLIENT_ID || env.OIDC_CLIENT_SECRET);
	const discoveryUrl = generic ? env.OIDC_DISCOVERY_URL : env.POCKET_ID_DISCOVERY_URL;
	const clientId = generic ? env.OIDC_CLIENT_ID : env.POCKET_ID_CLIENT_ID;
	const clientSecret = generic ? env.OIDC_CLIENT_SECRET : env.POCKET_ID_CLIENT_SECRET;
	if (!discoveryUrl && !clientId && !clientSecret) {
		return null;
	}

	const secret = env.BETTER_AUTH_SECRET;
	const providerId = generic ? env.OIDC_PROVIDER_ID || "oidc" : "pocket-id";
	const method = (generic && env.OIDC_TOKEN_AUTH_METHOD) || "client_secret_post";

	if (method !== "client_secret_basic" && method !== "client_secret_post" && method !== "none") {
		throw new Error(
			"OIDC_TOKEN_AUTH_METHOD must be client_secret_basic, client_secret_post, or none",
		);
	}
	if (
		!discoveryUrl ||
		!clientId ||
		!secret ||
		secret.length < 32 ||
		(method === "none" ? clientSecret : !clientSecret)
	) {
		throw new Error(
			"Configure the OIDC discovery URL, client ID, client secret (unless using none), and a BETTER_AUTH_SECRET of at least 32 characters",
		);
	}
	if (!/^[a-z0-9][a-z0-9_-]*$/.test(providerId)) {
		throw new Error("OIDC_PROVIDER_ID must be a lowercase slug");
	}

	return {
		secret,
		provider: {
			providerId,
			clientId,
			clientSecret: clientSecret || undefined,
			discoveryUrl,
			scopes: ["openid", "profile", "email"],
			tokenEndpointAuth: { method } as const,
			pkce: true,
			requireIdTokenVerification: true,
		},
	};
}
