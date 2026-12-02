import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { z } from "zod";
import type { Mode, Settings } from "./exercises";
import { attemptsToCsv, attemptsToJson } from "./export";
import { attemptInput, type Attempt, type AttemptInput, type History } from "./history";
import { progressByKey, type KeyProgress } from "./progress";

export type HistoryFilter = Mode | "all";
const localKey = "piano-practice-local-history";
const unsavedKey = (userId: string) => `piano-practice-unsaved:${userId}`;
const localLimit = 500;
const localAttempts = z.array(attemptInput.extend({ createdAt: z.string() })).max(localLimit);
// Room for a full guest import plus attempts recorded while offline.
const unsavedAttempts = z.array(attemptInput).max(localLimit * 2);

function read<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
	try {
		const saved = localStorage.getItem(key);
		const parsed = saved ? schema.safeParse(JSON.parse(saved)) : null;
		return parsed?.success ? parsed.data : fallback;
	} catch {
		return fallback;
	}
}

function write(key: string, value: unknown) {
	try {
		localStorage.setItem(key, JSON.stringify(value));
	} catch {
		// Kept in memory for this tab.
	}
}

function download(name: string, type: string, body: string) {
	const url = URL.createObjectURL(new Blob([body], { type }));
	const link = Object.assign(document.createElement("a"), { href: url, download: name });
	link.click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Practice history for a signed-in account, or in this browser for guests. Attempts that
 * fail to save are kept per account and retried until the server accepts them.
 */
export function useHistory({ keepLocal }: { keepLocal: boolean }) {
	const [history, setHistory] = useState<History | null>(null);
	const [filter, setFilterState] = useState<HistoryFilter>("all");
	const [error, setError] = useState("");
	const [loadingMore, setLoadingMore] = useState(false);
	const [unsaved, setUnsaved] = useState<AttemptInput[]>([]);
	const [local, setLocal] = useState<Attempt[]>([]);
	/** Changes whenever stored attempts may have changed, even if the visible count stays the same. */
	const [revision, setRevision] = useState(0);
	/** Bumped to retry the first load, which also settles attempts finished before it. */
	const [loadAttempt, setLoadAttempt] = useState(0);
	/** The latest list request, so a slower earlier response can't replace a newer one. */
	const request = useRef(0);
	/** The unsaved queue, also read by a flush in progress so later attempts join it. */
	const queue = useRef<AttemptInput[]>([]);
	/** Attempts finished before the first history response said who is signed in. */
	const unresolved = useRef<AttemptInput[]>([]);
	const userId = history?.user?.id ?? null;
	const flushing = useRef(false);

	useEffect(() => {
		// oxlint-disable-next-line react/set-state-in-effect -- Read browser storage after hydration.
		setLocal(read(localKey, localAttempts, []));
	}, []);

	const fetchPage = useCallback(async (mode: HistoryFilter, cursor?: string) => {
		const query = new URLSearchParams();
		if (mode !== "all") {
			query.set("mode", mode);
		}
		if (cursor) {
			query.set("cursor", cursor);
		}
		const response = await fetch(`/api/practice?${query}`);
		if (!response.ok) {
			throw new Error(String(response.status));
		}
		return (await response.json()) as History;
	}, []);

	const refresh = useCallback(
		async (mode: HistoryFilter = filter) => {
			const id = ++request.current;
			try {
				const loaded = await fetchPage(mode);
				if (id !== request.current) {
					return true;
				}
				setHistory(loaded);
				setRevision((value) => value + 1);
				setError("");
				if (!loaded.user) {
					queue.current = [];
					setUnsaved([]);
				}
				return true;
			} catch {
				setError("Couldn’t load your practice history.");
				return false;
			}
		},
		[fetchPage, filter],
	);

	const keepLocally = useCallback((attempts: AttemptInput[]) => {
		if (!attempts.length) {
			return;
		}
		const createdAt = new Date().toISOString();
		setLocal((previous) => {
			const known = new Set(previous.map((attempt) => attempt.id));
			const next = [
				...attempts
					.filter((attempt) => !known.has(attempt.id))
					.map((attempt) => ({ ...attempt, createdAt })),
				...previous,
			].slice(0, localLimit);
			write(localKey, next);
			return next;
		});
		setRevision((value) => value + 1);
	}, []);

	const storeUnsaved = useCallback((id: string, next: AttemptInput[]) => {
		queue.current = next;
		setUnsaved(next);
		write(unsavedKey(id), next);
	}, []);

	/** Sends unsaved attempts oldest first until the queue is empty or a request fails. */
	const flush = useCallback(
		async (id: string) => {
			if (flushing.current) {
				return;
			}
			flushing.current = true;
			let saved = 0;
			try {
				while (queue.current.length) {
					const attempt = queue.current[0];
					const response = await fetch("/api/practice", {
						method: "POST",
						headers: { "Content-Type": "application/json", "X-Practice-User": id },
						body: JSON.stringify(attempt),
					});
					if (response.status === 401) {
						setError("Your session ended. Sign in again to save your latest attempts.");
						return;
					}
					if (response.status === 409) {
						setError(
							"A different account is signed in now. Reload the page. These attempts stay saved for the account that played them.",
						);
						return;
					}
					// The server rejects an invalid attempt every time, so it is dropped, not retried.
					if (!response.ok && response.status !== 400) {
						throw new Error(String(response.status));
					}
					saved++;
					storeUnsaved(
						id,
						queue.current.filter((item) => item.id !== attempt.id),
					);
				}
				setError("");
			} catch {
				setError("Couldn’t save your latest attempts. They’ll be retried.");
			} finally {
				flushing.current = false;
				if (saved) {
					void refresh();
				}
			}
		},
		[refresh, storeUnsaved],
	);

	const resolve = useEffectEvent((loaded: History) => {
		const waiting = unresolved.current;
		unresolved.current = [];
		if (loaded.user) {
			const id = loaded.user.id;
			const stored = read(unsavedKey(id), unsavedAttempts, []);
			const known = new Set(stored.map((attempt) => attempt.id));
			const next = [...stored, ...waiting.filter((attempt) => !known.has(attempt.id))];
			storeUnsaved(id, next);
			void flush(id);
		} else if (keepLocal) {
			keepLocally(waiting);
		}
	});

	useEffect(() => {
		const id = ++request.current;
		void (async () => {
			try {
				const loaded = await fetchPage("all");
				if (id === request.current) {
					setHistory(loaded);
					setRevision((value) => value + 1);
					setError("");
				}
				resolve(loaded);
			} catch {
				setError("Couldn’t load your practice history.");
			}
		})();
	}, [fetchPage, loadAttempt]);

	useEffect(() => {
		if (!userId) {
			return;
		}
		const retry = () => void flush(userId);
		window.addEventListener("online", retry);
		return () => window.removeEventListener("online", retry);
	}, [userId, flush]);

	function record(attempt: AttemptInput) {
		if (!history) {
			unresolved.current.push(attempt);
		} else if (userId) {
			storeUnsaved(userId, [...queue.current.filter((item) => item.id !== attempt.id), attempt]);
			void flush(userId);
		} else if (keepLocal) {
			keepLocally([attempt]);
		}
	}

	async function mutate(request: () => Promise<Response>, failure: string) {
		try {
			const response = await request();
			if (!response.ok) {
				throw new Error(String(response.status));
			}
			await refresh();
		} catch {
			setError(failure);
		}
	}

	const updateLocal = (change: (previous: Attempt[]) => Attempt[]) => {
		setLocal((previous) => {
			const next = change(previous);
			write(localKey, next);
			return next;
		});
		setRevision((value) => value + 1);
	};

	const signedIn = Boolean(history?.user);
	const attempts = signedIn
		? (history?.attempts ?? [])
		: local.filter((attempt) => filter === "all" || attempt.settings.mode === filter);

	return {
		history,
		signedIn,
		attempts,
		local,
		unsaved,
		filter,
		error,
		loadingMore,
		revision,
		hasMore: signedIn && Boolean(history?.nextCursor),
		refresh: () => refresh(),
		report: setError,
		record,
		retry: () => {
			setError("");
			if (!history) {
				setLoadAttempt((value) => value + 1);
				return;
			}
			if (userId) {
				void flush(userId);
			}
			void refresh();
		},
		setFilter: (mode: HistoryFilter) => {
			setFilterState(mode);
			if (signedIn) {
				void refresh(mode);
			}
		},
		loadMore: async () => {
			if (!history?.nextCursor) {
				return;
			}
			setLoadingMore(true);
			const id = request.current;
			try {
				const page = await fetchPage(filter, history.nextCursor);
				// A refresh or filter change since this request started makes the page stale.
				if (id !== request.current) {
					return;
				}
				setHistory((previous) =>
					previous ? { ...page, attempts: [...previous.attempts, ...page.attempts] } : page,
				);
			} catch {
				setError("Couldn’t load older attempts.");
			} finally {
				setLoadingMore(false);
			}
		},
		remove: (id: string) => {
			if (signedIn) {
				void mutate(
					() => fetch(`/api/practice?id=${encodeURIComponent(id)}`, { method: "DELETE" }),
					"Couldn’t delete that attempt.",
				);
			} else {
				updateLocal((previous) => previous.filter((attempt) => attempt.id !== id));
			}
		},
		removeAll: () => {
			if (signedIn) {
				void mutate(
					() => fetch("/api/practice?all=1", { method: "DELETE" }),
					"Couldn’t delete your history.",
				);
			} else {
				updateLocal(() => []);
			}
		},
		exportHistory: (format: "json" | "csv") => {
			if (signedIn) {
				const link = Object.assign(document.createElement("a"), {
					href: `/api/practice/export?format=${format}`,
				});
				link.click();
				return;
			}
			download(
				`piano-practice-history.${format}`,
				format === "csv" ? "text/csv" : "application/json",
				format === "csv" ? attemptsToCsv(local) : JSON.stringify(attemptsToJson(local), null, 2),
			);
		},
		/** Copies this browser's guest attempts into the signed-in account. */
		uploadLocal: () => {
			if (!userId || !local.length) {
				return;
			}
			const queued = new Set(queue.current.map((attempt) => attempt.id));
			storeUnsaved(userId, [
				...queue.current,
				...local
					.filter((attempt) => !queued.has(attempt.id))
					.map(({ id, settings, correct, mistakes, elapsedMs }) => ({
						id,
						settings,
						correct,
						mistakes,
						elapsedMs,
					})),
			]);
			updateLocal(() => []);
			void flush(userId);
		},
		progress: async (settings: Settings): Promise<KeyProgress[] | null> => {
			if (!signedIn) {
				return progressByKey(local, settings);
			}
			try {
				const response = await fetch(
					`/api/practice/progress?settings=${encodeURIComponent(JSON.stringify(settings))}`,
				);
				if (!response.ok) {
					return null;
				}
				return ((await response.json()) as { keys: KeyProgress[] }).keys;
			} catch {
				return null;
			}
		},
	};
}
