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
) {
	const oscillator = context.createOscillator();
	const gain = context.createGain();
	oscillator.type = type;
	oscillator.frequency.value = hz;
	gain.gain.setValueAtTime(0.001, at);
	gain.gain.exponentialRampToValueAtTime(volume, at + 0.008);
	gain.gain.exponentialRampToValueAtTime(0.001, at + duration);
	oscillator.connect(gain);
	gain.connect(context.destination);
	oscillator.start(at);
	oscillator.stop(at + duration);
}

export function click(context: AudioContext, at: number, accent: boolean) {
	tone(context, at, accent ? 1360 : 920, 0.075, accent ? 0.17 : 0.1, "sine");
}

export async function playNote(note: number) {
	try {
		const context = await audioContext();
		tone(
			context,
			context.currentTime + 0.005,
			440 * 2 ** ((note - 69) / 12),
			0.22,
			0.12,
			"triangle",
		);
	} catch {
		// Input and grading work without synthesized audio.
	}
}
