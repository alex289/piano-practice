import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { nitro } from "nitro/vite";
import { fileURLToPath } from "node:url";
import { pwaServiceWorkerPlugin } from "./src/pwa/service-worker.ts";

// TanStack Start hydrates with inline scripts, so scripts and styles allow inline code.
// The policy still blocks third-party resources, plugins, and framing.
const contentSecurityPolicy = [
	"default-src 'self'",
	"script-src 'self' 'unsafe-inline'",
	"style-src 'self' 'unsafe-inline'",
	"img-src 'self' data:",
	"font-src 'self' data:",
	"connect-src 'self'",
	"object-src 'none'",
	"base-uri 'self'",
	"frame-ancestors 'none'",
].join("; ");

export default defineConfig({
	resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
	plugins: [
		tailwind(),
		tanstackStart(),
		pwaServiceWorkerPlugin(),
		nitro({
			routeRules: {
				"/**": {
					headers: {
						"Content-Security-Policy": contentSecurityPolicy,
						"Cross-Origin-Opener-Policy": "same-origin",
						"Permissions-Policy": "camera=(), geolocation=(), microphone=(), midi=(self)",
						"Referrer-Policy": "strict-origin-when-cross-origin",
						"X-Content-Type-Options": "nosniff",
						"X-Frame-Options": "DENY",
					},
				},
				"/sw.js": {
					headers: {
						"Cache-Control": "no-cache",
					},
				},
				"/manifest.webmanifest": {
					headers: {
						"Cache-Control": "no-cache",
						"Content-Type": "application/manifest+json; charset=utf-8",
					},
				},
			},
		}),
		react(),
	],
});
