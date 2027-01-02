# piano-practice

## 0.3.1

### Patch Changes

- [#11](https://github.com/alex289/piano-practice/pull/11) [`154b30f`](https://github.com/alex289/piano-practice/commit/154b30fa57aaec558670eaa36887abbc2f8a10ad) Thanks [@alex289](https://github.com/alex289)! - Upgrade the database layer to Drizzle v1. The first start updates the migration history table in an existing database and keeps all accounts and practice history. Back up the database before you upgrade.

## 0.3.0

### Minor Changes

- [#10](https://github.com/alex289/piano-practice/pull/10) [`5b3e0af`](https://github.com/alex289/piano-practice/commit/5b3e0af24396ca920bbbf37c4983d590dece040c) Thanks [@alex289](https://github.com/alex289)! - Improve the mobile practice layout for training scales and chords on a phone:

  - Collapse the exercise setup controls on phones and short landscape screens into a clean summary bar and a touch-friendly bottom sheet with a 6×2 key grid, labelled queue buttons, and a direct **Start** action.
  - Compact the mobile header, stage card, and stats bar—and hide the MIDI button when Web MIDI is unsupported—so the target prompt and piano keys stay on screen together without scrolling.
  - Widen on-screen piano keys on phones for comfortable touch play, auto-frame the active scale or chord in view, add a mini scrub bar for panning without hitting wrong notes, and place **Check chord** and **Clear** directly above the keys.

- [#7](https://github.com/alex289/piano-practice/pull/7) [`c5b8ed2`](https://github.com/alex289/piano-practice/commit/c5b8ed23aa767a4bbcef93678bcbae5089ac1b65) Thanks [@alex289](https://github.com/alex289)! - Install Piano Practice as a Progressive Web App (PWA) on phones and desktops:

  - Add a web app manifest, standard and maskable app icons, and an iOS home screen icon.
  - Precache the app shell and static assets with a versioned service worker so the installed app opens and runs exercises offline (while keeping API and auth routes network-only).
  - Sync the mobile status bar `theme-color` with the light/dark theme toggle, add safe-area insets for notches and home indicators, and offer **Install app** from the app menu.

### Patch Changes

- [#8](https://github.com/alex289/piano-practice/pull/8) [`878aba3`](https://github.com/alex289/piano-practice/commit/878aba34fc3a7e0a905d8d17a3c6de7526419eb1) Thanks [@alex289](https://github.com/alex289)! - Refine the practice interface with neutral graphite surfaces, natural warm-ivory and ebony piano keys in a recessed keybed tray, consistent 8px control radii and icon strokes, sentence-case headings, and a restrained brand indigo accent reserved for primary and target states.

## 0.2.0

### Minor Changes

- [#6](https://github.com/alex289/piano-practice/pull/6) [`e2b8ec1`](https://github.com/alex289/piano-practice/commit/e2b8ec195bdf28a047eb92e405364d4bfb460192) Thanks [@alex289](https://github.com/alex289)! - Practice in time and in every key:

  - Play scales and licks **In time** against a count-in. Each note is graded against its beat, and the results show whether you rushed or dragged. **Calibrate** in Preferences corrects for audio and MIDI delay.
  - New chord drills: **Arpeggio**, **ii–V–I**, and **Minor ii–V–i** with smooth voice leading. New chords: augmented, sus4, sixth chords, and diminished 7. New scales: altered, minor pentatonic, and whole tone. Aeolian is now listed as natural minor.
  - Notes are spelled for the key, such as E♯ in F♯ major, and major scales can show fingering for either hand.
  - **Add in all 12 keys** queues an exercise chromatically, around the circle of fourths or fifths, or in random order. Queues can skip ahead and only auto-advance after 90% accuracy.
  - History shows your best accuracy and tempo in each key, can be exported as JSON or CSV, and attempts can be deleted. Guest history is kept in this browser.
  - Practice one bar of a lick at a time, loop the lick preview, and choose a straight or swing backing feel.
  - A Preferences dialog keeps settings in the browser: keyboard size, start by playing, sounding a silent MIDI controller, a tempo ladder for timed drills, auto-repeat, screen wake lock, and turning off single-key shortcuts.
  - MIDI reconnects automatically, remembers your input, and merges notes from pianos in dual or layer mode. Sustain pedal and velocity are supported.
  - Chords played slightly rolled are graded as one chord, and shortcuts no longer act behind open dialogs.
  - `/api/health` checks the database, and the Docker image is smoke-tested on amd64 and arm64.

- [#3](https://github.com/alex289/piano-practice/pull/3) [`154e975`](https://github.com/alex289/piano-practice/commit/154e97511279689dddbd7dd5bd90ddc84c4daacb) Thanks [@alex289](https://github.com/alex289)! - Remove the legacy `POCKET_ID_*` OIDC environment variables and pre-release attempt history fallbacks, and rename the `"Single chord"` chord drill value to `"One register"`.

## 0.1.0

### Minor Changes

- [`ffd8f29`](https://github.com/alex289/piano-practice/commit/ffd8f2940e5ba3902a341ce16200f36de857db00) Thanks [@alex289](https://github.com/alex289)! - Release Piano Practice on GHCR. Practice scales, chord inversions, rhythm, and jazz or blues phrases with a USB MIDI keyboard. Build a practice queue and play over optional bass and chord backing.

### Patch Changes

- [`7cbbd18`](https://github.com/alex289/piano-practice/commit/7cbbd18d7672abeb0d0793ea4097527cefe1aca5) Thanks [@alex289](https://github.com/alex289)! - Keep active users signed in past the first week, save attempts from plain-HTTP hosts, and keep history loading if an old attempt no longer validates. Responses now send security headers, practice uploads are size-limited, and the Compose service runs with a read-only filesystem and no extra capabilities.
