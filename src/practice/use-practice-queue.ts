import { useEffect, useState } from "react";
import { z } from "zod";
import { type Settings } from "./exercises";
import { settingsSchema } from "./history";

export const queueLimit = 20;
const storageKey = "piano-practice-queue";
const savedQueue = z.array(z.object({ id: z.string(), settings: settingsSchema })).max(queueLimit);

export type QueuedExercise = { id: string; settings: Settings };

export function usePracticeQueue() {
	const [items, setItems] = useState<QueuedExercise[]>([]);
	const [position, setPosition] = useState<number | null>(null);

	useEffect(() => {
		try {
			const saved = localStorage.getItem(storageKey);
			if (saved) {
				const parsed = savedQueue.safeParse(JSON.parse(saved));
				if (parsed.success) {
					// oxlint-disable-next-line react/set-state-in-effect -- Read browser storage after hydration.
					setItems(parsed.data);
				}
			}
		} catch {
			// The queue can still be used in this tab when local storage is unavailable.
		}
	}, []);

	function save(next: QueuedExercise[]) {
		setItems(next);
		try {
			localStorage.setItem(storageKey, JSON.stringify(next));
		} catch {
			// Keep the queue in memory.
		}
	}

	function add(settings: Settings) {
		if (position === null && items.length < queueLimit) {
			const id = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
			save([...items, { id, settings }]);
		}
	}

	function move(index: number, offset: -1 | 1) {
		const target = index + offset;
		if (position !== null || target < 0 || target >= items.length) {
			return;
		}
		const next = [...items];
		[next[index], next[target]] = [next[target], next[index]];
		save(next);
	}

	function remove(index: number) {
		if (position === null) {
			save(items.filter((_, itemIndex) => itemIndex !== index));
		}
	}

	return { items, position, setPosition, add, move, remove };
}
