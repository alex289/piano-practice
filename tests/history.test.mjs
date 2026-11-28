import { test } from "node:test";
import assert from "node:assert/strict";
import { attemptInput, randomId } from "../src/practice/history.ts";

const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

test("attempt IDs are UUIDs the server accepts", () => {
	assert.match(randomId(), uuidV4);
});

test("attempt IDs fall back to getRandomValues outside secure contexts", (t) => {
	const original = Object.getOwnPropertyDescriptor(crypto, "randomUUID");
	Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true });
	t.after(() => {
		delete crypto.randomUUID;
		if (original) {
			Object.defineProperty(crypto, "randomUUID", original);
		}
	});
	const ids = new Set(Array.from({ length: 50 }, randomId));
	assert.equal(ids.size, 50);
	for (const id of ids) {
		assert.match(id, uuidV4);
		assert.equal(
			attemptInput.safeParse({
				id,
				settings: {
					mode: "scale",
					root: 0,
					scale: "Major",
					chord: "Major",
					inversion: "all",
					chordDrill: "Across keyboard",
					lick: "blues-shuffle",
					direction: "Up",
					octaves: 1,
					pattern: "Quarter notes",
					bars: 2,
					bpm: 80,
				},
				correct: 1,
				mistakes: 0,
				elapsedMs: 1000,
			}).success,
			true,
		);
	}
});
