import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { Plugin } from "vite";

export const cachePrefix = "piano-practice-";

/** Public files needed to boot and display the installed app offline. */
export const staticPrecachePaths = [
	"/",
	"/manifest.webmanifest",
	"/icon-192.png",
	"/apple-touch-icon.png",
] as const;

const precacheableAssetPattern = /^assets\/.+\.(?:js|css|woff2)$/;

/** Returns whether a client build output belongs in the offline precache. */
export function precacheableAsset(fileName: string): boolean {
	return precacheableAssetPattern.test(fileName);
}

/** Combines the app shell, manifest, icons, and built client assets into a deterministic precache list. */
export function collectPrecacheUrls(assetFileNames: Iterable<string>): string[] {
	const urls = new Set<string>(staticPrecachePaths);
	for (const fileName of assetFileNames) {
		const normalized = fileName.replace(/^\/+/, "");
		if (precacheableAsset(normalized)) {
			urls.add(`/${normalized}`);
		}
	}
	return ["/", ...[...urls].filter((path) => path !== "/").sort()];
}

/** Deterministic content hash so the service worker cache rolls over only when the build changes. */
export function computeCacheVersion(
	entries: Iterable<readonly [string, string | Uint8Array]>,
): string {
	const hash = createHash("sha256");
	const sorted = [...entries].sort(([a], [b]) => a.localeCompare(b));
	for (const [key, content] of sorted) {
		hash.update(key);
		hash.update("\0");
		hash.update(content);
		hash.update("\0");
	}
	return hash.digest("hex").slice(0, 12);
}

/** Renders the production service worker script with its versioned precache manifest baked in. */
export function renderServiceWorker({
	version,
	precacheUrls,
}: {
	version: string;
	precacheUrls: readonly string[];
}): string {
	return `const CACHE_PREFIX = ${JSON.stringify(cachePrefix)};
const CACHE_NAME = ${JSON.stringify(`${cachePrefix}${version}`)};
const PRECACHE_URLS = ${JSON.stringify([...precacheUrls], null, "\t")};
const PRECACHE_SET = new Set(PRECACHE_URLS);

function isCacheable(response) {
	return response.ok && !response.redirected && response.type === "basic";
}

self.addEventListener("install", (event) => {
	event.waitUntil(
		(async () => {
			const cache = await caches.open(CACHE_NAME);
			await Promise.all(
				PRECACHE_URLS.map(async (path) => {
					const response = await fetch(new Request(path, { cache: "reload" }));
					if (!isCacheable(response)) {
						throw new Error(\`Failed to precache \${path}: \${response.status}\`);
					}
					await cache.put(path, response);
				}),
			);
			await self.skipWaiting();
		})(),
	);
});

self.addEventListener("activate", (event) => {
	event.waitUntil(
		(async () => {
			const keys = await caches.keys();
			await Promise.all(
				keys
					.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
					.map((key) => caches.delete(key)),
			);
			await self.clients.claim();
		})(),
	);
});

self.addEventListener("fetch", (event) => {
	const { request } = event;
	if (request.method !== "GET" || request.headers.has("range")) {
		return;
	}
	const url = new URL(request.url);
	if (url.origin !== self.location.origin) {
		return;
	}
	if (url.pathname.startsWith("/api/") || url.pathname === "/sw.js") {
		return;
	}

	if (request.mode === "navigate") {
		event.respondWith(
			(async () => {
				try {
					const response = await fetch(request);
					if (isCacheable(response) && url.pathname === "/" && !url.search) {
						const copy = response.clone();
						event.waitUntil(
							caches
								.open(CACHE_NAME)
								.then((cache) => cache.put("/", copy))
								.catch(() => undefined),
						);
					}
					return response;
				} catch {
					if (url.pathname === "/") {
						const cached = await caches.match("/", { cacheName: CACHE_NAME });
						if (cached) {
							return cached;
						}
					}
					return Response.error();
				}
			})(),
		);
		return;
	}

	if (url.pathname === "/manifest.webmanifest" && !url.search) {
		event.respondWith(
			(async () => {
				try {
					const response = await fetch(request);
					if (isCacheable(response)) {
						const copy = response.clone();
						event.waitUntil(
							caches
								.open(CACHE_NAME)
								.then((cache) => cache.put(url.pathname, copy))
								.catch(() => undefined),
						);
					}
					return response;
				} catch {
					const cached = await caches.match(url.pathname, { cacheName: CACHE_NAME });
					return cached ?? Response.error();
				}
			})(),
		);
		return;
	}

	if (!url.search && (url.pathname.startsWith("/assets/") || PRECACHE_SET.has(url.pathname))) {
		event.respondWith(
			(async () => {
				const cached = await caches.match(url.pathname, { cacheName: CACHE_NAME });
				if (cached) {
					return cached;
				}
				const response = await fetch(request);
				if (isCacheable(response)) {
					const copy = response.clone();
					event.waitUntil(
						caches
							.open(CACHE_NAME)
							.then((cache) => cache.put(url.pathname, copy))
							.catch(() => undefined),
					);
				}
				return response;
			})(),
		);
	}
});
`;
}

/** Cleanup service worker served in `vite dev` so an old production worker cannot hijack HMR. */
export function renderDevServiceWorker(): string {
	return `const CACHE_PREFIX = ${JSON.stringify(cachePrefix)};

self.addEventListener("install", () => {
	void self.skipWaiting();
});

self.addEventListener("activate", (event) => {
	event.waitUntil(
		(async () => {
			const keys = await caches.keys();
			await Promise.all(
				keys.filter((key) => key.startsWith(CACHE_PREFIX)).map((key) => caches.delete(key)),
			);
			await self.registration.unregister();
		})(),
	);
});
`;
}

/** Vite plugin that emits a versioned `/sw.js` for production builds and clears it during dev. */
export function pwaServiceWorkerPlugin(): Plugin {
	let publicDir = resolve("public");
	return {
		name: "piano-practice-sw",
		configResolved(config) {
			publicDir = config.publicDir;
		},
		configureServer(server) {
			server.middlewares.use((req, res, next) => {
				if (req.method !== "GET" || req.url?.split("?")[0] !== "/sw.js") {
					next();
					return;
				}
				res.statusCode = 200;
				res.setHeader("Content-Type", "text/javascript; charset=utf-8");
				res.setHeader("Cache-Control", "no-cache");
				res.end(renderDevServiceWorker());
			});
		},
		async generateBundle(_options, bundle) {
			if (this.environment.name !== "client") {
				return;
			}
			const hashEntries: [string, string | Uint8Array][] = [];
			const fileNames: string[] = [];
			for (const [fileName, output] of Object.entries(bundle)) {
				if (!precacheableAsset(fileName)) {
					continue;
				}
				fileNames.push(fileName);
				hashEntries.push([`/${fileName}`, output.type === "chunk" ? output.code : output.source]);
			}
			for (const path of staticPrecachePaths) {
				if (path === "/") {
					continue;
				}
				const content = await readFile(resolve(publicDir, path.slice(1)));
				hashEntries.push([path, content]);
			}
			const precacheUrls = collectPrecacheUrls(fileNames);
			hashEntries.push(["sw-template", renderServiceWorker({ version: "template", precacheUrls })]);
			const version = computeCacheVersion(hashEntries);
			this.emitFile({
				type: "asset",
				fileName: "sw.js",
				source: renderServiceWorker({ version, precacheUrls }),
			});
		},
	};
}
