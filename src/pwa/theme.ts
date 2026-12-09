export type Theme = "dark" | "light";

export const themeStorageKey = "piano-theme";

/** Matches `--background` in `src/styles.css` so mobile browser and PWA status bars blend in. */
export const themeColors: Record<Theme, string> = {
	dark: "#141415",
	light: "#fafafa",
};

/** Applies the chosen theme to the document root and updates the `theme-color` meta tag. */
export function applyTheme(theme: Theme) {
	document.documentElement.dataset.theme = theme;
	document.querySelector('meta[name="theme-color"]')?.setAttribute("content", themeColors[theme]);
}
