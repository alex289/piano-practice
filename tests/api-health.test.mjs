import { test } from "node:test";
import assert from "node:assert/strict";
import { createHealthCheck } from "../src/server/health.ts";

const valid = {
	OIDC_DISCOVERY_URL: "https://login.example.test/.well-known/openid-configuration",
	OIDC_CLIENT_ID: "piano-practice",
	OIDC_CLIENT_SECRET: "example",
	BETTER_AUTH_SECRET: "s".repeat(32),
};
const ping = () => undefined;

test("health is ok in guest mode and with valid OIDC settings", async () => {
	for (const env of [{}, valid]) {
		const response = createHealthCheck({ env, ping })();
		assert.equal(response.status, 200);
		assert.equal(response.headers.get("cache-control"), "no-store");
		assert.deepEqual(await response.json(), { ok: true });
	}
});

test("health reports invalid OIDC settings once", async () => {
	const logged = [];
	const check = createHealthCheck({
		env: { ...valid, BETTER_AUTH_SECRET: "short" },
		ping,
		log: (message) => logged.push(message),
	});
	const response = check();
	check();
	assert.equal(response.status, 503);
	assert.equal(response.headers.get("cache-control"), "no-store");
	const body = await response.json();
	assert.equal(body.ok, false);
	assert.match(body.error, /^Invalid OIDC configuration: .*BETTER_AUTH_SECRET/);
	assert.equal(logged.length, 1);
});

test("health fails when the database is unavailable", async () => {
	const response = createHealthCheck({
		env: {},
		ping: () => {
			throw new Error("disk I/O error");
		},
		log: () => undefined,
	})();
	assert.equal(response.status, 503);
	assert.deepEqual(await response.json(), {
		ok: false,
		error: "Database unavailable: disk I/O error",
	});
});
