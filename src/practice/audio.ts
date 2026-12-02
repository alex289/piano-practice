let audio: AudioContext | undefined;
let master: AudioNode | undefined;

export async function audioContext() {
	audio ??= new AudioContext({ latencyHint: "interactive" });
	if (audio.state !== "running") {
		await audio.resume();
	}
	return audio;
}

/** A shared limiter so the click, backing, previews, and monitoring never clip together. */
export function masterOutput(context: AudioContext) {
	if (!master) {
		const limiter = context.createDynamicsCompressor();
		limiter.threshold.value = -10;
		limiter.knee.value = 6;
		limiter.ratio.value = 12;
		limiter.attack.value = 0.003;
		limiter.release.value = 0.15;
		limiter.connect(context.destination);
		master = limiter;
	}
	return master;
}

/** A gain bus for one scheduler. `close` fades it out instead of cutting sounding notes. */
export function createBus(context: AudioContext) {
	const bus = context.createGain();
	bus.connect(masterOutput(context));
	return {
		bus,
		close: () => {
			const now = context.currentTime;
			bus.gain.cancelScheduledValues(now);
			bus.gain.setValueAtTime(bus.gain.value, now);
			bus.gain.linearRampToValueAtTime(0, now + 0.015);
			setTimeout(() => bus.disconnect(), 60);
		},
	};
}

/**
 * The audio-clock time at which a sound is heard at the given `performance.now()` time. Uses
 * the browser's output timestamp when it is available, which already includes output latency.
 */
export function audioTimeFor(context: AudioContext, performanceMs: number) {
	const stamp = context.getOutputTimestamp?.();
	if (stamp?.performanceTime && stamp.contextTime !== undefined) {
		return stamp.contextTime + (performanceMs - stamp.performanceTime) / 1000;
	}
	const delay = (context.outputLatency || 0) + (context.baseLatency || 0);
	return context.currentTime + (performanceMs - performance.now()) / 1000 - delay;
}

export type Instrument = "keys" | "bass" | "pad";
const frequency = (note: number) => 440 * 2 ** ((note - 69) / 12);

function voice(context: AudioContext, at: number, note: number, instrument: Instrument) {
	const filter = context.createBiquadFilter();
	filter.type = "lowpass";
	filter.Q.value = 0.7;
	const body = context.createOscillator();
	body.type = instrument === "pad" ? "sine" : "triangle";
	body.frequency.value = frequency(note);
	const shimmer = context.createOscillator();
	shimmer.type = "sine";
	shimmer.frequency.value = frequency(note) * 2;
	shimmer.detune.value = 4;
	const shimmerLevel = context.createGain();
	shimmerLevel.gain.value = instrument === "bass" ? 0.08 : 0.22;
	const gain = context.createGain();
	gain.gain.setValueAtTime(0.0001, at);
	body.connect(filter);
	shimmer.connect(shimmerLevel).connect(filter);
	filter.connect(gain);
	const cutoff = instrument === "bass" ? 900 : instrument === "pad" ? 1800 : 3200;
	filter.frequency.setValueAtTime(cutoff, at);
	filter.frequency.exponentialRampToValueAtTime(cutoff / 3, at + 0.6);
	body.start(at);
	shimmer.start(at);
	return { gain, oscillators: [body, shimmer] };
}

export function click(
	context: AudioContext,
	at: number,
	accent: boolean,
	output: AudioNode,
	level = 1,
) {
	if (level <= 0) {
		return;
	}
	const oscillator = context.createOscillator();
	const gain = context.createGain();
	oscillator.type = "sine";
	oscillator.frequency.value = accent ? 1360 : 920;
	gain.gain.setValueAtTime(0.0001, at);
	gain.gain.exponentialRampToValueAtTime((accent ? 0.17 : 0.1) * level, at + 0.002);
	gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.06);
	oscillator.connect(gain).connect(output);
	oscillator.start(at);
	oscillator.stop(at + 0.07);
}

export function noteTone(
	context: AudioContext,
	at: number,
	note: number,
	duration: number,
	level: number,
	output: AudioNode,
	instrument: Instrument = "keys",
) {
	if (level <= 0) {
		return;
	}
	const { gain, oscillators } = voice(context, at, note, instrument);
	const attack = Math.min(instrument === "pad" ? 0.03 : 0.006, duration / 3);
	gain.gain.exponentialRampToValueAtTime(level, at + attack);
	gain.gain.exponentialRampToValueAtTime(level * 0.5, at + Math.max(attack, duration * 0.6));
	gain.gain.exponentialRampToValueAtTime(0.0001, at + duration + 0.08);
	gain.connect(output);
	for (const oscillator of oscillators) {
		oscillator.stop(at + duration + 0.1);
	}
}

/** Starts a held note, for monitoring a silent MIDI controller. Returns its release. */
export function startVoice(context: AudioContext, note: number, velocity: number) {
	const at = context.currentTime;
	const level = 0.03 + 0.17 * (velocity / 127) ** 1.6;
	const { gain, oscillators } = voice(context, at, note, "keys");
	gain.gain.exponentialRampToValueAtTime(level, at + 0.005);
	gain.gain.setTargetAtTime(level * 0.35, at + 0.02, 0.8);
	gain.connect(masterOutput(context));
	return () => {
		const now = context.currentTime;
		gain.gain.cancelScheduledValues(now);
		gain.gain.setTargetAtTime(0.0001, now, 0.06);
		for (const oscillator of oscillators) {
			oscillator.stop(now + 0.4);
		}
	};
}

export async function playNote(note: number, level = 0.12) {
	try {
		const context = await audioContext();
		noteTone(context, context.currentTime + 0.005, note, 0.22, level, masterOutput(context));
	} catch {
		// Input and grading work without synthesized audio.
	}
}
