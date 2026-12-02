import { createFileRoute } from "@tanstack/react-router";
import { createAuthClient } from "better-auth/react";
import { AudioLines, Cable, Drum, History as HistoryIcon, Music2, Piano } from "lucide-react";
import { useCallback, useEffect, useEffectEvent, useMemo, useState } from "react";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "../components/ui/select";
import { Shortcut, ShortcutProvider } from "../components/ui/shortcut";
import { AppMenu } from "../components/app-menu";
import { SessionDrawer, type SessionTab } from "../components/session-drawer";
import { ShortcutsDialog } from "../components/shortcuts-dialog";
import { TempoControl } from "../components/tempo-control";
import { PracticeQueue } from "../components/practice-queue";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { HistoryPanel } from "../components/history";
import { Keyboard, computerKeys } from "../components/keyboard";
import { Setup } from "../components/setup";
import { PracticeStage } from "../components/stage";
import { audioContext, playNote } from "../practice/audio";
import { defaults, exerciseFor, pianoLow, type Mode, type Settings } from "../practice/exercises";
import type { AttemptInput, History } from "../practice/history";
import { useMidi } from "../practice/use-midi";
import { usePractice } from "../practice/use-practice";
import { useLickPreview, usePracticeAudio } from "../practice/use-practice-audio";
import { queueLimit, usePracticeQueue } from "../practice/use-practice-queue";
import type { Backing } from "../practice/backing";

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
	const [hints, setHints] = useState(true);
	const [sound, setSound] = useState(true);
	const [manualOctave, setManualOctave] = useState<number | null>(null);
	const [showScale, setShowScale] = useState(false);
	const [backing, setBacking] = useState<Backing>("Off");
	const [backingVolume, setBackingVolume] = useState(65);
	const [backingError, setBackingError] = useState("");
	const [sessionOpen, setSessionOpen] = useState(false);
	const [sessionTab, setSessionTab] = useState<SessionTab>("history");
	const [autoAdvance, setAutoAdvance] = useState(false);
	const queue = usePracticeQueue();
	const lickPreview = useLickPreview();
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
	const planned = useMemo(() => exerciseFor(settings), [settings]);
	const exercise = practice.view?.exercise ?? planned;
	const step = practice.view?.step ?? 0;
	const currentChord = exercise.kind === "chords" ? exercise.steps[step] : undefined;
	const rangeDrill = exercise.kind === "chords" && settings.chordDrill !== "One register";
	const bass =
		exercise.kind === "chords"
			? (currentChord ?? exercise.steps[exercise.steps.length - 1]).notes[0]
			: 48;
	const octave = manualOctave ?? (rangeDrill ? Math.min(5, Math.floor(bass / 12) - 1) : 3);
	const rhythmRunning = settings.mode === "rhythm" && active;
	const listening = lickPreview.status === "playing" || lickPreview.status === "loading";
	const beat = usePracticeAudio({
		settings,
		metronome: metro && !listening,
		runStart: active ? (practice.view?.startAt ?? null) : null,
		chordRoot: currentChord?.root ?? settings.root,
		backing,
		volume: backingVolume / 100,
	});
	const nextPosition =
		queue.position !== null && queue.position + 1 < queue.items.length ? queue.position + 1 : null;
	const scalePreview =
		showScale && settings.mode === "scale" && practice.phase === "idle" && !practice.pending;

	function startExercise(next = settings) {
		lickPreview.stop();
		void practice.start(next);
	}

	async function prepareQueueAudio() {
		try {
			await audioContext();
		} catch {
			// The rhythm drill reports an audio error when it starts.
		}
	}

	function startQueued(position: number) {
		const entry = queue.items[position];
		if (!entry) {
			return;
		}
		if (position === 0 && queue.items.some((item) => item.settings.mode === "rhythm")) {
			void prepareQueueAudio();
		}
		queue.setPosition(position);
		setManualOctave(null);
		setSettings(entry.settings);
		startExercise(entry.settings);
	}

	function nextInQueue() {
		if (nextPosition !== null && practice.phase === "complete") {
			startQueued(nextPosition);
		}
	}

	function endQueue() {
		queue.setPosition(null);
		if (active || practice.pending) {
			practice.stop("Queue ended. Press Start to practice this exercise again.");
		}
	}

	const advance = useEffectEvent(nextInQueue);
	useEffect(() => {
		if (!autoAdvance || nextPosition === null || practice.phase !== "complete" || listening) {
			return;
		}
		const timer = setTimeout(() => advance(), 3000);
		return () => clearTimeout(timer);
	}, [autoAdvance, nextPosition, practice.phase, practice.view?.id, listening]);

	function addToQueue() {
		queue.add(settings);
		setSessionTab("queue");
	}

	function toggleScalePreview() {
		if (!showScale) {
			setManualOctave(null);
		}
		setShowScale(!showScale);
	}

	function listenToLick() {
		if (listening) {
			lickPreview.stop();
		} else {
			void lickPreview.play(settings);
		}
	}

	async function changeBacking(style: Backing) {
		setBacking(style);
		setBackingError("");
		if (style !== "Off") {
			try {
				await audioContext();
			} catch {
				setBackingError("Backing audio is unavailable in this browser.");
			}
		}
	}

	function update(value: Partial<Settings>) {
		if (Object.entries(value).every(([key, next]) => settings[key as keyof Settings] === next)) {
			return;
		}
		const wasQueued = queue.position !== null;
		const changedMode = value.mode !== undefined && value.mode !== settings.mode;
		if (changedMode) {
			setManualOctave(null);
		}
		queue.setPosition(null);
		lickPreview.stop();
		practice.stop(
			wasQueued
				? "Queue ended. Settings changed."
				: active
					? "Settings changed. Press Start."
					: undefined,
		);
		setSettings((previous) => ({ ...previous, ...value }));
	}

	function changeTempo(bpm: number) {
		const value = Math.max(30, Math.min(240, bpm));
		if (settings.mode === "rhythm") {
			update({ bpm: value });
		} else {
			lickPreview.stop();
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
		setManualOctave(Math.max(0, Math.min(5, octave + delta)));
	}

	async function toggleMetronome() {
		if (rhythmRunning) {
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
				(target.isContentEditable ||
					target.closest(
						'input, select, textarea, [role="combobox"], [role="listbox"], [role="menu"]',
					)))
		) {
			return;
		}
		const key = event.key.toLowerCase();
		if (
			(key === " " || key === "enter") &&
			target instanceof HTMLElement &&
			target.closest('button, summary, a, [role="tab"], [role="checkbox"]')
		) {
			return;
		}
		if (event.shiftKey && key === "h") {
			setHints((value) => !value);
			return;
		}
		const index = computerKeys.indexOf(key);
		if (index >= 0) {
			const note = (octave + 1) * 12 + index;
			if (note >= pianoLow) {
				if (sound) {
					void playNote(note);
				}
				practice.noteOn(`computer:${event.code}`, note, event.timeStamp);
			}
		} else if (key === " ") {
			event.preventDefault();
			if (active) {
				practice.stop();
			} else if (!practice.pending) {
				startExercise();
			}
		} else if (key === "r" && active) {
			startExercise();
		} else if (key === "m") {
			void toggleMetronome();
		} else if (key === "v" && settings.mode === "scale" && practice.phase === "idle") {
			toggleScalePreview();
		} else if (key === "l" && settings.mode === "lick" && !active && !practice.pending) {
			listenToLick();
		} else if (key === "z" || key === "x") {
			shift(key === "z" ? -1 : 1);
		} else if (key === "?") {
			setShowHelp((value) => !value);
		} else if (key === "enter" && practice.phase === "complete") {
			startExercise();
		} else if (key === "n" && practice.phase === "complete") {
			if (nextPosition !== null) {
				nextInQueue();
			} else if (settings.mode !== "rhythm") {
				nextRoot();
			}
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
	const targets =
		practice.phase === "complete" || scalePreview || listening
			? []
			: exercise.kind === "chords"
				? (currentChord?.notes ?? [])
				: exercise.kind === "notes"
					? exercise.notes.slice(step, step + 1)
					: [];
	let preview: number[] = [];
	if (exercise.kind === "notes") {
		if (scalePreview) {
			preview = exercise.notes;
		} else if (listening && lickPreview.noteIndex >= 0) {
			preview = exercise.notes.slice(lickPreview.noteIndex, lickPreview.noteIndex + 1);
		}
	}

	const queueRunning = queue.position !== null;
	const midiLabel =
		midi.status === "connecting"
			? "Connecting…"
			: midi.status === "ready"
				? "No keyboard found"
				: midi.status === "denied"
					? "MIDI permission denied"
					: midi.status === "unsupported"
						? "MIDI unavailable"
						: "Connect piano";

	return (
		<ShortcutProvider delay={350}>
			<Tabs
				value={settings.mode}
				onValueChange={(value) => update({ mode: value as Mode })}
				className="min-h-dvh gap-0"
			>
				<header className="border-b border-border">
					<div className="mx-auto grid max-w-[1490px] grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 px-6 py-3 [grid-template-areas:'brand_tools'_'modes_modes'] max-sm:px-3 lg:grid-cols-[1fr_auto_1fr] lg:[grid-template-areas:'brand_modes_tools']">
						<div className="flex items-center gap-2.5 [grid-area:brand]">
							<img src="/logo.png" alt="" width={32} height={32} className="rounded-lg" />
							<h1 className="font-semibold tracking-tight max-sm:sr-only">Piano Practice</h1>
						</div>
						<TabsList
							className="h-10! w-full [grid-area:modes] lg:w-[26rem] [&>button]:gap-1.5 [&>button[data-active]]:bg-card [&>button[data-active]]:text-foreground [&>button[data-active]]:shadow-sm [&>button[data-active]_svg]:text-brand max-sm:[&_svg]:hidden"
							aria-label="Exercise modes"
						>
							{modes.map(({ id, label, icon: Icon }, index) => (
								<Shortcut
									key={id}
									label={label}
									keys={String(index + 1)}
									trigger={
										<TabsTrigger value={id}>
											<Icon /> {label}
										</TabsTrigger>
									}
								/>
							))}
						</TabsList>
						<div className="flex items-center justify-end gap-1.5 [grid-area:tools]">
							{device ? (
								<Select
									items={midi.inputs.map((input) => ({
										value: input.id,
										label: input.name || "MIDI keyboard",
									}))}
									value={midi.selected}
									onValueChange={(id) => {
										if (id !== null) {
											midi.select(id);
										}
									}}
								>
									<SelectTrigger
										aria-label="MIDI input"
										className="max-w-[200px] gap-2 bg-card data-[size=default]:h-9 dark:bg-card dark:hover:bg-muted max-md:max-w-[120px]"
									>
										<span
											className="size-2 shrink-0 rounded-full bg-success shadow-[0_0_0_3px_color-mix(in_srgb,var(--correct)_20%,transparent)] data-[live=true]:shadow-[0_0_10px_var(--correct)]"
											data-live={practice.pressed.length > 0}
										/>
										<SelectValue className="truncate" />
									</SelectTrigger>
									<SelectContent align="end" alignItemWithTrigger={false} className="min-w-52">
										{midi.inputs.map((input) => (
											<SelectItem key={input.id} value={input.id}>
												{input.name || "MIDI keyboard"}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							) : (
								<Shortcut
									label={
										midi.status === "unsupported"
											? "Use desktop Chrome over HTTPS or localhost, or play on-screen."
											: "Connect a MIDI keyboard"
									}
									trigger={
										<Button
											size="sm"
											variant="ghost"
											className="h-9 text-muted-foreground"
											onClick={() => void midi.connect()}
											disabled={midi.status === "connecting"}
											aria-label={midiLabel}
										>
											<Cable />
											<span className="max-xl:sr-only">{midiLabel}</span>
										</Button>
									}
								/>
							)}
							<TempoControl
								bpm={settings.bpm}
								changeTempo={changeTempo}
								metronome={metro}
								locked={rhythmRunning}
								toggleMetronome={() => void toggleMetronome()}
								beat={beat}
								backing={{
									backing,
									volume: backingVolume,
									change: (style) => void changeBacking(style),
									changeVolume: setBackingVolume,
									error: backingError,
								}}
							/>
							<Shortcut
								label="Practice history and queue"
								trigger={
									<Button
										size="icon-sm"
										variant="ghost"
										className="relative size-9 text-muted-foreground"
										aria-label={
											historyError
												? "Practice history and queue (needs attention)"
												: "Practice history and queue"
										}
										onClick={() => setSessionOpen(true)}
									>
										<HistoryIcon />
										{historyError ? (
											<span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-warning ring-2 ring-background" />
										) : (
											queue.items.length > 0 && (
												<Badge className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 font-mono text-[10px] tabular-nums">
													{queue.items.length}
												</Badge>
											)
										)}
									</Button>
								}
							/>
							<AppMenu
								light={light}
								toggleTheme={changeTheme}
								showShortcuts={() => setShowHelp(true)}
								user={history?.user}
								canSignIn={Boolean(history?.authProviderId)}
								signIn={() => void signIn()}
								signOut={() => void signOut()}
							/>
						</div>
					</div>
				</header>
				<main className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col justify-center px-6 pt-6 pb-10 max-sm:px-3 max-sm:pt-4 max-sm:pb-5">
					<TabsContent value={settings.mode} className="flex flex-none flex-col gap-6 max-sm:gap-4">
						<Setup
							settings={settings}
							change={update}
							addToQueue={addToQueue}
							queueLocked={queueRunning || queue.items.length >= queueLimit}
						/>
						<PracticeStage
							settings={settings}
							practice={practice}
							exercise={exercise}
							hints={hints}
							beat={beat}
							nextRoot={nextRoot}
							nextExercise={nextPosition !== null ? nextInQueue : null}
							repeat={() => startExercise()}
							autoAdvance={autoAdvance && !listening}
							scalePreview={scalePreview}
							toggleScalePreview={toggleScalePreview}
							lickPreview={lickPreview}
							listen={listenToLick}
							start={() => startExercise()}
							stop={() => practice.stop()}
							queue={
								queue.position !== null
									? { position: queue.position, total: queue.items.length, end: endQueue }
									: null
							}
						/>
					</TabsContent>
				</main>
				<Keyboard
					octave={octave}
					shift={shift}
					target={targets}
					preview={preview}
					following={rangeDrill ? manualOctave === null : null}
					toggleFollow={() => setManualOctave(manualOctave === null ? octave : null)}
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
			</Tabs>
			<SessionDrawer
				open={sessionOpen}
				onOpenChange={setSessionOpen}
				tab={sessionTab}
				onTabChange={setSessionTab}
				queueCount={queue.items.length}
				history={
					<HistoryPanel
						history={history}
						error={historyError}
						retry={() => void (unsaved ? save(unsaved) : refresh(true))}
						signIn={() => void signIn()}
						load={(next) => {
							update(next);
							setSessionOpen(false);
						}}
					/>
				}
				queue={
					<PracticeQueue
						queue={queue}
						busy={active || practice.pending}
						complete={practice.phase === "complete"}
						autoAdvance={autoAdvance}
						toggleAutoAdvance={() => setAutoAdvance((value) => !value)}
						start={() => {
							startQueued(0);
							setSessionOpen(false);
						}}
						end={endQueue}
					/>
				}
			/>
			<ShortcutsDialog open={showHelp} onOpenChange={setShowHelp} />
		</ShortcutProvider>
	);
}
