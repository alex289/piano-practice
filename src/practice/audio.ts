let audio: AudioContext | undefined;

export async function audioContext() {
	audio ??= new AudioContext();
	if (audio.state !== "running") {
		await audio.resume();
	}
	return audio;
}

function tone(
	context: AudioContext,
	at: number,
	hz: number,
	duration: number,
	volume: number,
	type: OscillatorType,
	output: AudioNode,
) {
	const oscillator = context.createOscillator();
	const gain = context.createGain();
	oscillator.type = type;
	oscillator.frequency.value = hz;
	gain.gain.setValueAtTime(0.001, at);
	gain.gain.exponentialRampToValueAtTime(volume, at + Math.min(0.008, duration / 3));
	gain.gain.exponentialRampToValueAtTime(0.001, at + duration);
	oscillator.connect(gain);
	gain.connect(output);
	oscillator.start(at);
	oscillator.stop(at + duration);
}

export function click(context: AudioContext, at: number, accent: boolean, output: AudioNode) {
	tone(context, at, accent ? 1360 : 920, 0.075, accent ? 0.17 : 0.1, "sine", output);
}

export function noteTone(
	context: AudioContext,
	at: number,
	note: number,
	duration: number,
	level: number,
	output: AudioNode,
	wave: OscillatorType = "triangle",
) {
	if (level > 0) {
		tone(context, at, 440 * 2 ** ((note - 69) / 12), duration, level, wave, output);
	}
}

export async function playNote(note: number) {
	try {
		const context = await audioContext();
		noteTone(context, context.currentTime + 0.005, note, 0.22, 0.12, context.destination);
	} catch {
		// Input and grading work without synthesized audio.
	}
}
