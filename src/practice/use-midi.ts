import { useEffect, useEffectEvent, useRef, useState } from "react";

export type MidiEvent =
	| { type: "on" | "off"; source: string; note: number; velocity: number; time: number }
	| { type: "pedal"; down: boolean; time: number };
export type MidiStatus =
	| "idle"
	| "connecting"
	| "ready"
	| "disconnected"
	| "unsupported"
	| "denied";

const preferredKey = "piano-practice-midi-input";

function readPreferred() {
	try {
		return localStorage.getItem(preferredKey);
	} catch {
		return null;
	}
}

function remember(name: string) {
	try {
		localStorage.setItem(preferredKey, name);
	} catch {
		// The first connected input is used next time.
	}
}

/** Turns raw MIDI bytes into note and pedal events. Exported for tests. */
export function parseMidi(data: ArrayLike<number>, time: number): MidiEvent | null {
	if (data.length < 3) {
		return null;
	}
	const [command, value, velocity] = [data[0], data[1], data[2]];
	const type = command & 0xf0;
	if (type === 0xb0 && value === 64) {
		return { type: "pedal", down: velocity >= 64, time };
	}
	if (type !== 0x90 && type !== 0x80) {
		return null;
	}
	// The source ignores the channel: pianos in dual or layer mode send each key on two channels.
	return {
		type: type === 0x90 && velocity > 0 ? "on" : "off",
		source: `midi:${value}`,
		note: value,
		velocity,
		time,
	};
}

export function useMidi(receive: (event: MidiEvent) => void, release: () => void) {
	const [inputs, setInputs] = useState<MIDIInput[]>([]);
	const [selected, setSelected] = useState("");
	const [status, setStatus] = useState<MidiStatus>("idle");
	const [lastNote, setLastNote] = useState<{ note: number; velocity: number } | null>(null);
	/** The lowest and highest keys played since connecting, to check the keyboard's range. */
	const [seen, setSeen] = useState<{ low: number; high: number } | null>(null);
	const access = useRef<MIDIAccess | null>(null);
	const input = useRef<MIDIInput | null>(null);
	const listener = useRef(receive);
	const clear = useRef(release);
	useEffect(() => {
		listener.current = receive;
		clear.current = release;
	}, [receive, release]);

	function attach(port: MIDIInput | null) {
		if (input.current === port) {
			return;
		}
		if (input.current) {
			input.current.onmidimessage = null;
		}
		clear.current();
		input.current = port;
		setSelected(port?.id ?? "");
		if (port) {
			port.onmidimessage = (event) => {
				const parsed = event.data && parseMidi(event.data, event.timeStamp);
				if (parsed) {
					if (parsed.type === "on") {
						const { note } = parsed;
						setLastNote({ note, velocity: parsed.velocity });
						setSeen((range) =>
							range
								? { low: Math.min(range.low, note), high: Math.max(range.high, note) }
								: { low: note, high: note },
						);
					}
					listener.current(parsed);
				}
			};
		}
	}

	function refresh() {
		const ports = Array.from(access.current?.inputs.values() ?? []).filter(
			(port) => port.state === "connected",
		);
		const preferred = readPreferred();
		setInputs(ports);
		const had = input.current !== null;
		const next =
			ports.find((port) => port.id === input.current?.id) ??
			ports.find((port) => port.name === preferred) ??
			ports[0] ??
			null;
		attach(next);
		// Unplugging can fire several state changes. Keep "disconnected" until an input returns.
		setStatus((previous) =>
			next ? "ready" : had || previous === "disconnected" ? "disconnected" : "ready",
		);
	}

	async function connect() {
		if (!navigator.requestMIDIAccess) {
			setStatus("unsupported");
			return;
		}
		setStatus("connecting");
		try {
			access.current = await navigator.requestMIDIAccess();
			access.current.onstatechange = refresh;
			refresh();
		} catch {
			setStatus("denied");
		}
	}

	const connectOnLoad = useEffectEvent(() => void connect());
	useEffect(() => {
		// Reconnect without a click when the browser already granted MIDI access.
		let cancelled = false;
		void (async () => {
			if (!navigator.requestMIDIAccess) {
				setStatus("unsupported");
				return;
			}
			try {
				const permission = await navigator.permissions?.query({
					name: "midi" as PermissionName,
				});
				if (!cancelled && permission?.state === "granted") {
					connectOnLoad();
				}
			} catch {
				// Browsers without a MIDI permission name keep the Connect button.
			}
		})();
		return () => {
			cancelled = true;
			if (access.current) {
				access.current.onstatechange = null;
			}
			if (input.current) {
				input.current.onmidimessage = null;
			}
		};
	}, []);

	return {
		connect,
		inputs,
		selected,
		status,
		lastNote,
		seen,
		select: (id: string) => {
			const port = inputs.find((candidate) => candidate.id === id) ?? null;
			if (port?.name) {
				remember(port.name);
			}
			attach(port);
		},
	};
}
