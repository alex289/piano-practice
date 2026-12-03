import { useEffect } from "react";

/** Keeps the screen awake while `enabled`, re-acquiring the lock when the tab is shown again. */
export function useWakeLock(enabled: boolean) {
	useEffect(() => {
		if (!enabled || !("wakeLock" in navigator)) {
			return;
		}
		let sentinel: WakeLockSentinel | null = null;
		let disposed = false;
		async function acquire() {
			if (document.visibilityState !== "visible" || sentinel) {
				return;
			}
			try {
				const lock = await navigator.wakeLock.request("screen");
				if (disposed) {
					void lock.release();
					return;
				}
				sentinel = lock;
				lock.addEventListener("release", () => {
					sentinel = null;
				});
			} catch {
				// Battery saver or browser policy can refuse the lock; practice continues.
			}
		}
		void acquire();
		const reacquire = () => void acquire();
		document.addEventListener("visibilitychange", reacquire);
		return () => {
			disposed = true;
			document.removeEventListener("visibilitychange", reacquire);
			void sentinel?.release();
		};
	}, [enabled]);
}
