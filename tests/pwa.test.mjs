import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Script } from "node:vm";
import {
	cachePrefix,
	collectPrecacheUrls,
	computeCacheVersion,
	precacheableAsset,
	renderDevServiceWorker,
	renderServiceWorker,
} from "../src/pwa/service-worker.ts";
import { themeColors } from "../src/pwa/theme.ts";
import { isIosDevice, isStandaloneDisplay } from "../src/pwa/use-pwa.ts";

function pngInfo(filePath) {
	const buf = readFileSync(filePath);
	assert.deepEqual([...buf.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
	return {
		width: buf.readUInt32BE(16),
		height: buf.readUInt32BE(20),
		colorType: buf[25],
	};
}

test("precacheableAsset only matches built client scripts, styles, and fonts", () => {
	assert.equal(precacheableAsset("assets/index-abc123.js"), true);
	assert.equal(precacheableAsset("assets/styles-abc123.css"), true);
	assert.equal(precacheableAsset("assets/geist-latin-abc123.woff2"), true);
	assert.equal(precacheableAsset("assets/index-abc123.js.map"), false);
	assert.equal(precacheableAsset("sw.js"), false);
	assert.equal(precacheableAsset("logo.png"), false);
});

test("collectPrecacheUrls keeps root first, deduplicates, and sorts deterministically", () => {
	const urls = collectPrecacheUrls([
		"/assets/styles-1.css",
		"assets/index-1.js",
		"assets/index-1.js",
		"assets/index-1.js.map",
		"sw.js",
	]);
	assert.deepEqual(urls, [
		"/",
		"/apple-touch-icon.png",
		"/assets/index-1.js",
		"/assets/styles-1.css",
		"/icon-192.png",
		"/manifest.webmanifest",
	]);
});

test("computeCacheVersion is deterministic across input order and reacts to changes", () => {
	const a = computeCacheVersion([
		["/b.js", "console.log(2)"],
		["/a.js", "console.log(1)"],
	]);
	const b = computeCacheVersion([
		["/a.js", "console.log(1)"],
		["/b.js", "console.log(2)"],
	]);
	const c = computeCacheVersion([
		["/a.js", "console.log(1)"],
		["/b.js", "console.log(3)"],
	]);
	assert.match(a, /^[0-9a-f]{12}$/);
	assert.equal(a, b);
	assert.notEqual(a, c);
});

test("rendered production and dev service workers parse cleanly and exclude API routes", () => {
	const prod = renderServiceWorker({
		version: "abcdef123456",
		precacheUrls: ["/", "/manifest.webmanifest", "/assets/index.js"],
	});
	assert.doesNotThrow(() => new Script(prod));
	assert.match(prod, new RegExp(`${cachePrefix}abcdef123456`));
	assert.match(prod, /url\.pathname\.startsWith\("\/api\/"\)/);
	assert.match(prod, /url\.pathname === "\/sw\.js"/);

	const dev = renderDevServiceWorker();
	assert.doesNotThrow(() => new Script(dev));
	assert.match(dev, /self\.registration\.unregister\(\)/);
});

test("web app manifest and icons are complete and match theme colors", () => {
	const publicDir = resolve("public");
	const manifest = JSON.parse(readFileSync(resolve(publicDir, "manifest.webmanifest"), "utf8"));
	assert.equal(manifest.id, "/");
	assert.equal(manifest.name, "Piano Practice");
	assert.equal(manifest.short_name, "Piano");
	assert.equal(manifest.start_url, "/");
	assert.equal(manifest.scope, "/");
	assert.equal(manifest.display, "standalone");
	assert.equal(manifest.background_color, themeColors.dark);
	assert.equal(manifest.theme_color, themeColors.dark);

	const purposes = new Set();
	for (const icon of manifest.icons) {
		assert.equal(icon.type, "image/png");
		assert.ok(icon.purpose === "any" || icon.purpose === "maskable");
		purposes.add(`${icon.purpose}:${icon.sizes}`);
		const [expectedW, expectedH] = icon.sizes.split("x").map(Number);
		const info = pngInfo(resolve(publicDir, icon.src.replace(/^\//, "")));
		assert.equal(info.width, expectedW);
		assert.equal(info.height, expectedH);
		if (icon.purpose === "maskable") {
			// Maskable icons should be opaque RGB so adaptive masks never expose transparent edges.
			assert.equal(info.colorType, 2);
		}
	}
	assert.ok(purposes.has("any:192x192"));
	assert.ok(purposes.has("any:512x512"));
	assert.ok(purposes.has("maskable:192x192"));
	assert.ok(purposes.has("maskable:512x512"));

	const apple = pngInfo(resolve(publicDir, "apple-touch-icon.png"));
	assert.deepEqual(apple, { width: 180, height: 180, colorType: 2 });

	const styles = readFileSync(resolve("src/styles.css"), "utf8");
	assert.match(styles, new RegExp(`--background:\\s*${themeColors.dark}`));
	assert.match(styles, new RegExp(`--background:\\s*${themeColors.light}`));
});

test("standalone and iOS detection helpers cover mobile browsers", () => {
	assert.equal(isStandaloneDisplay({ matchMedia: () => ({ matches: true }), navigator: {} }), true);
	assert.equal(
		isStandaloneDisplay({
			matchMedia: () => ({ matches: false }),
			navigator: { standalone: true },
		}),
		true,
	);
	assert.equal(
		isStandaloneDisplay({
			matchMedia: () => ({ matches: false }),
			navigator: { standalone: false },
		}),
		false,
	);

	assert.equal(
		isIosDevice({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)" }),
		true,
	);
	assert.equal(
		isIosDevice({
			userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X)",
			platform: "MacIntel",
			maxTouchPoints: 5,
		}),
		true,
	);
	assert.equal(
		isIosDevice({
			userAgent: "Mozilla/5.0 (Linux; Android 15)",
			platform: "Linux armv8l",
			maxTouchPoints: 5,
		}),
		false,
	);
	assert.equal(
		isIosDevice({
			userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X)",
			platform: "MacIntel",
			maxTouchPoints: 0,
		}),
		false,
	);
});
