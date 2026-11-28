import { createFileRoute } from "@tanstack/react-router";
import { createAuthClient } from "better-auth/react";
import {
	AudioLines,
	Cable,
	ChevronDown,
	CircleHelp,
	Drum,
	LogIn,
	LogOut,
	Moon,
	Music2,
	Piano,
	Play,
	Square,
	Sun,
} from "lucide-react";
import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { Button } from "../components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { HistoryPanel } from "../components/history";
import { Keyboard, computerKeys } from "../components/keyboard";
import { Setup } from "../components/setup";
import { PracticeStage } from "../components/stage";
import { audioContext, playNote } from "../practice/audio";
import { defaults, sequence, type Mode, type Settings } from "../practice/exercises";
import type { AttemptInput, History } from "../practice/history";
import { useMidi } from "../practice/use-midi";
import { useMetronome, usePractice } from "../practice/use-practice";

export const Route = createFileRoute("/")({ component: PianoPractice });
const authClient = createAuthClient();
const modes = [
	{ id: "scale", label: "Scales", icon: Music2 },
	{ id: "chord", label: "Chords", icon: Piano },
	{ id: "rhythm", label: "Rhythm", icon: Drum },
	{ id: "lick", label: "Licks", icon: AudioLines },
] as const;

function PianoPractice() {
	const [settings, setSettings] = useState<Settings>(defaults);
	const [history, setHistory] = useState<History | null>(null);
	const [historyError, setHistoryError] = useState("");
	const [unsaved, setUnsaved] = useState<AttemptInput | null>(null);
	const [metro, setMetro] = useState(false);
	const [tempoDraft, setTempoDraft] = useState<string | null>(null);
	const [hints, setHints] = useState(true);
	const [sound, setSound] = useState(true);
	const [octave, setOctave] = useState(3);
	const [light, setLight] = useState(false);
	const [showHelp, setShowHelp] = useState(false);

	const refresh = useCallback(async (clearError = false) => {
		try {
			const response = await fetch("/api/practice");
			if (!response.ok) {
				throw new Error();
			}
			setHistory((await response.json()) as History);
			if (clearError) {
				setHistoryError("");
			}
		} catch {
			setHistoryError("Couldn’t load your practice history.");
		}
	}, []);

	useEffect(() => {
		// oxlint-disable-next-line react/set-state-in-effect -- Load history from the server after hydration.
		void refresh();
		// oxlint-disable-next-line react/set-state-in-effect -- Read the theme set by the pre-hydration script.
		setLight(document.documentElement.dataset.theme === "light");
	}, [refresh]);

	const save = useCallback(
		async (attempt: AttemptInput) => {
			try {
				const response = await fetch("/api/practice", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify(attempt),
				});
				if (!response.ok) {
					throw new Error();
				}
				setUnsaved(null);
				await refresh(true);
			} catch {
				setUnsaved(attempt);
				setHistoryError("Couldn’t save your latest attempt.");
			}
		},
		[refresh],
	);

	const onFinish = useCallback(
		(attempt: AttemptInput) => {
			if (history?.user) {
				void save(attempt);
			}
		},
		[history?.user, save],
	);

	const practice = usePractice(settings, onFinish);
	const active = practice.phase === "active";
	const midi = useMidi(
		(source, note, on, time) => {
			if (on) {
				practice.noteOn(source, note, time);
			} else {
				practice.noteOff(source);
			}
		},
		() => practice.releaseMatching("midi:"),
	);
	const rhythmStart =
		active && settings.mode === "rhythm" ? (practice.view?.startAt ?? null) : null;
	const beat = useMetronome(
		settings.bpm,
		metro && rhythmStart === null,
		rhythmStart,
		settings.bars,
	);

	function update(value: Partial<Settings>) {
		if (Object.entries(value).every(([key, next]) => settings[key as keyof Settings] === next)) {
			return;
		}
		practice.stop(active ? "Settings changed. Press Start." : undefined);
		setSettings((previous) => ({ ...previous, ...value }));
	}

	function changeTempo(bpm: number) {
		const value = Math.max(30, Math.min(240, bpm));
		if (settings.mode === "rhythm") {
			update({ bpm: value });
		} else {
			setSettings((previous) => ({ ...previous, bpm: value }));
		}
	}

	function nextRoot() {
		update({ root: (settings.root + 1) % 12 });
	}

	function changeTheme() {
		setLight(!light);
		document.documentElement.dataset.theme = light ? "dark" : "light";
		try {
			localStorage.setItem("piano-theme", light ? "dark" : "light");
		} catch {
			/* Session theme still applies. */
		}
	}

	function shift(delta: number) {
		practice.releaseMatching("computer:");
		practice.releaseMatching("key:");
		setOctave((current) => Math.max(2, Math.min(4, current + delta)));
	}

	async function toggleMetronome() {
		if (rhythmStart !== null) {
			return;
		}
		if (metro) {
			setMetro(false);
			return;
		}
		try {
			await audioContext();
			setMetro(true);
		} catch {
			// Practice still works if browser audio is unavailable.
		}
	}

	function screenNote(source: string, note: number) {
		if (sound) {
			void playNote(note);
		}
		if (settings.mode === "chord" && active) {
			practice.toggleSelected(note);
		} else {
			practice.noteOn(source, note);
		}
	}

	const keyDown = useEffectEvent((event: KeyboardEvent) => {
		const target = event.target;
		if (
			event.repeat ||
			event.metaKey ||
			event.ctrlKey ||
			event.altKey ||
			(target instanceof HTMLElement &&
				(target.isContentEditable || target.closest("input, select, textarea")))
		) {
			return;
		}
		const key = event.key.toLowerCase();
		if (
			(key === " " || key === "enter") &&
			target instanceof HTMLElement &&
			target.closest('button, summary, a, [role="tab"]')
		) {
			return;
		}
		const index = computerKeys.indexOf(key);
		if (index >= 0) {
			const note = (octave + 1) * 12 + index;
			if (sound) {
				void playNote(note);
			}
			practice.noteOn(`computer:${event.code}`, note, event.timeStamp);
		} else if (key === " ") {
			event.preventDefault();
			if (active) {
				practice.stop();
			} else if (!practice.pending) {
				void practice.start();
			}
		} else if (key === "r" && active) {
			void practice.start();
		} else if (key === "m") {
			void toggleMetronome();
		} else if (key === "h") {
			setHints((value) => !value);
		} else if (key === "z" || key === "x") {
			shift(key === "z" ? -1 : 1);
		} else if (key === "?" || (key === "escape" && showHelp)) {
			setShowHelp((value) => !value);
		} else if (key === "enter" && practice.phase === "complete") {
			void practice.start();
		} else if (key === "n" && practice.phase === "complete" && settings.mode !== "rhythm") {
			nextRoot();
		} else if (["1", "2", "3", "4"].includes(key)) {
			update({ mode: modes[Number(key) - 1].id });
		}
	});
	const keyUp = useEffectEvent((event: KeyboardEvent) =>
		practice.noteOff(`computer:${event.code}`),
	);
	const releaseComputer = useEffectEvent(() => practice.releaseMatching("computer:"));
	useEffect(() => {
		const press = (event: KeyboardEvent) => keyDown(event);
		const release = (event: KeyboardEvent) => keyUp(event);
		const blur = () => releaseComputer();
		window.addEventListener("keydown", press);
		window.addEventListener("keyup", release);
		window.addEventListener("blur", blur);
		return () => {
			window.removeEventListener("keydown", press);
			window.removeEventListener("keyup", release);
			window.removeEventListener("blur", blur);
		};
	}, []);

	async function signIn() {
		if (!history?.authProviderId) {
			return;
		}
		try {
			const result = await authClient.signIn.social({
				provider: history.authProviderId,
				callbackURL: "/",
				errorCallbackURL: "/?signInError=1",
			});
			if (result.error) {
				throw new Error();
			}
		} catch {
			setHistoryError("SSO sign-in could not start. Try again.");
		}
	}

	async function signOut() {
		try {
			const result = await authClient.signOut();
			if (result.error) {
				throw new Error();
			}
			setUnsaved(null);
			await refresh(true);
		} catch {
			setHistoryError("Couldn’t sign out. Try again.");
		}
	}

	useEffect(() => {
		const url = new URL(window.location.href);
		if (url.searchParams.has("signInError")) {
			// oxlint-disable-next-line react/set-state-in-effect -- Read the provider callback after hydration.
			setHistoryError("SSO sign-in failed. Check the client’s callback and access settings.");
			url.searchParams.delete("signInError");
			window.history.replaceState(null, "", url);
		}
	}, []);

	const device = midi.inputs.find((input) => input.id === midi.selected);
	const notes = sequence(settings);
	const step = practice.view?.step ?? 0;
	const targets =
		practice.phase === "complete"
			? []
			: settings.mode === "chord"
				? notes
				: notes.slice(step, step + 1);

	return (
		<>
			<header className="border-b border-border bg-card">
				<div className="mx-auto flex min-h-[70px] max-w-[1490px] items-center justify-between gap-4 px-6 py-3 short-desktop:min-h-14 short-desktop:py-2 max-[680px]:flex-col max-[680px]:items-start max-[680px]:gap-2 max-[680px]:px-3.5 max-[680px]:py-2.5">
					<div className="flex shrink-0 items-center gap-3">
						<img src="/logo.png" alt="" width={40} height={40} />
						<h1 className="text-lg font-semibold tracking-tight">Piano Practice</h1>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						{device ? (
							<label className="relative flex items-center gap-2 rounded-md border border-border px-2">
								<span
									className="size-1.5 rounded-full bg-success data-[live=true]:shadow-[0_0_10px_var(--correct)]"
									data-live={practice.pressed.length > 0}
								/>
								<select
									className="min-h-8 max-w-[155px] appearance-none border-0 bg-transparent p-0 text-sm"
									aria-label="MIDI input"
									value={midi.selected}
									onChange={(event) => midi.select(event.target.value)}
								>
									{midi.inputs.map((input) => (
										<option key={input.id} value={input.id}>
											{input.name || "MIDI keyboard"}
										</option>
									))}
								</select>
								<ChevronDown size={14} />
							</label>
						) : (
							<Button
								size="sm"
								variant="outline"
								onClick={() => void midi.connect()}
								disabled={midi.status === "connecting"}
								title={
									midi.status === "unsupported"
										? "Use desktop Chrome over HTTPS or localhost, or play on-screen."
										: undefined
								}
							>
								<Cable />{" "}
								{midi.status === "connecting"
									? "Connecting…"
									: midi.status === "ready"
										? "No keyboard found"
										: midi.status === "denied"
											? "MIDI permission denied"
											: midi.status === "unsupported"
												? "MIDI unavailable"
												: "Connect piano"}
							</Button>
						)}
						<div className="flex h-[34px] items-center gap-1.5 rounded-md border border-border pr-2">
							<Button
								size="icon-sm"
								variant="ghost"
								aria-label={metro ? "Stop metronome" : "Start metronome"}
								disabled={rhythmStart !== null}
								onClick={() => void toggleMetronome()}
							>
								{metro || rhythmStart !== null ? <Square /> : <Play />}
							</Button>
							<label className="flex items-center gap-1">
								<input
									className="w-[3.4rem] border-0 p-0 font-mono text-sm font-semibold tabular-nums"
									aria-label="Tempo in beats per minute"
									type="number"
									value={tempoDraft ?? settings.bpm}
									min={30}
									max={240}
									step={1}
									onChange={(event) => {
										const bpm = event.currentTarget.valueAsNumber;
										setTempoDraft(event.currentTarget.value);
										if (Number.isInteger(bpm) && bpm >= 30 && bpm <= 240) {
											changeTempo(bpm);
										}
									}}
									onBlur={() => setTempoDraft(null)}
									onKeyDown={(event) => {
										if (event.key === "Enter") {
											event.currentTarget.blur();
										}
									}}
								/>
								<span className="text-xs text-muted-foreground">BPM</span>
							</label>
							<span className="ml-1 flex gap-0.5" aria-hidden="true">
								{[0, 1, 2, 3].map((i) => (
									<i
										className="size-1.5 rounded-full bg-muted-foreground opacity-30 data-[lit=true]:bg-brand data-[lit=true]:opacity-100"
										key={i}
										data-lit={i === beat}
									/>
								))}
							</span>
						</div>
						<Button
							variant="ghost"
							size="icon-sm"
							aria-label={light ? "Use dark theme" : "Use light theme"}
							onClick={changeTheme}
						>
							{light ? <Moon /> : <Sun />}
						</Button>
						<Button
							variant="ghost"
							size="icon-sm"
							aria-label="Keyboard shortcuts"
							aria-expanded={showHelp}
							onClick={() => setShowHelp((value) => !value)}
						>
							<CircleHelp />
						</Button>
						{history?.user ? (
							<Button
								variant="outline"
								size="sm"
								aria-label="Sign out"
								title="Sign out"
								onClick={() => void signOut()}
							>
								<LogOut />
								<span className="max-w-[120px] truncate">{history.user.name}</span>
							</Button>
						) : (
							history?.authProviderId && (
								<Button variant="outline" size="sm" onClick={() => void signIn()}>
									<LogIn /> Sign in
								</Button>
							)
						)}
					</div>
				</div>
			</header>
			<main className="mx-auto max-w-[1490px] px-6 pt-6 pb-8 short-desktop:py-2 max-[680px]:px-3 max-[680px]:pt-3 max-[680px]:pb-6">
				{showHelp && (
					<section
						className="min-w-0 rounded-xl border border-border bg-card mb-3 flex flex-wrap items-center gap-3 px-3 py-2 text-sm text-muted-foreground"
						aria-label="Keyboard shortcuts"
					>
						<strong>Keyboard shortcuts</strong>
						<span>
							<kbd>Space</kbd> Start or stop
						</span>
						<span>
							<kbd>R</kbd> Restart
						</span>
						<span>
							<kbd>M</kbd> Metronome
						</span>
						<span>
							<kbd>H</kbd> Hints
						</span>
						<span>
							<kbd>1</kbd>–<kbd>4</kbd> Exercise mode
						</span>
						<Button size="sm" variant="ghost" onClick={() => setShowHelp(false)}>
							Close
						</Button>
					</section>
				)}
				<div className="grid grid-cols-[minmax(228px,.91fr)_minmax(0,2.04fr)_minmax(231px,.91fr)] gap-4 short-desktop:gap-2.5 [grid-template-areas:'setup_stage_history'_'keyboard_keyboard_keyboard'] max-[1100px]:grid-cols-[minmax(210px,1fr)_minmax(0,2.5fr)] max-[1100px]:[grid-template-areas:'setup_stage'_'keyboard_keyboard'_'history_history'] max-[680px]:grid-cols-1 max-[680px]:gap-2.5 max-[680px]:[grid-template-areas:'setup'_'stage'_'keyboard'_'history']">
					<Setup
						settings={settings}
						active={active}
						pending={practice.pending}
						change={update}
						start={() => void practice.start()}
						stop={() => practice.stop()}
					/>
					<section
						className="min-w-0 rounded-xl border border-border bg-card [grid-area:stage] px-5 py-4 short-desktop:py-3 max-[680px]:p-3"
						aria-label="Practice"
					>
						<Tabs value={settings.mode} onValueChange={(value) => update({ mode: value as Mode })}>
							<TabsList
								className="h-10! w-full [&>button[data-active]]:bg-brand-soft [&>button[data-active]]:text-brand max-[680px]:[&_button]:gap-1 max-[680px]:[&_button]:px-1 max-[680px]:[&_svg]:w-[13px]!"
								aria-label="Exercise modes"
							>
								{modes.map(({ id, label, icon: Icon }) => (
									<TabsTrigger key={id} value={id}>
										<Icon /> {label}
									</TabsTrigger>
								))}
							</TabsList>
							<TabsContent value={settings.mode}>
								<PracticeStage
									settings={settings}
									practice={practice}
									hints={hints}
									beat={beat}
									nextRoot={nextRoot}
								/>
							</TabsContent>
						</Tabs>
					</section>
					<HistoryPanel
						history={history}
						error={historyError}
						retry={() => void (unsaved ? save(unsaved) : refresh(true))}
						signIn={() => void signIn()}
						load={update}
					/>
					<Keyboard
						octave={octave}
						shift={shift}
						target={targets}
						pressed={practice.pressed}
						selected={practice.selected}
						marked={practice.marked}
						hints={hints}
						toggleHints={() => setHints((value) => !value)}
						sound={sound}
						toggleSound={() => setSound((value) => !value)}
						onNote={screenNote}
						onRelease={practice.noteOff}
					/>
				</div>
			</main>
		</>
	);
}
