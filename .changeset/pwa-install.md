---
"piano-practice": minor
---

Install Piano Practice as a Progressive Web App (PWA) on phones and desktops:

- Add a web app manifest, standard and maskable app icons, and an iOS home screen icon.
- Precache the app shell and static assets with a versioned service worker so the installed app opens and runs exercises offline (while keeping API and auth routes network-only).
- Sync the mobile status bar `theme-color` with the light/dark theme toggle, add safe-area insets for notches and home indicators, and offer **Install app** from the app menu.
