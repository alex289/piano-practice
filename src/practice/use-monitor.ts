import { useCallback, useEffect, useRef } from "react";
import { audioContext, startVoice } from "./audio";

/** Sounds MIDI input through the app for controllers without speakers, honoring the sustain pedal. */
export function useMonitor(enabled: boolean) {
	const voices = useRef(new Map<number, () => void>());
	const sustained = useRef(new Set<number>());
	const pedal = useRef(false);
	/** Keys held down, so a note released while the audio context starts never sounds. */
	const held = useRef(new Set<number>());

	const silence = useCallback(() => {
		for (const stop of voices.current.values()) {
			stop();
		}
		voices.current.clear();
		sustained.current.clear();
		held.current.clear();
		pedal.current = false;
	}, []);

	useEffect(() => {
		if (!enabled) {
			silence();
		}
		return silence;
	}, [enabled, silence]);

	const noteOn = useCallback(
		async (note: number, velocity: number) => {
			if (!enabled) {
				return;
			}
			held.current.add(note);
			try {
				const context = await audioContext();
				if (!held.current.has(note)) {
					return;
				}
				voices.current.get(note)?.();
				sustained.current.delete(note);
				voices.current.set(note, startVoice(context, note, velocity));
			} catch {
				// Grading does not depend on monitoring audio.
			}
		},
		[enabled],
	);

	const noteOff = useCallback((note: number) => {
		held.current.delete(note);
		if (pedal.current) {
			sustained.current.add(note);
			return;
		}
		voices.current.get(note)?.();
		voices.current.delete(note);
	}, []);

	const setPedal = useCallback((down: boolean) => {
		pedal.current = down;
		if (!down) {
			for (const note of sustained.current) {
				voices.current.get(note)?.();
				voices.current.delete(note);
			}
			sustained.current.clear();
		}
	}, []);

	return { noteOn, noteOff, setPedal, silence };
}
