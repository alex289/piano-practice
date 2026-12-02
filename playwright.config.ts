import { defineConfig, devices } from "@playwright/test";
import { tmpdir } from "node:os";
import { join } from "node:path";

const port = 4191;

/** Browser smoke tests against the production build. Run `pnpm build` first. */
export default defineConfig({
	testDir: "e2e",
	fullyParallel: false,
	workers: 1,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? [["github"], ["list"]] : "list",
	use: {
		baseURL: `http://localhost:${port}`,
		trace: "retain-on-failure",
	},
	projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
	webServer: {
		command: "node .output/server/index.mjs",
		url: `http://localhost:${port}/api/health`,
		reuseExistingServer: false,
		env: {
			HOST: "127.0.0.1",
			PORT: String(port),
			APP_URL: `http://localhost:${port}`,
			DATABASE_PATH: join(tmpdir(), `piano-practice-e2e-${Date.now()}.sqlite`),
		},
	},
});
