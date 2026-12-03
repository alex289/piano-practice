import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import * as schema from "./schema.ts";

/** Opens a SQLite file and applies any pending migrations. */
export function openDatabase(path: string, migrationsFolder = "./drizzle") {
	mkdirSync(dirname(path), { recursive: true });
	const sqlite = new Database(path, { timeout: 5000 });
	try {
		sqlite.pragma("journal_mode = WAL");
		sqlite.pragma("foreign_keys = ON");
		const db = drizzle(sqlite, { schema });
		migrate(db, { migrationsFolder });
		return { db, sqlite };
	} catch (error) {
		sqlite.close();
		throw error;
	}
}

export type AppDatabase = ReturnType<typeof openDatabase>["db"];

/**
 * Closing the last connection checkpoints the WAL into the main file, so a stopped
 * container leaves a single self-contained database. `close` is synchronous, which is
 * what an `exit` listener needs.
 *
 * Nitro's Node server (srvx) traps SIGINT and SIGTERM, closes the HTTP server
 * gracefully, and lets the process exit on its own, which fires `exit`. srvx skips
 * those traps when `CI` or `TEST` is set; then the default signal action would kill
 * the process without `exit`, so add minimal traps only in that case.
 */
function closeOnExit(sqlite: Database.Database) {
	const close = () => {
		if (sqlite.open) {
			sqlite.close();
		}
	};
	process.once("exit", close);
	for (const signal of ["SIGINT", "SIGTERM"] as const) {
		if (process.listenerCount(signal) === 0) {
			process.once(signal, () => {
				close();
				process.exit(128 + (signal === "SIGINT" ? 2 : 15));
			});
		}
	}
}

let state: ReturnType<typeof openDatabase> | undefined;
export function database() {
	if (!state) {
		state = openDatabase(process.env.DATABASE_PATH || "./data/practice.sqlite");
		closeOnExit(state.sqlite);
	}
	return state;
}
