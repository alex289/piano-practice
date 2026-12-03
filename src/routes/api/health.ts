import { createFileRoute } from "@tanstack/react-router";
import { database } from "../../server/db.ts";
import { createHealthCheck } from "../../server/health.ts";

const check = createHealthCheck({
	env: process.env,
	ping: () => database().sqlite.prepare("select 1").get(),
});

export const Route = createFileRoute("/api/health")({
	server: { handlers: { GET: () => check() } },
});
