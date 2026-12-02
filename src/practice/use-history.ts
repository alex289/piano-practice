import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import type { Mode, Range, Settings } from "./exercises";
import { attemptsToCsv, attemptsToJson } from "./export";
import { attemptInput, type Attempt, type AttemptInput, type History } from "./history";
import { progressByKey, type KeyProgress } from "./progress";

export type HistoryFilter = Mode | "all";
const localKey = "piano-practice-local-history";
const unsavedKey = (userId: string) => `piano-practice-unsaved:${userId}`;
const localLimit = 500;
// Extra rows are dropped rather than failing the whole history.
const localAttempts = z
	.array(attemptInput.extend({ createdAt: z.string() }))
	.transform((attempts) => attempts.slice(0, localLimit));
/** Room for a full guest import plus attempts recorded while offline. */
const queueLimit = localLimit * 2;

function read<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
	try {
		const saved = localStorage.getItem(key);
		const parsed = saved ? schema.safeParse(JSON.parse(saved)) : null;
		return parsed?.success ? parsed.data : fallback;
	} catch {
		return fallback;
	}
}

/** An account's unsaved attempts. An entry that no longer validates is skipped, not the queue. */
function readQueue(userId: string): AttemptInput[] {
	const saved = read(unsavedKey(userId), z.array(z.unknown()), []);
	return saved.flatMap((entry) => {
		const parsed = attemptInput.safeParse(entry);
		return parsed.success ? [parsed.data] : [];
	});
}

/** Returns whether the value was stored, so callers can keep the only other copy if not. */
function write(key: string, value: unknown) {
	try {
		localStorage.setItem(key, JSON.stringify(value));
		return true;
	} catch {
		return false;
	}
}

function download(name: string, type: string, body: string) {
	const url = URL.createObjectURL(new Blob([body], { type }));
	const link = Object.assign(document.createElement("a"), { href: url, download: name });
	link.click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const switchedAccount =
	"A different account is signed in now. Attempts from the previous account stay in this browser until it signs in again.";

/**
 * Practice history for a signed-in account, or in this browser for guests. Attempts that
 * fail to save are kept per account and retried until the server accepts them.
 */
export function useHistory({ keepLocal }: { keepLocal: boolean }) {
	const [history, setHistory] = useState<History | null>(null);
	/** The filter the loaded list and its cursor belong to. */
	const [loadedFilter, setLoadedFilter] = useState<HistoryFilter>("all");
	const [filter, setFilterState] = useState<HistoryFilter>("all");
	const [error, setError] = useState("");
	/** A failed save, kept apart from load errors so refreshing the list doesn't hide it. */
	const [saveError, setSaveError] = useState("");
	const [loadingMore, setLoadingMore] = useState(false);
	const [unsaved, setUnsaved] = useState<AttemptInput[]>([]);
	const [local, setLocal] = useState<Attempt[]>([]);
	/** Changes whenever stored attempts may have changed, even if the visible count stays the same. */
	const [revision, setRevision] = useState(0);
	/** Bumped to retry the first load. */
	const [loadAttempt, setLoadAttempt] = useState(0);
	/** The latest list request, so a slower earlier response can't replace a newer one. */
	const request = useRef(0);
	const filterRef = useRef(filter);
	const keepLocalRef = useRef(keepLocal);
	/** A copy of the stored queue for display, and the only copy if this browser can't store it. */
	const queue = useRef<AttemptInput[]>([]);
	/** The account the queue belongs to. A save for any other account stops. */
	const owner = useRef<string | null>(null);
	/** Attempts finished before a history response said who is signed in. */
	const unresolved = useRef<AttemptInput[]>([]);
	const userId = history?.user?.id ?? null;
	const flushing = useRef(false);

	useEffect(() => {
		keepLocalRef.current = keepLocal;
	}, [keepLocal]);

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

	/** Whether guest history was stored last time. If not, this tab also holds unstored attempts. */
	/** Guest attempts this tab recorded but couldn't store, kept until a write succeeds. */
	const unstoredLocal = useRef(new Set<string>());

	/** Guest history as stored, which other guest tabs share, plus this tab's unstored attempts. */
	const currentLocal = useCallback((memory: Attempt[]) => {
		const stored = read(localKey, localAttempts, memory);
		const known = new Set(stored.map((attempt) => attempt.id));
		return [
			...memory.filter(
				(attempt) => unstoredLocal.current.has(attempt.id) && !known.has(attempt.id),
			),
			...stored,
		];
	}, []);

	const changeLocal = useCallback(
		(change: (previous: Attempt[]) => Attempt[]) => {
			setLocal((memory) => {
				const next = change(currentLocal(memory)).slice(0, localLimit);
				if (write(localKey, next)) {
					unstoredLocal.current.clear();
				} else {
					const stored = new Set(read(localKey, localAttempts, []).map((attempt) => attempt.id));
					for (const attempt of next) {
						if (!stored.has(attempt.id)) {
							unstoredLocal.current.add(attempt.id);
						}
					}
				}
				return next;
			});
			setRevision((value) => value + 1);
		},
		[currentLocal],
	);

	const keepLocally = useCallback(
		(attempts: AttemptInput[]) => {
			if (!attempts.length) {
				return;
			}
			const createdAt = new Date().toISOString();
			changeLocal((previous) => {
				const known = new Set(previous.map((attempt) => attempt.id));
				return [
					...attempts
						.filter((attempt) => !known.has(attempt.id))
						.map((attempt) => ({ ...attempt, createdAt })),
					...previous,
				].slice(0, localLimit);
			});
		},
		[changeLocal],
	);

	/** Queued attempts this tab couldn't store, kept in its copy until a write succeeds. */
	const unstoredQueue = useRef(new Set<string>());
	/** Attempts the server confirmed, never sent again even if removing them from storage failed. */
	const acknowledged = useRef(new Set<string>());
	/**
	 * The owner's queue as stored in this browser, which other tabs of the same account share. It is
	 * the source of truth, so a tab never resends an attempt that another tab already saved.
	 */
	const currentQueue = useCallback((id: string) => {
		const stored = readQueue(id).filter((attempt) => !acknowledged.current.has(attempt.id));
		// Only attempts that never reached storage come from this tab's copy, so one that another
		// tab saved and removed isn't brought back.
		const known = new Set(stored.map((attempt) => attempt.id));
		return [
			...stored,
			...queue.current.filter(
				(attempt) =>
					unstoredQueue.current.has(attempt.id) &&
					!known.has(attempt.id) &&
					!acknowledged.current.has(attempt.id),
			),
		];
	}, []);

	/** Shows the stored queue, which another tab may have saved or added to since. */
	const syncQueue = useCallback(
		(id: string) => {
			const queued = currentQueue(id);
			queue.current = queued;
			setUnsaved(queued);
			if (!queued.length) {
				setSaveError("");
			}
			return queued;
		},
		[currentQueue],
	);

	/**
	 * Changes the owner's stored queue. With `required`, nothing changes unless it was stored, for a
	 * caller that would otherwise drop the only other copy. Returns whether it was stored.
	 */
	const updateQueue = useCallback(
		(id: string, change: (queued: AttemptInput[]) => AttemptInput[], required = false) => {
			if (owner.current !== id) {
				return false;
			}
			const next = change(currentQueue(id));
			const stored = write(unsavedKey(id), next);
			if (!stored && required) {
				return false;
			}
			if (stored) {
				unstoredQueue.current.clear();
			} else {
				const kept = new Set(readQueue(id).map((attempt) => attempt.id));
				for (const attempt of next) {
					if (!kept.has(attempt.id)) {
						unstoredQueue.current.add(attempt.id);
					}
				}
			}
			queue.current = next;
			setUnsaved(next);
			return stored;
		},
		[currentQueue],
	);

	/** Shows a loaded page and switches the queue to the account it belongs to. */
	const applyPage = useCallback(
		(loaded: History, mode: HistoryFilter) => {
			setHistory(loaded);
			setLoadedFilter(mode);
			setRevision((value) => value + 1);
			setError("");
			const id = loaded.user?.id ?? null;
			if (owner.current !== id) {
				// A save error belongs to the previous account.
				owner.current = id;
				unstoredQueue.current.clear();
				queue.current = id ? readQueue(id) : [];
				setUnsaved(queue.current);
				setSaveError("");
			} else if (id) {
				syncQueue(id);
			}
			const waiting = unresolved.current;
			unresolved.current = [];
			if (id && waiting.length) {
				updateQueue(id, (queued) => {
					const known = new Set(queued.map((attempt) => attempt.id));
					return [...queued, ...waiting.filter((attempt) => !known.has(attempt.id))];
				});
			} else if (keepLocalRef.current) {
				keepLocally(waiting);
			}
		},
		[keepLocally, syncQueue, updateQueue],
	);

	const refresh = useCallback(
		async (mode: HistoryFilter = filterRef.current) => {
			const id = ++request.current;
			try {
				const loaded = await fetchPage(mode);
				if (id === request.current) {
					applyPage(loaded, mode);
				}
				return true;
			} catch {
				if (id === request.current) {
					setError("Couldn’t load your practice history.");
				}
				return false;
			}
		},
		[fetchPage, applyPage],
	);

	/** Sends unsaved attempts oldest first until the queue is empty or a request fails. */
	const flush = useCallback(
		async function flush(id: string): Promise<void> {
			if (flushing.current || owner.current !== id || !syncQueue(id).length) {
				return;
			}
			flushing.current = true;
			let saved = 0;
			let stopped = false;
			try {
				while (owner.current === id) {
					const attempt = currentQueue(id)[0];
					if (!attempt) {
						break;
					}
					const response = await fetch("/api/practice", {
						method: "POST",
						headers: { "Content-Type": "application/json", "X-Practice-User": id },
						body: JSON.stringify(attempt),
					});
					// The account changed while this request ran. The new account's flush takes over, and
					// the old account's stored queue keeps this attempt, which is a no-op to save again.
					if (owner.current !== id) {
						stopped = true;
						return;
					}
					if (response.status === 401) {
						stopped = true;
						setError("");
						setSaveError("Your session ended. Sign in again to save your latest attempts.");
						return;
					}
					if (response.status === 409) {
						stopped = true;
						setError("");
						setSaveError(switchedAccount);
						return;
					}
					// The server rejects an invalid attempt every time, so it is dropped, not retried.
					if (!response.ok && response.status !== 400) {
						throw new Error(String(response.status));
					}
					saved++;
					acknowledged.current.add(attempt.id);
					updateQueue(id, (queued) => queued.filter((item) => item.id !== attempt.id));
				}
				if (saved) {
					setSaveError("");
				}
			} catch {
				if (owner.current === id) {
					setError("");
					setSaveError("Couldn’t save your latest attempts. They’ll be retried.");
				}
			} finally {
				flushing.current = false;
				const current = owner.current;
				if (current !== null && current !== id) {
					// A save for the previous account held the lock while the account changed.
					void flush(current);
				} else if (current === id && saved && !stopped) {
					void refresh();
				}
			}
		},
		[currentQueue, refresh, syncQueue, updateQueue],
	);

	useEffect(() => {
		const id = ++request.current;
		void (async () => {
			try {
				const loaded = await fetchPage("all");
				if (id === request.current) {
					applyPage(loaded, "all");
				}
			} catch {
				if (id === request.current) {
					setError("Couldn’t load your practice history.");
				}
			}
		})();
	}, [fetchPage, applyPage, loadAttempt]);

	// Save the signed-in account's waiting attempts on sign-in, on an account change, and online.
	useEffect(() => {
		if (!userId) {
			return;
		}
		const retry = () => void flush(userId);
		retry();
		window.addEventListener("online", retry);
		return () => window.removeEventListener("online", retry);
	}, [userId, flush]);

	function record(attempt: AttemptInput) {
		if (!history) {
			unresolved.current.push(attempt);
		} else if (userId) {
			updateQueue(userId, (queued) => [
				...queued.filter((item) => item.id !== attempt.id),
				attempt,
			]);
			void flush(userId);
		} else if (keepLocal) {
			keepLocally([attempt]);
		}
	}

	/** Deletes for the account on screen. The server refuses if another account signed in since. */
	async function mutate(path: string, failure: string) {
		try {
			const response = await fetch(path, {
				method: "DELETE",
				headers: userId ? { "X-Practice-User": userId } : {},
			});
			if (response.status === 409) {
				await refresh();
				setError(`${switchedAccount} Nothing was deleted.`);
				return;
			}
			if (!response.ok) {
				throw new Error(String(response.status));
			}
			await refresh();
		} catch {
			setError(failure);
		}
	}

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
		// An error from something the player just did shows first, then a pending save failure.
		error: error || saveError,
		loadingMore,
		revision,
		hasMore: signedIn && loadedFilter === filter && Boolean(history?.nextCursor),
		refresh: () => refresh(),
		report: setError,
		record,
		retry: () => {
			setError("");
			setSaveError("");
			if (!history) {
				setLoadAttempt((value) => value + 1);
				return;
			}
			// Refreshing first picks up the account signed in now, and its own waiting attempts.
			void (async () => {
				if ((await refresh()) && owner.current) {
					void flush(owner.current);
				}
			})();
		},
		setFilter: (mode: HistoryFilter) => {
			filterRef.current = mode;
			setFilterState(mode);
			if (signedIn) {
				void refresh(mode);
			}
		},
		loadMore: async () => {
			if (!history?.nextCursor || loadedFilter !== filter) {
				return;
			}
			setLoadingMore(true);
			const id = request.current;
			const cursor = history.nextCursor;
			try {
				const page = await fetchPage(loadedFilter, cursor);
				// A refresh or filter change since this request started makes the page stale.
				if (id !== request.current) {
					return;
				}
				// Another tab signed in a different account: start over from its first page.
				if (page.user?.id !== owner.current) {
					void refresh();
					return;
				}
				// Only the page after the rows on screen is appended, never one from before a refresh.
				setHistory((previous) =>
					previous?.nextCursor === cursor
						? { ...page, attempts: [...previous.attempts, ...page.attempts] }
						: previous,
				);
			} catch {
				if (id === request.current) {
					setError("Couldn’t load older attempts.");
				}
			} finally {
				setLoadingMore(false);
			}
		},
		remove: (id: string) => {
			if (signedIn) {
				void mutate(`/api/practice?id=${encodeURIComponent(id)}`, "Couldn’t delete that attempt.");
			} else {
				changeLocal((previous) => previous.filter((attempt) => attempt.id !== id));
			}
		},
		removeAll: () => {
			if (signedIn) {
				void mutate("/api/practice?all=1", "Couldn’t delete your history.");
			} else {
				changeLocal(() => []);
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
			// Read guest history fresh, since another tab may have added to it.
			if (!userId) {
				return;
			}
			const guest = currentLocal(local);
			if (!guest.length) {
				// Another tab already added them.
				setLocal([]);
				return;
			}
			const queued = currentQueue(userId);
			const known = new Set(queued.map((attempt) => attempt.id));
			const next = [
				...queued,
				...guest
					.filter((attempt) => !known.has(attempt.id))
					.map(({ id, settings, correct, mistakes, elapsedMs }) => ({
						id,
						settings,
						correct,
						mistakes,
						elapsedMs,
					})),
			];
			// Guest attempts are cleared only once the retry queue holds them in this browser.
			if (next.length > queueLimit) {
				setError("Too many attempts are waiting to be saved. Try again once they are saved.");
				return;
			}
			if (!updateQueue(userId, () => next, true)) {
				setError("Couldn’t prepare the guest attempts for upload. They are still in this browser.");
				return;
			}
			const imported = new Set(guest.map((attempt) => attempt.id));
			changeLocal((previous) => previous.filter((attempt) => !imported.has(attempt.id)));
			void flush(userId);
		},
		progress: async (settings: Settings, range: Range): Promise<KeyProgress[] | null> => {
			if (!signedIn) {
				return progressByKey(local, settings, range);
			}
			try {
				const query = new URLSearchParams({
					settings: JSON.stringify(settings),
					low: String(range.low),
					high: String(range.high),
				});
				const response = await fetch(`/api/practice/progress?${query}`);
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
