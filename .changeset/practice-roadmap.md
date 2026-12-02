---
"piano-practice": minor
---

Practice in time and in every key:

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
