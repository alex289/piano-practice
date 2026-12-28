import {
	index,
	integer,
	primaryKey,
	sqliteTable,
	text,
	uniqueIndex,
} from "drizzle-orm/sqlite-core";
import type { Settings } from "../practice/exercises.ts";

const date = (column: string) => integer(column, { mode: "timestamp_ms" });
const createdAt = () =>
	date("created_at")
		.notNull()
		.$defaultFn(() => new Date());
const updatedAt = () =>
	date("updated_at")
		.notNull()
		.$defaultFn(() => new Date())
		.$onUpdate(() => new Date());

export const user = sqliteTable(
	"user",
	{
		id: text("id").primaryKey(),
		name: text("name").notNull(),
		email: text("email").notNull(),
		emailVerified: integer("email_verified", { mode: "boolean" }).notNull().default(false),
		image: text("image"),
		createdAt: createdAt(),
		updatedAt: updatedAt(),
	},
	// Not `.unique()`: since Drizzle v1 that is a table constraint, which would rebuild the table.
	(table) => [uniqueIndex("user_email_unique").on(table.email)],
);

export const session = sqliteTable(
	"session",
	{
		id: text("id").primaryKey(),
		expiresAt: date("expires_at").notNull(),
		token: text("token").notNull(),
		createdAt: createdAt(),
		updatedAt: updatedAt(),
		ipAddress: text("ip_address"),
		userAgent: text("user_agent"),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
	},
	(table) => [
		uniqueIndex("session_token_unique").on(table.token),
		index("session_user").on(table.userId),
	],
);

export const account = sqliteTable(
	"account",
	{
		id: text("id").primaryKey(),
		accountId: text("account_id").notNull(),
		providerId: text("provider_id").notNull(),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		accessToken: text("access_token"),
		refreshToken: text("refresh_token"),
		idToken: text("id_token"),
		accessTokenExpiresAt: date("access_token_expires_at"),
		refreshTokenExpiresAt: date("refresh_token_expires_at"),
		scope: text("scope"),
		password: text("password"),
		createdAt: createdAt(),
		updatedAt: updatedAt(),
	},
	(table) => [
		index("account_user").on(table.userId),
		uniqueIndex("account_provider_subject").on(table.providerId, table.accountId),
	],
);

export const verification = sqliteTable(
	"verification",
	{
		id: text("id").primaryKey(),
		identifier: text("identifier").notNull(),
		value: text("value").notNull(),
		expiresAt: date("expires_at").notNull(),
		createdAt: createdAt(),
		updatedAt: updatedAt(),
	},
	(table) => [index("verification_identifier").on(table.identifier)],
);

export const attempt = sqliteTable(
	"attempt",
	{
		id: text("id").notNull(),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		settings: text("settings", { mode: "json" }).$type<Settings>().notNull(),
		correct: integer("correct").notNull(),
		mistakes: integer("mistakes").notNull(),
		elapsedMs: integer("elapsed_ms").notNull(),
		createdAt: createdAt(),
	},
	(table) => [
		primaryKey({ columns: [table.userId, table.id] }),
		index("attempt_user_created").on(table.userId, table.createdAt),
	],
);
