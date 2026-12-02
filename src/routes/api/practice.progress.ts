import { createFileRoute } from "@tanstack/react-router";
import { practiceApi } from "../../server/practice-routes.ts";

export const Route = createFileRoute("/api/practice/progress")({
	server: { handlers: { GET: ({ request }) => practiceApi().progress(request) } },
});
