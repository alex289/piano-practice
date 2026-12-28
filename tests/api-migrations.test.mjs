import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defaults } from "../src/practice/exercises.ts";
import { openDatabase } from "../src/server/db.ts";
import { attempt, user } from "../src/server/schema.ts";

test("migrations create a fresh database and keep data across reopening", (t) => {
	const dir = mkdtempSync(join(tmpdir(), "piano-migrate-"));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	const path = join(dir, "nested", "practice.sqlite");

	const first = openDatabase(path);
	assert.equal(first.sqlite.pragma("journal_mode", { simple: true }), "wal");
	first.db.insert(user).values({ id: "u1", name: "Pianist", email: "u1@example.test" }).run();
	first.db
		.insert(attempt)
		.values({
			id: "00000000-0000-4000-8000-000000000001",
			userId: "u1",
			settings: defaults,
			correct: 4,
			mistakes: 1,
			elapsedMs: 5000,
		})
		.run();
	const applied = first.sqlite.prepare("select count(*) as n from __drizzle_migrations").get().n;
	first.sqlite.close();

	// Reopening runs the migrator again, as an upgraded release would.
	const second = openDatabase(path);
	t.after(() => second.sqlite.close());
	assert.equal(
		second.sqlite.prepare("select count(*) as n from __drizzle_migrations").get().n,
		applied,
	);
	const rows = second.db.select().from(attempt).all();
	assert.equal(rows.length, 1);
	assert.deepEqual(rows[0].settings, defaults);
	assert.equal(rows[0].correct, 4);
	assert.ok(rows[0].createdAt instanceof Date);
	assert.equal(second.sqlite.pragma("foreign_keys", { simple: true }), 1);
});

test("a database migrated by Drizzle 0.x keeps its data and doesn't rerun migrations", (t) => {
	const dir = mkdtempSync(join(tmpdir(), "piano-upgrade-"));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	const path = join(dir, "practice.sqlite");

	const old = openDatabase(path);
	old.db.insert(user).values({ id: "u1", name: "Pianist", email: "u1@example.test" }).run();
	// Restore the history table as Drizzle 0.x wrote it: no names, and null IDs.
	old.sqlite.exec(`
		DROP TABLE __drizzle_migrations;
		CREATE TABLE __drizzle_migrations (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at numeric);
		INSERT INTO __drizzle_migrations (hash, created_at)
		VALUES ('8369fcffcaa8aeccd985961672f1edbab52f207ca75c98631855c8dc7e7b521f', 1795817736847);
	`);
	old.sqlite.close();

	const upgraded = openDatabase(path);
	t.after(() => upgraded.sqlite.close());
	assert.equal(upgraded.db.select().from(user).all().length, 1);
	// A null applied_at marks a migration that was recorded before the upgrade, not run again.
	assert.deepEqual(
		upgraded.sqlite
			.prepare("select name, applied_at from __drizzle_migrations where created_at = 1795817736847")
			.all(),
		[{ name: "20261127221536_short_hex", applied_at: null }],
	);
});
