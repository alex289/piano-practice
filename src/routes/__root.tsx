import { createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { themeColors, themeStorageKey } from "../pwa/theme";
import styles from "../styles.css?url";

export const Route = createRootRoute({
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{ name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
			{ title: "Piano Practice" },
			{
				name: "description",
				content:
					"Practice scales, chord inversions, rhythm, and blues phrases with a MIDI keyboard.",
			},
			{ name: "mobile-web-app-capable", content: "yes" },
			{ name: "apple-mobile-web-app-capable", content: "yes" },
			{ name: "apple-mobile-web-app-status-bar-style", content: "default" },
			{ name: "apple-mobile-web-app-title", content: "Piano" },
		],
		links: [
			{ rel: "stylesheet", href: styles },
			{ rel: "manifest", href: "/manifest.webmanifest" },
			{ rel: "icon", type: "image/png", sizes: "192x192", href: "/icon-192.png" },
			{ rel: "icon", type: "image/png", sizes: "512x512", href: "/icon-512.png" },
			{ rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
		],
	}),
	shellComponent: RootDocument,
});

function RootDocument({ children }: { children: ReactNode }) {
	return (
		<html lang="en" suppressHydrationWarning>
			<head>
				<meta name="theme-color" content={themeColors.dark} />
				<script
					dangerouslySetInnerHTML={{
						__html: `try{if(localStorage.getItem(${JSON.stringify(themeStorageKey)})==='light')document.documentElement.dataset.theme='light'}catch{}`,
					}}
				/>
				<HeadContent />
			</head>
			<body>
				{children}
				<Scripts />
			</body>
		</html>
	);
}
