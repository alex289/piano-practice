import { expect, test, type Page } from "@playwright/test";

const cMajor = ["a", "s", "d", "f", "g", "h", "j", "k", "j", "h", "g", "f", "d", "s", "a"];

/** Opens the app and waits until it has hydrated, which is when it loads the practice history. */
async function open(page: Page) {
	await Promise.all([
		page.waitForResponse((response) => new URL(response.url()).pathname === "/api/practice"),
		page.goto("/"),
	]);
}

async function play(page: Page, keys: string[]) {
	for (const key of keys) {
		await page.keyboard.press(key);
	}
}

/** A stand-in for Web MIDI with one input that tests can play, unplug, and plug back in. */
async function installFakeMidi(page: Page) {
	await page.addInitScript(() => {
		const input = {
			id: "fake-piano",
			name: "Fake Piano",
			state: "connected",
			onmidimessage: null as ((event: { data: Uint8Array; timeStamp: number }) => void) | null,
		};
		const access = {
			inputs: new Map([[input.id, input]]),
			outputs: new Map(),
			onstatechange: null as (() => void) | null,
		};
		Object.assign(window, {
			fakeMidi: {
				send: (...bytes: number[]) =>
					input.onmidimessage?.({ data: new Uint8Array(bytes), timeStamp: performance.now() }),
				plug: (connected: boolean) => {
					input.state = connected ? "connected" : "disconnected";
					access.onstatechange?.();
				},
			},
		});
		Object.defineProperty(navigator, "requestMIDIAccess", { value: () => Promise.resolve(access) });
		const query = navigator.permissions.query.bind(navigator.permissions);
		navigator.permissions.query = (descriptor) =>
			descriptor.name === ("midi" as PermissionName)
				? Promise.resolve({ state: "granted" } as PermissionStatus)
				: query(descriptor);
	});
}

/** Sends MIDI messages in one go, the way a keyboard sends a block chord. */
const midi = (page: Page, ...messages: number[][]) =>
	page.evaluate((list) => {
		const fake = (window as unknown as { fakeMidi: { send: (...b: number[]) => void } }).fakeMidi;
		for (const message of list) {
			fake.send(...message);
		}
	}, messages);
const plug = (page: Page, connected: boolean) =>
	page.evaluate(
		(value) =>
			(window as unknown as { fakeMidi: { plug: (c: boolean) => void } }).fakeMidi.plug(value),
		connected,
	);

test("a guest plays a scale with the computer keys and finds it in history", async ({ page }) => {
	await open(page);
	await expect(page.getByRole("heading", { name: "C Major" })).toBeVisible();
	await page.keyboard.press("Space");
	await play(page, cMajor);
	await expect(page.getByText("Exercise complete", { exact: true })).toBeVisible();
	await expect(page.getByText("15 correct · 0 mistakes")).toBeVisible();

	await page.getByRole("button", { name: /Practice history and queue/ }).click();
	await expect(page.getByText("Saved in this browser")).toBeVisible();
	await expect(page.getByRole("button", { name: /C Major/ }).first()).toBeVisible();
	await expect(
		page.getByRole("list", { name: "Progress by key" }).or(page.getByLabel("Progress by key")),
	).toBeVisible();
});

test("preferences and the last exercise survive a reload", async ({ page }) => {
	await open(page);
	await page.keyboard.press("2");
	await expect(page.getByRole("tab", { name: "Chords" })).toHaveAttribute("aria-selected", "true");
	await page.keyboard.press("Shift+H");
	await expect(page.getByRole("button", { name: "Hints" })).toHaveAttribute(
		"aria-pressed",
		"false",
	);
	await Promise.all([
		page.waitForResponse((response) => new URL(response.url()).pathname === "/api/practice"),
		page.reload(),
	]);
	await expect(page.getByRole("tab", { name: "Chords" })).toHaveAttribute("aria-selected", "true");
	await expect(page.getByRole("button", { name: "Hints" })).toHaveAttribute(
		"aria-pressed",
		"false",
	);
});

test("shortcuts don't act behind an open dialog", async ({ page }) => {
	await open(page);
	await page.keyboard.press("?");
	await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
	await page.keyboard.press("3");
	await page.keyboard.press("Escape");
	await expect(page.getByRole("tab", { name: "Scales" })).toHaveAttribute("aria-selected", "true");
});

test("a queue runs in order and can skip ahead", async ({ page }) => {
	await open(page);
	await page.getByRole("button", { name: "Add in all 12 keys" }).click();
	await expect(page.getByText(/Added 12 keys to the queue/)).toBeVisible();
	await page.getByRole("button", { name: /Practice history and queue/ }).click();
	await page.getByRole("tab", { name: /Queue/ }).click();
	await page.getByRole("button", { name: "Start queue" }).click();
	// Keys typed while focus is still inside the closing sheet are ignored, as they should be.
	await expect(page.getByRole("dialog")).toBeHidden();
	await expect(page.getByText("Queue 1/12")).toBeVisible();
	await play(page, cMajor);
	await expect(page.getByText("Exercise complete", { exact: true })).toBeVisible();
	await page.getByRole("button", { name: "Next exercise", exact: true }).click();
	await expect(page.getByText("Queue 2/12")).toBeVisible();
	await page.getByRole("button", { name: "Skip to the next exercise" }).click();
	await expect(page.getByText("Queue 3/12")).toBeVisible();
});

test("MIDI reconnects, merges dual-voice notes, and grades block chords", async ({ page }) => {
	await installFakeMidi(page);
	await open(page);
	// Permission was already granted, so the keyboard connects without a click.
	await expect(page.getByRole("button", { name: "MIDI: Fake Piano" })).toBeVisible();

	await page.keyboard.press("2");
	await page.getByRole("combobox", { name: "Drill" }).click();
	await page.getByRole("option", { name: "One register" }).click();
	await page.getByRole("combobox", { name: "Inversion" }).click();
	await page.getByRole("option", { name: "Root position" }).click();
	await page
		.getByRole("main")
		.getByRole("button", { name: /^Start/ })
		.click();

	// A piano in dual mode sends every key on two channels.
	await midi(
		page,
		...[48, 52, 55].flatMap((note) => [
			[0x90, note, 90],
			[0x91, note, 90],
		]),
	);
	await expect(page.getByText("Exercise complete", { exact: true })).toBeVisible();
	await expect(page.getByText("1 correct · 0 mistakes")).toBeVisible();

	await plug(page, false);
	await expect(page.getByRole("button", { name: "MIDI: Disconnected" })).toBeVisible();
	await plug(page, true);
	await expect(page.getByRole("button", { name: "MIDI: Fake Piano" })).toBeVisible();
});

test("mobile layout fits the keyboard on screen and lets you play scales and chords by touch", async ({
	browser,
}) => {
	const context = await browser.newContext({
		viewport: { width: 390, height: 664 },
		hasTouch: true,
		isMobile: true,
	});
	// Simulate iOS Safari where Web MIDI is absent.
	await context.addInitScript(() => {
		Object.defineProperty(navigator, "requestMIDIAccess", { value: undefined });
	});
	const page = await context.newPage();
	try {
		await open(page);
		await expect(page.getByRole("heading", { name: "C Major" })).toBeVisible();
		await expect(page.getByRole("button", { name: "Exercise setup" })).toBeVisible();
		await expect(page.getByRole("button", { name: /^MIDI:/ })).toBeHidden();

		const fit = await page.evaluate(() => ({
			scrollHeight: document.documentElement.scrollHeight,
			innerHeight: window.innerHeight,
			scrollWidth: document.documentElement.scrollWidth,
			innerWidth: window.innerWidth,
		}));
		expect(fit.scrollHeight).toBeLessThanOrEqual(fit.innerHeight);
		expect(fit.scrollWidth).toBeLessThanOrEqual(fit.innerWidth);

		const c3Box = await page.locator('[data-note="48"]').boundingBox();
		expect(c3Box).not.toBeNull();
		expect(c3Box!.width).toBeGreaterThanOrEqual(40);
		expect(c3Box!.y + c3Box!.height).toBeLessThanOrEqual(664);

		// Configure G Major (Up) from the bottom sheet and start right away.
		await page.getByRole("button", { name: "Exercise setup" }).click();
		const sheet = page.getByRole("dialog");
		await expect(sheet).toBeVisible();
		await sheet.getByRole("button", { name: "G", exact: true }).click();
		await sheet.getByRole("combobox", { name: "Direction" }).click();
		await page.getByRole("option", { name: "Up", exact: true }).click();
		await sheet.getByRole("button", { name: /^Start$/ }).click();
		await expect(sheet).toBeHidden();
		await expect(page.getByRole("heading", { name: "G Major" })).toBeVisible();

		// Auto-framing keeps both G3 and G4 within the visible horizontal viewport.
		await expect
			.poll(async () => {
				const low = await page.locator('[data-note="55"]').boundingBox();
				const high = await page.locator('[data-note="67"]').boundingBox();
				return Boolean(low && high && low.x >= -2 && high.x + high.width <= 392);
			})
			.toBe(true);

		for (const midiNote of [55, 57, 59, 60, 62, 64, 66, 67]) {
			await page.locator(`[data-note="${midiNote}"]`).tap();
		}
		await expect(page.getByText("Exercise complete", { exact: true })).toBeVisible();
		await expect(page.getByText("8 correct · 0 mistakes")).toBeVisible();

		// Switch to Chords, tap a C Major triad, clear once, then check from the keyboard bar.
		await page.getByRole("tab", { name: "Chords" }).click();
		await page.getByRole("button", { name: "Exercise setup" }).click();
		await sheet.getByRole("button", { name: "C", exact: true }).click();
		await sheet.getByRole("combobox", { name: "Drill" }).click();
		await page.getByRole("option", { name: "One register" }).click();
		await sheet.getByRole("combobox", { name: "Inversion" }).click();
		await page.getByRole("option", { name: "Root position" }).click();
		await sheet.getByRole("button", { name: /^Start$/ }).click();
		await expect(sheet).toBeHidden();

		for (const midiNote of [48, 52, 55]) {
			await page.locator(`[data-note="${midiNote}"]`).tap();
		}
		await expect(page.getByRole("button", { name: "Check chord (3)" })).toBeVisible();
		await page.getByRole("button", { name: "Clear selected notes" }).click();
		await expect(page.getByRole("button", { name: /Check chord/ })).toBeHidden();

		for (const midiNote of [48, 52, 55]) {
			await page.locator(`[data-note="${midiNote}"]`).tap();
		}
		await page.getByRole("button", { name: "Check chord (3)" }).click();
		await expect(page.getByText("Exercise complete", { exact: true })).toBeVisible();
		await expect(page.getByText("1 correct · 0 mistakes")).toBeVisible();

		// Landscape phone keeps stage and keys visible without vertical scrolling.
		await page.setViewportSize({ width: 844, height: 390 });
		await expect
			.poll(() =>
				page.evaluate(() => ({
					scrollHeight: document.documentElement.scrollHeight,
					innerHeight: window.innerHeight,
				})),
			)
			.toEqual({ scrollHeight: 390, innerHeight: 390 });
	} finally {
		await context.close();
	}
});
