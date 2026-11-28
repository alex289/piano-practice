import { test } from "node:test";
import assert from "node:assert/strict";
import { readOidcConfig } from "../src/server/oidc-config.ts";

const fakeSecret = "s".repeat(32);
const discovery = "https://login.example.test/.well-known/openid-configuration";
const env = {
	OIDC_DISCOVERY_URL: discovery,
	OIDC_CLIENT_ID: "piano-practice",
	OIDC_CLIENT_SECRET: "example",
	BETTER_AUTH_SECRET: fakeSecret,
};

test("OIDC is optional and defaults to the generic callback", () => {
	assert.equal(readOidcConfig({}), null);
	assert.equal(
		readOidcConfig({ OIDC_PROVIDER_ID: "oidc", OIDC_TOKEN_AUTH_METHOD: "client_secret_post" }),
		null,
	);
	const config = readOidcConfig(env);
	assert.equal(config.provider.providerId, "oidc");
	assert.equal(config.provider.discoveryUrl, discovery);
	assert.equal(config.provider.requireIdTokenVerification, true);
	assert.equal(config.provider.tokenEndpointAuth.method, "client_secret_post");
});

test("OIDC token authentication obeys the provider client settings", () => {
	const basic = readOidcConfig({ ...env, OIDC_TOKEN_AUTH_METHOD: "client_secret_basic" });
	assert.equal(basic.provider.tokenEndpointAuth.method, "client_secret_basic");
	const publicClient = readOidcConfig({
		...env,
		OIDC_CLIENT_SECRET: "",
		OIDC_TOKEN_AUTH_METHOD: "none",
	});
	assert.equal(publicClient.provider.clientSecret, undefined);
	assert.equal(publicClient.provider.pkce, true);
	assert.throws(() => readOidcConfig({ ...env, OIDC_TOKEN_AUTH_METHOD: "none" }));
	assert.throws(() => readOidcConfig({ ...env, OIDC_CLIENT_SECRET: "" }));
});

test("OIDC provider ID can be customized and incomplete config is rejected", () => {
	const custom = readOidcConfig({ ...env, OIDC_PROVIDER_ID: "authentik" });
	assert.equal(custom.provider.providerId, "authentik");
	assert.throws(() => readOidcConfig({ ...env, OIDC_PROVIDER_ID: "Invalid/Id" }));
	assert.throws(() => readOidcConfig({ OIDC_CLIENT_ID: "piano-practice" }));
});
