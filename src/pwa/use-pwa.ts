import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

export interface BeforeInstallPromptEvent extends Event {
	prompt(): Promise<void>;
	readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export type InstallMode = "none" | "prompt" | "ios";

const noopSubscribe = () => () => undefined;

/** Returns whether the app is already running as an installed standalone PWA. */
export function isStandaloneDisplay(
	win: {
		matchMedia?: (query: string) => { matches: boolean };
		navigator?: { standalone?: boolean; userAgent?: string };
	} = window,
): boolean {
	return Boolean(
		win.matchMedia?.("(display-mode: standalone)").matches || win.navigator?.standalone === true,
	);
}

/** Detects iOS / iPadOS browsers, where install uses the system Share menu instead of `beforeinstallprompt`. */
export function isIosDevice(
	nav: { userAgent?: string; platform?: string; maxTouchPoints?: number } = navigator,
): boolean {
	const ua = nav.userAgent ?? "";
	return (
		/iPad|iPhone|iPod/.test(ua) || (nav.platform === "MacIntel" && (nav.maxTouchPoints ?? 0) > 1)
	);
}

function subscribeStandalone(onStoreChange: () => void) {
	const media = window.matchMedia?.("(display-mode: standalone)");
	media?.addEventListener("change", onStoreChange);
	window.addEventListener("appinstalled", onStoreChange);
	return () => {
		media?.removeEventListener("change", onStoreChange);
		window.removeEventListener("appinstalled", onStoreChange);
	};
}

/** Registers the production service worker and exposes install controls when available. */
export function usePwa() {
	const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
	const [installed, setInstalled] = useState(false);
	const standalone = useSyncExternalStore(
		subscribeStandalone,
		() => isStandaloneDisplay(window),
		() => false,
	);
	const ios = useSyncExternalStore(
		noopSubscribe,
		() => isIosDevice(navigator),
		() => false,
	);

	useEffect(() => {
		if (!("serviceWorker" in navigator)) {
			return;
		}
		if (import.meta.env.DEV) {
			void (async () => {
				try {
					const registrations = await navigator.serviceWorker.getRegistrations();
					await Promise.all(registrations.map((registration) => registration.unregister()));
				} catch {
					// Ignore cleanup errors while developing.
				}
			})();
			return;
		}
		void (async () => {
			try {
				await navigator.serviceWorker.register("/sw.js");
			} catch {
				// Private browsing or non-HTTPS origins can refuse service workers; the app still works.
			}
		})();
	}, []);

	useEffect(() => {
		const onBeforeInstallPrompt = (event: Event) => {
			event.preventDefault();
			setPromptEvent(event as BeforeInstallPromptEvent);
		};
		const onAppInstalled = () => {
			setPromptEvent(null);
			setInstalled(true);
		};
		window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
		window.addEventListener("appinstalled", onAppInstalled);
		return () => {
			window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
			window.removeEventListener("appinstalled", onAppInstalled);
		};
	}, []);

	const install = useCallback(async () => {
		if (!promptEvent) {
			return null;
		}
		const current = promptEvent;
		setPromptEvent(null);
		try {
			await current.prompt();
			const { outcome } = await current.userChoice;
			if (outcome === "accepted") {
				setInstalled(true);
			}
			return outcome;
		} catch {
			return null;
		}
	}, [promptEvent]);

	const installMode: InstallMode =
		standalone || installed ? "none" : promptEvent ? "prompt" : ios ? "ios" : "none";

	return { installMode, install };
}
