import { createFileRoute } from "@tanstack/react-router";
import { practiceApi } from "../../server/practice-routes.ts";

export const Route = createFileRoute("/api/practice")({
	server: {
		handlers: {
			GET: ({ request }) => practiceApi().list(request),
			POST: ({ request }) => practiceApi().save(request),
			DELETE: ({ request }) => practiceApi().remove(request),
		},
	},
});
