import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import * as schema from './schema'

function openDatabase() {
  const path = process.env.DATABASE_PATH || './data/practice.sqlite'
  mkdirSync(dirname(path), { recursive: true })
  const sqlite = new Database(path, { timeout: 5000 })
  try {
    sqlite.pragma('journal_mode = WAL')
    sqlite.pragma('foreign_keys = ON')
    const db = drizzle(sqlite, { schema })
    migrate(db, { migrationsFolder: './drizzle' })
    return { db, sqlite }
  } catch (error) {
    sqlite.close()
    throw error
  }
}

let state: ReturnType<typeof openDatabase> | undefined
export const database = () => (state ??= openDatabase())
