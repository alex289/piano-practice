import { expect, test, type Page } from "@playwright/test";

const cMajor = ["a", "s", "d", "f", "g", "h", "j", "k", "j", "h", "g", "f", "d", "s", "a"];

async function open(page: Page) {
	await Promise.all([
		page.waitForResponse((response) => new URL(response.url()).pathname === "/api/practice"),
		page.goto("/"),
	]);
}

async function waitForServiceWorker(page: Page) {
	await page.evaluate(async () => {
		await navigator.serviceWorker.ready;
		if (navigator.serviceWorker.controller) {
			return;
		}
		await new Promise<void>((resolve) => {
			navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true });
		});
	});
}

test("exposes a valid web app manifest, icons, service worker, and synced theme color", async ({
	page,
	request,
}) => {
	await open(page);

	const manifestHref = await page.locator('link[rel="manifest"]').getAttribute("href");
	expect(manifestHref).toBe("/manifest.webmanifest");

	const appleIconHref = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
	expect(appleIconHref).toBe("/apple-touch-icon.png");

	const manifestResponse = await request.get("/manifest.webmanifest");
	expect(manifestResponse.status()).toBe(200);
	expect(manifestResponse.headers()["content-type"]).toContain("application/manifest+json");
	expect(manifestResponse.headers()["cache-control"]).toBe("no-cache");

	const manifest = (await manifestResponse.json()) as {
		name: string;
		display: string;
		start_url: string;
		icons: { src: string; sizes: string; purpose: string }[];
	};
	expect(manifest.name).toBe("Piano Practice");
	expect(manifest.display).toBe("standalone");
	expect(manifest.start_url).toBe("/");

	for (const icon of manifest.icons) {
		const iconResponse = await request.get(icon.src);
		expect(iconResponse.status()).toBe(200);
		expect(iconResponse.headers()["content-type"]).toBe("image/png");
	}
	const appleResponse = await request.get("/apple-touch-icon.png");
	expect(appleResponse.status()).toBe(200);
	expect(appleResponse.headers()["content-type"]).toBe("image/png");

	const swResponse = await request.get("/sw.js");
	expect(swResponse.status()).toBe(200);
	expect(swResponse.headers()["content-type"]).toContain("javascript");
	expect(swResponse.headers()["cache-control"]).toBe("no-cache");

	const themeMeta = page.locator('meta[name="theme-color"]');
	await expect(themeMeta).toHaveAttribute("content", "#141415");

	await page.getByRole("button", { name: "Settings" }).click();
	await page.getByRole("menuitem", { name: "Light theme" }).click();
	await expect(themeMeta).toHaveAttribute("content", "#fafafa");

	await Promise.all([
		page.waitForResponse((response) => new URL(response.url()).pathname === "/api/practice"),
		page.reload(),
	]);
	await expect(themeMeta).toHaveAttribute("content", "#fafafa");
});

test("loads and runs exercises offline after the service worker activates", async ({
	page,
	context,
}) => {
	await open(page);
	await waitForServiceWorker(page);

	await context.setOffline(true);
	try {
		await page.reload();
		await expect(page.getByRole("heading", { name: "C Major" })).toBeVisible();
		// Wait for hydration: `/api/practice` bypasses the service worker and fails offline.
		await expect(
			page.getByRole("button", { name: "Practice history and queue (needs attention)" }),
		).toBeVisible();
		await page.keyboard.press("Space");
		for (const key of cMajor) {
			await page.keyboard.press(key);
		}
		await expect(page.getByText("Exercise complete", { exact: true })).toBeVisible();
		await expect(page.getByText("15 correct · 0 mistakes")).toBeVisible();
	} finally {
		await context.setOffline(false);
	}
});

test("offers one-tap install in the app menu when the browser fires beforeinstallprompt", async ({
	page,
}) => {
	await open(page);
	await page.evaluate(() => {
		let prompted = 0;
		Object.assign(window, { getInstallPromptCount: () => prompted });
		const event = new Event("beforeinstallprompt", { cancelable: true });
		Object.assign(event, {
			prompt: () => {
				prompted++;
				return Promise.resolve();
			},
			userChoice: Promise.resolve({ outcome: "accepted", platform: "web" }),
		});
		window.dispatchEvent(event);
	});

	await page.getByRole("button", { name: "Settings" }).click();
	const installItem = page.getByRole("menuitem", { name: "Install app" });
	await expect(installItem).toBeVisible();
	await installItem.click();

	const count = await page.evaluate(() =>
		(window as unknown as { getInstallPromptCount: () => number }).getInstallPromptCount(),
	);
	expect(count).toBe(1);

	await page.getByRole("button", { name: "Settings" }).click();
	await expect(page.getByRole("menuitem", { name: "Install app" })).toHaveCount(0);
});

test("shows Home Screen install instructions on iOS browsers", async ({ browser }) => {
	const context = await browser.newContext({
		userAgent:
			"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
	});
	const page = await context.newPage();
	try {
		await open(page);
		await page.getByRole("button", { name: "Settings" }).click();
		await page.getByRole("menuitem", { name: "Install app" }).click();
		await expect(page.getByRole("dialog", { name: "Install Piano Practice" })).toBeVisible();
		await expect(page.getByText(/Add to Home Screen/)).toBeVisible();

		// Shortcuts remain inactive while the install dialog is open.
		await page.keyboard.press("2");
		await page.getByRole("button", { name: "Got it" }).click();
		await expect(page.getByRole("tab", { name: "Scales" })).toHaveAttribute(
			"aria-selected",
			"true",
		);
	} finally {
		await context.close();
	}
});
