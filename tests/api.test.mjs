import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defaults } from "../src/practice/exercises.ts";
import { openDatabase } from "../src/server/db.ts";
import { createPracticeApi } from "../src/server/practice-api.ts";
import { attempt, user } from "../src/server/schema.ts";

const origin = "https://piano.example.test";
const base = `${origin}/api/practice`;
let dir;
let state;
let api;

const users = {
	alice: { id: "alice", name: "Alice" },
	bob: { id: "bob", name: "Bob" },
};

/** A fake Better Auth session read from a test header, which always refreshes a cookie. */
function getSession(request) {
	const headers = new Headers({ "Set-Cookie": "session=refreshed; Path=/; HttpOnly" });
	const session = users[request.headers.get("x-test-user")];
	return Promise.resolve({ session: session ? { user: session } : null, headers });
}

before(() => {
	dir = mkdtempSync(join(tmpdir(), "piano-api-"));
	state = openDatabase(join(dir, "practice.sqlite"));
	for (const { id, name } of Object.values(users)) {
		state.db
			.insert(user)
			.values({ id, name, email: `${id}@example.test` })
			.run();
	}
	api = createPracticeApi({
		db: state.db,
		getSession,
		appOrigin: origin,
		authProviderId: () => "oidc",
	});
});

after(() => {
	state.sqlite.close();
	rmSync(dir, { recursive: true, force: true });
});

function reset() {
	state.db.delete(attempt).run();
}

function request(path, { as, method = "GET", body, headers = {}, crossOrigin = false } = {}) {
	const init = { method, headers: { ...headers } };
	if (as) {
		init.headers["x-test-user"] = as;
	}
	if (method !== "GET" && !crossOrigin) {
		init.headers.origin ??= origin;
	}
	if (body !== undefined) {
		init.body = typeof body === "string" ? body : JSON.stringify(body);
		init.headers["content-type"] = "application/json";
	}
	return new Request(new URL(path, origin), init);
}

let counter = 0;
function newId() {
	counter += 1;
	return `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`;
}

function attemptBody(overrides = {}, settings = {}) {
	return {
		id: newId(),
		settings: { ...defaults, ...settings },
		correct: 9,
		mistakes: 1,
		elapsedMs: 12_000,
		...overrides,
	};
}

/** Inserts an attempt directly with a fixed timestamp. */
function seed(userId, createdAt, settings = {}, overrides = {}) {
	const row = { ...attemptBody(overrides, settings), userId, createdAt: new Date(createdAt) };
	state.db.insert(attempt).values(row).run();
	return row;
}

test("guests get an empty history with the provider ID", async () => {
	reset();
	seed("alice", 1000);
	const response = await api.list(request("/api/practice"));
	assert.equal(response.status, 200);
	assert.equal(response.headers.get("cache-control"), "private, no-store");
	assert.deepEqual(await response.json(), {
		authProviderId: "oidc",
		user: null,
		attempts: [],
		nextCursor: null,
	});
});

test("saving is idempotent and history is isolated per account", async () => {
	reset();
	const body = attemptBody();
	for (let retry = 0; retry < 2; retry += 1) {
		const response = await api.save(request(base, { as: "alice", method: "POST", body }));
		assert.equal(response.status, 204);
		assert.equal(response.headers.get("set-cookie"), "session=refreshed; Path=/; HttpOnly");
	}
	// Another account may reuse the same client-generated ID without clashing.
	assert.equal(
		(await api.save(request(base, { as: "bob", method: "POST", body: { ...body, correct: 3 } })))
			.status,
		204,
	);

	const alice = await (await api.list(request(base, { as: "alice" }))).json();
	assert.deepEqual(alice.user, { id: "alice", name: "Alice" });
	assert.equal(alice.attempts.length, 1);
	assert.equal(alice.attempts[0].id, body.id);
	assert.equal(alice.attempts[0].correct, 9);
	assert.ok(!Number.isNaN(Date.parse(alice.attempts[0].createdAt)));
	assert.equal(alice.attempts[0].createdAt, new Date(alice.attempts[0].createdAt).toISOString());

	const bob = await (await api.list(request(base, { as: "bob" }))).json();
	assert.equal(bob.attempts.length, 1);
	assert.equal(bob.attempts[0].correct, 3);
});

test("saving rejects cross-origin, signed-out, invalid, and oversized requests", async () => {
	reset();
	const body = attemptBody();
	const status = async (options) =>
		(await api.save(request(base, { method: "POST", ...options }))).status;
	assert.equal(await status({ as: "alice", body, crossOrigin: true }), 403);
	assert.equal(
		await status({ as: "alice", body, headers: { origin: "https://evil.example" } }),
		403,
	);
	assert.equal(await status({ body }), 401);
	// A retry recorded for another account is refused, not saved to the signed-in one.
	assert.equal(await status({ as: "alice", body, headers: { "x-practice-user": "bob" } }), 409);
	assert.equal(await status({ as: "alice", body: { ...body, id: "not-a-uuid" } }), 400);
	assert.equal(await status({ as: "alice", body: "{" }), 400);
	assert.equal(await status({ as: "alice", body: { ...body, padding: "x".repeat(5000) } }), 400);
	assert.equal(state.db.select().from(attempt).all().length, 0);
});

test("history fills defaults for older settings and skips rows that no longer validate", async () => {
	reset();
	const { register: _register, timed: _timed, ...older } = defaults;
	state.sqlite
		.prepare(
			"insert into attempt (id, user_id, settings, correct, mistakes, elapsed_ms, created_at) values (?, ?, ?, 1, 0, 1000, ?)",
		)
		.run(newId(), "alice", JSON.stringify({ ...older, scale: "Retired scale" }), 3000);
	state.sqlite
		.prepare(
			"insert into attempt (id, user_id, settings, correct, mistakes, elapsed_ms, created_at) values (?, ?, ?, 1, 0, 1000, ?)",
		)
		.run(newId(), "alice", JSON.stringify(older), 2000);
	const history = await (await api.list(request(base, { as: "alice" }))).json();
	assert.equal(history.attempts.length, 1);
	assert.equal(history.attempts[0].settings.register, 3);
	assert.equal(history.attempts[0].settings.timed, false);
});

test("history filters by mode on the server", async () => {
	reset();
	seed("alice", 1000, { mode: "scale" });
	seed("alice", 2000, { mode: "lick" });
	seed("alice", 3000, { mode: "chord" });
	seed("bob", 4000, { mode: "lick" });
	const licks = await (await api.list(request(`${base}?mode=lick`, { as: "alice" }))).json();
	assert.deepEqual(
		licks.attempts.map((item) => item.settings.mode),
		["lick"],
	);
	assert.equal((await api.list(request(`${base}?mode=piano`, { as: "alice" }))).status, 400);
});

test("history pages newest first with an opaque cursor", async () => {
	reset();
	const rows = [];
	for (let index = 0; index < 7; index += 1) {
		// Pairs share a timestamp so the ID breaks ties.
		rows.push(seed("alice", 1000 + Math.floor(index / 2) * 1000));
	}
	// An invalid row inside a page is skipped without shortening the page.
	state.sqlite
		.prepare(
			"insert into attempt (id, user_id, settings, correct, mistakes, elapsed_ms, created_at) values (?, ?, '{}', 1, 0, 1000, ?)",
		)
		.run("ffffffff-ffff-4fff-bfff-ffffffffffff", "alice", 3500);
	const expected = rows
		.toSorted((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : -1))
		.map((row) => row.id);

	const seen = [];
	let cursor = null;
	let pages = 0;
	do {
		const query = new URLSearchParams({ limit: "3" });
		if (cursor) {
			query.set("cursor", cursor);
		}
		const history = await (await api.list(request(`${base}?${query}`, { as: "alice" }))).json();
		pages += 1;
		assert.ok(history.attempts.length === 3 || history.nextCursor === null);
		seen.push(...history.attempts.map((item) => item.id));
		cursor = history.nextCursor;
	} while (cursor);
	assert.deepEqual(seen, expected);
	assert.equal(pages, 3);

	const exact = await (await api.list(request(`${base}?limit=7`, { as: "alice" }))).json();
	assert.equal(exact.attempts.length, 7);
	assert.equal(exact.nextCursor, null);

	const defaultLimit = await (await api.list(request(base, { as: "alice" }))).json();
	assert.equal(defaultLimit.attempts.length, 7);

	for (const bad of [
		"limit=0",
		"limit=51",
		"limit=2.5",
		"limit=x",
		"cursor=%25%25",
		"cursor=WzFd",
	]) {
		assert.equal((await api.list(request(`${base}?${bad}`, { as: "alice" }))).status, 400, bad);
	}
});

test("deleting removes only the signed-in user's attempts", async () => {
	reset();
	const first = seed("alice", 1000);
	const second = seed("alice", 2000);
	seed("bob", 3000, {}, { id: first.id });
	const remove = (query, options = {}) =>
		api.remove(request(`${base}?${query}`, { method: "DELETE", as: "alice", ...options }));

	assert.equal((await remove(`id=${first.id}`, { crossOrigin: true })).status, 403);
	assert.equal((await remove(`id=${first.id}`, { as: undefined })).status, 401);
	for (const bad of ["", "id=nope", "all=true", `id=${first.id}&all=1`]) {
		assert.equal((await remove(bad)).status, 400, bad);
	}

	const response = await remove(`id=${first.id}`);
	assert.equal(response.status, 204);
	assert.equal(response.headers.get("set-cookie"), "session=refreshed; Path=/; HttpOnly");
	const left = state.db.select().from(attempt).all();
	assert.deepEqual(left.map((row) => `${row.userId}:${row.id}`).toSorted(), [
		`alice:${second.id}`,
		`bob:${first.id}`,
	]);

	// A tab still showing Bob's history can't delete Alice's after she signs in elsewhere.
	assert.equal((await remove("all=1", { headers: { "x-practice-user": "bob" } })).status, 409);
	assert.equal(state.db.select().from(attempt).all().length, 2);

	assert.equal((await remove("all=1")).status, 204);
	assert.deepEqual(
		state.db
			.select()
			.from(attempt)
			.all()
			.map((row) => row.userId),
		["bob"],
	);
});

test("export downloads all of the user's attempts as JSON or CSV", async () => {
	reset();
	seed(
		"alice",
		1000,
		{ mode: "scale", root: 2, scale: "Dorian", bpm: 90 },
		{ correct: 8, mistakes: 2 },
	);
	seed("alice", 2000, { mode: "rhythm", pattern: "Syncopation" });
	seed("bob", 3000);
	const download = (query, as = "alice") =>
		api.exportHistory(request(`/api/practice/export${query}`, { as }));

	assert.equal((await download("", null)).status, 401);
	assert.equal((await download("?format=xml")).status, 400);

	const json = await download("?format=json");
	assert.equal(json.status, 200);
	assert.equal(
		json.headers.get("content-disposition"),
		'attachment; filename="piano-practice-history.json"',
	);
	assert.equal(json.headers.get("cache-control"), "private, no-store");
	const exported = await json.json();
	assert.ok(exported.exportedAt);
	assert.deepEqual(
		exported.attempts.map((item) => item.settings.mode),
		["rhythm", "scale"],
	);

	const csv = await download("?format=csv");
	assert.equal(csv.headers.get("content-type"), "text/csv; charset=utf-8");
	assert.equal(
		csv.headers.get("content-disposition"),
		'attachment; filename="piano-practice-history.csv"',
	);
	const lines = (await csv.text()).replace(/^﻿/, "").trimEnd().split("\r\n");
	assert.equal(
		lines[0],
		"createdAt,id,mode,title,root,bpm,correct,mistakes,accuracy,elapsedMs,settings",
	);
	assert.equal(lines.length, 3);
	const scale = lines[2];
	assert.ok(scale.startsWith("1970-01-01T00:00:01.000Z,"));
	assert.match(scale, /,scale,D Dorian,2,90,8,2,80,12000,"\{""mode"":""scale""/);
});

test("progress summarizes each key for the exercise family", async () => {
	reset();
	const family = { mode: "scale", scale: "Major", direction: "Up", octaves: 2 };
	seed("alice", 1000, { ...family, root: 0, bpm: 80 }, { correct: 10, mistakes: 0 });
	seed("alice", 2000, { ...family, root: 0, bpm: 120 }, { correct: 5, mistakes: 5 });
	seed("alice", 3000, { ...family, root: 7, bpm: 100 }, { correct: 9, mistakes: 1 });
	// Different family, different mode, and another user.
	seed("alice", 4000, { ...family, octaves: 1, root: 0, bpm: 200 }, { correct: 10, mistakes: 0 });
	seed("alice", 5000, { ...family, mode: "lick", root: 0 });
	seed("bob", 6000, { ...family, root: 0, bpm: 240 }, { correct: 10, mistakes: 0 });

	const settings = encodeURIComponent(JSON.stringify({ ...defaults, ...family, root: 5 }));
	const progress = (query, as = "alice") =>
		api.progress(request(`/api/practice/progress?${query}`, { as }));
	const response = await progress(`settings=${settings}`);
	assert.equal(response.status, 200);
	assert.equal(response.headers.get("cache-control"), "private, no-store");
	const { keys } = await response.json();
	assert.equal(keys.length, 12);
	assert.deepEqual(keys[0], { root: 0, attempts: 2, bestAccuracy: 100, bestBpm: 80 });
	assert.deepEqual(keys[7], { root: 7, attempts: 1, bestAccuracy: 90, bestBpm: 100 });
	assert.deepEqual(keys[5], { root: 5, attempts: 0, bestAccuracy: null, bestBpm: null });

	assert.equal((await progress(`settings=${settings}`, null)).status, 401);
	// A keyboard range is optional, but both ends must be valid when given.
	assert.equal((await progress(`settings=${settings}&low=36&high=84`)).status, 200);
	assert.equal((await progress(`settings=${settings}&low=36`)).status, 400);
	assert.equal((await progress(`settings=${settings}&low=&high=84`)).status, 400);
	assert.equal((await progress(`settings=${settings}&low=84&high=36`)).status, 400);
	assert.equal((await progress("")).status, 400);
	assert.equal((await progress("settings=%7B")).status, 400);
	assert.equal(
		(await progress(`settings=${encodeURIComponent(JSON.stringify({ ...defaults, root: 12 }))}`))
			.status,
		400,
	);
});
