import { createFileRoute } from "@tanstack/react-router";
import { createAuthClient } from "better-auth/react";
import { AudioLines, Drum, History as HistoryIcon, Music2, Piano } from "lucide-react";
import { useCallback, useEffect, useEffectEvent, useMemo, useState } from "react";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Shortcut, ShortcutProvider } from "../components/ui/shortcut";
import { AppMenu } from "../components/app-menu";
import { InstallDialog } from "../components/install-dialog";
import { MidiStatus } from "../components/midi-status";
import { PreferencesDialog } from "../components/preferences-dialog";
import { SessionDrawer, type SessionTab } from "../components/session-drawer";
import { ShortcutsDialog } from "../components/shortcuts-dialog";
import { TempoControl } from "../components/tempo-control";
import { PracticeQueue } from "../components/practice-queue";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { HistoryPanel } from "../components/history";
import { Keyboard, computerKeys, maxOctave } from "../components/keyboard";
import { Setup, SetupSheet } from "../components/setup";
import { PracticeStage, type Countdown } from "../components/stage";
import { audioContext, playNote } from "../practice/audio";
import { swingFor, type Backing } from "../practice/backing";
import { medianOffset, timedLength } from "../practice/engine";
import {
	accuracy,
	chords,
	exerciseFor,
	fingeringFor,
	fitSettings,
	isTimed,
	keyboardRanges,
	namesFor,
	pianoLow,
	rootName,
	type Mode,
	type Settings,
} from "../practice/exercises";
import { useHistory } from "../practice/use-history";
import { useMidi } from "../practice/use-midi";
import { useMonitor } from "../practice/use-monitor";
import { usePractice, type Finished } from "../practice/use-practice";
import { useLickPreview, usePracticeAudio } from "../practice/use-practice-audio";
import { nextRoot, rootsInCycle, usePreferences } from "../practice/use-preferences";
import { queueLimit, usePracticeQueue } from "../practice/use-practice-queue";
import { useWakeLock } from "../practice/use-wake-lock";
import { applyTheme, themeStorageKey } from "../pwa/theme";
import { usePwa } from "../pwa/use-pwa";

export const Route = createFileRoute("/")({ component: PianoPractice });
const authClient = createAuthClient();
const modes = [
	{ id: "scale", label: "Scales", icon: Music2 },
	{ id: "chord", label: "Chords", icon: Piano },
	{ id: "rhythm", label: "Rhythm", icon: Drum },
	{ id: "lick", label: "Licks", icon: AudioLines },
] as const;
const countdownSeconds = 3;
const octaveOf = (note: number) => Math.max(0, Math.min(maxOctave, Math.floor(note / 12) - 1));

function PianoPractice() {
	const { preferences: prefs, update: updatePrefs, setSettings } = usePreferences();
	const settings = prefs.settings;
	const range = keyboardRanges[prefs.keyboard];
	const history = useHistory({ keepLocal: prefs.localHistory });
	const [metro, setMetro] = useState(false);
	const [manualOctave, setManualOctave] = useState<number | null>(null);
	const [showScale, setShowScale] = useState(false);
	const [backingError, setBackingError] = useState("");
	const [sessionOpen, setSessionOpen] = useState(false);
	const [sessionTab, setSessionTab] = useState<SessionTab>("history");
	const [setupOpen, setSetupOpen] = useState(false);
	const [showHelp, setShowHelp] = useState(false);
	const [showPreferences, setShowPreferences] = useState(false);
	const [showInstallHelp, setShowInstallHelp] = useState(false);
	const [notice, setNotice] = useState("");
	const [cancelledRun, setCancelledRun] = useState<string | null>(null);
	const [seconds, setSeconds] = useState(countdownSeconds);
	const [light, setLight] = useState(false);
	const pwa = usePwa();
	const queue = usePracticeQueue();
	const lickPreview = useLickPreview();
	const monitor = useMonitor(prefs.monitor);
	const config = useMemo(
		() => ({ latencyMs: prefs.latencyMs, chordWindowMs: prefs.chordWindowMs }),
		[prefs.latencyMs, prefs.chordWindowMs],
	);

	useEffect(() => {
		const isLight = document.documentElement.dataset.theme === "light";
		// oxlint-disable-next-line react/set-state-in-effect -- Read the theme set by the pre-hydration script.
		setLight(isLight);
		applyTheme(isLight ? "light" : "dark");
	}, []);

	useEffect(() => {
		if (!setupOpen || typeof window.matchMedia !== "function") {
			return;
		}
		const media = window.matchMedia(
			"(max-width: 639px), (max-height: 520px) and (max-width: 1024px)",
		);
		const sync = () => {
			if (!media.matches) {
				setSetupOpen(false);
			}
		};
		sync();
		media.addEventListener("change", sync);
		return () => media.removeEventListener("change", sync);
	}, [setupOpen]);

	useEffect(() => {
		if (!notice) {
			return;
		}
		const timer = setTimeout(() => setNotice(""), 4000);
		return () => clearTimeout(timer);
	}, [notice]);

	const onFinish = useCallback(
		({ run, elapsedMs, calibrate }: Finished) => {
			if (calibrate) {
				const offset = medianOffset(run);
				if (offset === null || run.offsets.length < 4) {
					setNotice("Calibration needs a tap on each click. Try again from Preferences.");
					return;
				}
				const latencyMs = Math.max(-300, Math.min(300, prefs.latencyMs + offset));
				updatePrefs({ latencyMs });
				setNotice(`Timing adjustment set to ${latencyMs > 0 ? "+" : ""}${latencyMs} ms.`);
				return;
			}
			history.record({
				id: run.id,
				settings: run.settings,
				correct: run.correct,
				mistakes: run.mistakes,
				elapsedMs,
			});
			// The tempo ladder only climbs outside a queue, so queued tempos stay as planned.
			if (
				prefs.tempoStep &&
				queue.position === null &&
				isTimed(run.settings) &&
				accuracy(run.correct, run.mistakes) >= 90 &&
				run.settings.bpm < 240
			) {
				const bpm = Math.min(240, run.settings.bpm + prefs.tempoStep);
				setSettings((previous) => ({ ...previous, bpm }));
				setNotice(`Clean run. Tempo raised to ${bpm} BPM.`);
			}
		},
		[history, prefs.latencyMs, prefs.tempoStep, queue.position, setSettings, updatePrefs],
	);

	const practice = usePractice({ settings, range, config, feel: prefs.feel, onFinish });
	const active = practice.phase === "active";
	const view = practice.view;
	/** The settings as they will run, with octaves that fit the keyboard. */
	const fitted = useMemo(() => fitSettings(settings, range), [settings, range]);
	const runSettings = view?.settings ?? fitted;
	const planned = useMemo(
		() => exerciseFor(fitted, range, swingFor(fitted, prefs.feel)),
		[fitted, range, prefs.feel],
	);
	const maxOctaves = useMemo(
		() => fitSettings({ ...settings, octaves: 4 }, range).octaves,
		[settings, range],
	);
	const exercise = view?.exercise ?? planned;
	const step = view?.step ?? 0;
	const currentChord = exercise.kind === "chords" ? exercise.steps[step] : undefined;
	const names = useMemo(() => namesFor(runSettings), [runSettings]);
	const followDrill = exercise.kind === "chords" && runSettings.chordDrill !== "One register";
	const lowestNote =
		exercise.kind === "chords"
			? (currentChord ?? exercise.steps.at(-1))?.notes[0]
			: exercise.kind === "notes" && exercise.notes.length
				? Math.min(...exercise.notes)
				: undefined;
	const octave =
		manualOctave ??
		(lowestNote === undefined
			? 3
			: followDrill
				? Math.min(5, octaveOf(lowestNote))
				: octaveOf(lowestNote));
	const listening = lickPreview.status === "playing" || lickPreview.status === "loading";
	// A timed run keeps the feel it is graded with, even if the feel changes mid-run.
	const swing =
		active && view && timedLength(view.exercise, view.settings) !== null
			? view.swing
			: swingFor(runSettings, prefs.feel);
	const timedRun = active && view ? timedLength(view.exercise, view.settings) : null;
	const transport = usePracticeAudio({
		// An untimed run follows tempo changes. A timed run keeps the tempo it is graded at.
		settings: timedRun === null ? { ...runSettings, bpm: settings.bpm } : runSettings,
		metronome: metro && !listening,
		run: active && view ? { startAt: view.startAt, length: timedRun } : null,
		chord: currentChord
			? { root: currentChord.root, intervals: chords[currentChord.quality] }
			: null,
		backing: prefs.backing,
		volume: prefs.backingVolume / 100,
		clickVolume: prefs.clickVolume / 100,
		swing,
	});
	const nextPosition =
		queue.position !== null && queue.position + 1 < queue.items.length ? queue.position + 1 : null;
	const queueFinished =
		queue.position !== null && nextPosition === null && practice.phase === "complete";
	const scalePreview =
		showScale && settings.mode === "scale" && practice.phase === "idle" && !practice.pending;
	const anyDialogOpen = showHelp || sessionOpen || showPreferences || showInstallHelp || setupOpen;

	function startExercise(next = settings) {
		lickPreview.stop();
		setCancelledRun(null);
		void practice.start(next);
	}

	function calibrate() {
		queue.setPosition(null);
		lickPreview.stop();
		setMetro(false);
		void practice.start(
			// A fixed, moderate tempo leaves room to measure a large delay.
			{ ...settings, mode: "rhythm", pattern: "Quarter notes", bars: 2, bpm: 80 },
			{ calibrate: true },
		);
	}

	/** Runs the current exercise again, or recalibrates after a calibration run. */
	function again() {
		if (practice.calibrating) {
			calibrate();
		} else {
			startExercise();
		}
	}

	async function prepareQueueAudio() {
		try {
			await audioContext();
		} catch {
			// The timed drill reports an audio error when it starts.
		}
	}

	function startQueued(position: number) {
		const entry = queue.items[position];
		if (!entry) {
			return;
		}
		if (position === 0 && queue.items.some((item) => isTimed(item.settings))) {
			void prepareQueueAudio();
		}
		queue.setPosition(position);
		setManualOctave(null);
		setSettings(entry.settings);
		startExercise(entry.settings);
	}

	function nextInQueue() {
		if (nextPosition !== null) {
			startQueued(nextPosition);
		}
	}

	function endQueue() {
		queue.setPosition(null);
		if (active || practice.pending) {
			practice.stop("Queue ended. Press Start to practice this exercise again.");
		}
	}

	const midi = useMidi(
		(event) => {
			if (event.type === "pedal") {
				monitor.setPedal(event.down);
				return;
			}
			if (event.type === "off") {
				monitor.noteOff(event.note);
				practice.noteOff(event.source, event.time);
				return;
			}
			void monitor.noteOn(event.note, event.velocity);
			if (prefs.playToStart && !active && !practice.pending && !listening && !anyDialogOpen) {
				if (practice.phase === "complete" && nextPosition !== null) {
					nextInQueue();
				} else {
					startExercise();
				}
			}
			practice.noteOn(event.source, event.note, event.time, event.velocity);
		},
		() => {
			practice.releaseMatching("midi:");
			monitor.silence();
		},
	);
	useWakeLock(prefs.wakeLock && (active || queue.position !== null || midi.selected !== ""));

	// Count down to the next queued exercise, or to a repeat, unless the player cancels.
	const score = view ? accuracy(view.correct, view.mistakes) : 0;
	const autoAction =
		practice.phase !== "complete" ||
		practice.calibrating ||
		listening ||
		!view ||
		cancelledRun === view.id
			? null
			: queue.position !== null
				? prefs.autoAdvance &&
					nextPosition !== null &&
					(prefs.advanceThreshold === 0 || score >= prefs.advanceThreshold)
					? "advance"
					: null
				: prefs.autoRepeat
					? "repeat"
					: null;
	const runAutoAction = useEffectEvent((action: "advance" | "repeat") =>
		action === "advance" ? nextInQueue() : startExercise(),
	);
	useEffect(() => {
		if (!autoAction) {
			return;
		}
		let left = countdownSeconds;
		// oxlint-disable-next-line react/set-state-in-effect -- Reset the visible countdown for this result.
		setSeconds(left);
		const timer = setInterval(() => {
			left--;
			setSeconds(left);
			if (left <= 0) {
				clearInterval(timer);
				runAutoAction(autoAction);
			}
		}, 1000);
		return () => clearInterval(timer);
	}, [autoAction, view?.id]);
	const countdown: Countdown =
		autoAction && view
			? {
					label: autoAction === "advance" ? "Next exercise" : "Repeating",
					seconds,
					cancel: () => setCancelledRun(view.id),
				}
			: null;

	function addToQueue() {
		// Queued as requested. Each entry is fitted to the keyboard when it starts, so the queue and
		// the progress grid stay on the same exercise family.
		if (queue.add(settings)) {
			setNotice(
				`Added ${settings.mode === "rhythm" ? settings.pattern : "this exercise"} to the queue.`,
			);
			setSessionTab("queue");
		}
	}

	function addAllKeys() {
		const roots = rootsInCycle(settings.root, prefs.keyCycle);
		if (queue.add(...roots.map((root) => ({ ...settings, root })))) {
			setNotice(`Added 12 keys to the queue (${prefs.keyCycle.toLowerCase()}).`);
			setSessionTab("queue");
		}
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
			void lickPreview.play({
				settings,
				range,
				loop: prefs.loopPreview,
				countIn: true,
				backing: prefs.backing,
				backingVolume: prefs.backingVolume / 100,
				previewVolume: prefs.previewVolume / 100,
				clickVolume: prefs.clickVolume / 100,
				swing: swingFor(settings, prefs.feel),
			});
		}
	}

	async function changeBacking(style: Backing) {
		updatePrefs({ backing: style });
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
		// Timed drills lock the tempo while they run; untimed drills keep going at the new tempo.
		if (timedRun !== null) {
			return;
		}
		lickPreview.stop();
		setSettings((previous) => ({ ...previous, bpm: Math.max(30, Math.min(240, bpm)) }));
	}

	function goToNextRoot() {
		update({ root: nextRoot(settings.root, prefs.keyCycle) });
	}

	function changeTheme() {
		const next = light ? "dark" : "light";
		setLight(!light);
		applyTheme(next);
		try {
			localStorage.setItem(themeStorageKey, next);
		} catch {
			/* Session theme still applies. */
		}
	}

	function shift(delta: number) {
		practice.releaseMatching("computer:");
		practice.releaseMatching("key:");
		setManualOctave(Math.max(0, Math.min(maxOctave, octave + delta)));
	}

	async function toggleMetronome() {
		if (timedRun !== null) {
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
			setBackingError("Audio could not start. Click the page, then try again.");
		}
	}

	function screenNote(source: string, note: number) {
		if (prefs.sound) {
			void playNote(note);
		}
		if (runSettings.mode === "chord" && runSettings.chordDrill !== "Arpeggio" && active) {
			practice.toggleSelected(note);
		} else {
			practice.noteOn(source, note);
		}
	}

	const keyDown = useEffectEvent((event: KeyboardEvent) => {
		const target = event.target;
		if (
			anyDialogOpen ||
			event.repeat ||
			event.metaKey ||
			event.ctrlKey ||
			event.altKey ||
			(target instanceof HTMLElement &&
				(target.isContentEditable ||
					target.closest(
						'input, select, textarea, [role="combobox"], [role="listbox"], [role="menu"], [role="dialog"]',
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
		const index = computerKeys.indexOf(key);
		if (index >= 0 && !event.shiftKey) {
			if (!prefs.computerKeys) {
				return;
			}
			const note = (octave + 1) * 12 + index;
			if (note >= pianoLow) {
				if (prefs.sound) {
					void playNote(note);
				}
				practice.noteOn(`computer:${event.code}`, note, event.timeStamp);
			}
			return;
		}
		if (!prefs.shortcuts) {
			return;
		}
		if (event.shiftKey && key === "h") {
			updatePrefs((previous) => ({ hints: !previous.hints }));
		} else if (key === " ") {
			event.preventDefault();
			if (active) {
				practice.stop();
			} else if (!practice.pending) {
				startExercise();
			}
		} else if (key === "r" && active) {
			again();
		} else if (key === "m") {
			void toggleMetronome();
		} else if (key === "v" && settings.mode === "scale" && practice.phase === "idle") {
			toggleScalePreview();
		} else if (key === "l" && settings.mode === "lick" && !active && !practice.pending) {
			listenToLick();
		} else if (key === "z" || key === "x") {
			shift(key === "z" ? -1 : 1);
		} else if (key === "?") {
			setShowHelp(true);
		} else if (key === ",") {
			setShowPreferences(true);
		} else if (key === "enter" && practice.phase === "complete") {
			again();
		} else if (key === "n" && practice.phase === "complete") {
			if (nextPosition !== null) {
				nextInQueue();
			} else if (settings.mode !== "rhythm" && queue.position === null) {
				goToNextRoot();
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
		const provider = history.history?.authProviderId;
		if (!provider) {
			return;
		}
		try {
			const result = await authClient.signIn.social({
				provider,
				callbackURL: "/",
				errorCallbackURL: "/?signInError=1",
			});
			if (result.error) {
				throw new Error();
			}
		} catch {
			history.report("SSO sign-in could not start. Try again.");
		}
	}

	async function signOut() {
		try {
			const result = await authClient.signOut();
			if (result.error) {
				throw new Error();
			}
			await history.refresh();
		} catch {
			history.report("Couldn’t sign out. Try again.");
		}
	}

	const reportSignInError = useEffectEvent(() =>
		history.report("SSO sign-in failed. Check the client’s callback and access settings."),
	);
	useEffect(() => {
		const url = new URL(window.location.href);
		if (url.searchParams.has("signInError")) {
			reportSignInError();
			url.searchParams.delete("signInError");
			window.history.replaceState(null, "", url);
		}
	}, []);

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
	const frameNotes = useMemo(() => {
		if (scalePreview && exercise.kind === "notes") {
			return exercise.notes;
		}
		if (exercise.kind === "chords") {
			return (currentChord ?? exercise.steps[0])?.notes ?? [];
		}
		if (exercise.kind === "notes" && exercise.notes.length > 0) {
			const lowNote = Math.min(...exercise.notes);
			const highNote = Math.max(...exercise.notes);
			if (highNote - lowNote <= 14) {
				return exercise.notes;
			}
			const index = listening && lickPreview.noteIndex >= 0 ? lickPreview.noteIndex : step;
			return exercise.notes.slice(index, Math.min(exercise.notes.length, index + 3));
		}
		return [];
	}, [scalePreview, exercise, currentChord, listening, lickPreview.noteIndex, step]);
	const chordSelection =
		exercise.kind === "chords" && active && practice.selected.length > 0
			? {
					notes: practice.selected,
					onCheck: practice.checkSelected,
					onClear: practice.clearSelected,
				}
			: null;
	const fingering =
		prefs.fingering !== "Off" && exercise.kind === "notes"
			? fingeringFor(
					runSettings,
					exercise.notes,
					prefs.fingering === "Right hand" ? "right" : "left",
				)
			: null;
	const queueRunning = queue.position !== null;
	const needsAttention = Boolean(history.error) || history.unsaved.length > 0;

	return (
		<ShortcutProvider delay={350}>
			<Tabs
				value={settings.mode}
				onValueChange={(value) => update({ mode: value as Mode })}
				className="min-h-dvh gap-0"
			>
				<header className="border-b border-border pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
					<div className="mx-auto grid max-w-[1490px] grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 px-6 py-3 [grid-template-areas:'brand_tools'_'modes_modes'] max-sm:gap-y-2 max-sm:px-3 max-sm:py-2 md:grid-cols-[auto_1fr_auto] md:[grid-template-areas:'brand_modes_tools'] lg:grid-cols-[1fr_auto_1fr] landscape-compact:py-1.5">
						<div className="flex items-center gap-2.5 [grid-area:brand]">
							<img
								src="/icon-192.png"
								alt=""
								width={32}
								height={32}
								className="rounded-lg max-sm:size-7"
							/>
							<h1 className="font-semibold tracking-tight max-lg:sr-only">Piano Practice</h1>
						</div>
						<TabsList
							className="h-10! w-full [grid-area:modes] compact:h-9! md:mx-auto md:max-w-[24rem] lg:w-[26rem] lg:max-w-none [&>button]:gap-1.5 [&>button[data-active]]:bg-card [&>button[data-active]]:text-foreground [&>button[data-active]]:shadow-sm [&>button[data-active]_svg]:text-brand max-sm:[&_svg]:hidden"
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
							<MidiStatus midi={midi} live={practice.pressed.length > 0} />
							<TempoControl
								bpm={settings.bpm}
								changeTempo={changeTempo}
								metronome={metro}
								locked={timedRun !== null}
								toggleMetronome={() => void toggleMetronome()}
								beat={transport.beat}
								error={transport.error}
								backing={{
									backing: prefs.backing,
									volume: prefs.backingVolume,
									change: (style) => void changeBacking(style),
									changeVolume: (backingVolume) => updatePrefs({ backingVolume }),
									feel: prefs.feel,
									changeFeel: (feel) => updatePrefs({ feel }),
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
											needsAttention
												? "Practice history and queue (needs attention)"
												: "Practice history and queue"
										}
										onClick={() => setSessionOpen(true)}
									>
										<HistoryIcon />
										{needsAttention ? (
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
								showPreferences={() => setShowPreferences(true)}
								installApp={
									pwa.installMode === "prompt"
										? () => void pwa.install()
										: pwa.installMode === "ios"
											? () => setShowInstallHelp(true)
											: undefined
								}
								user={history.history?.user}
								canSignIn={Boolean(history.history?.authProviderId)}
								signIn={() => void signIn()}
								signOut={() => void signOut()}
							/>
						</div>
					</div>
				</header>
				<main className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col justify-center pt-6 pr-[max(1.5rem,env(safe-area-inset-right))] pb-10 pl-[max(1.5rem,env(safe-area-inset-left))] compact:justify-start compact:pt-2.5 compact:pr-[max(0.75rem,env(safe-area-inset-right))] compact:pb-2.5 compact:pl-[max(0.75rem,env(safe-area-inset-left))] landscape-compact:pt-1.5 landscape-compact:pb-1.5">
					<TabsContent
						value={settings.mode}
						className="flex flex-none flex-col gap-6 compact:gap-2.5 landscape-compact:gap-1.5"
					>
						<Setup
							settings={settings}
							maxOctaves={maxOctaves}
							change={update}
							addToQueue={addToQueue}
							addAllKeys={addAllKeys}
							queueLocked={queueRunning || queue.items.length >= queueLimit}
							allKeysLocked={queueRunning || queue.items.length + 12 > queueLimit}
						/>
						<p
							className="-my-3 min-h-5 text-center text-xs text-muted-foreground compact:my-0 compact:min-h-0 compact:data-[empty=true]:sr-only"
							data-empty={!notice}
							role="status"
						>
							{notice}
						</p>
						<PracticeStage
							settings={runSettings}
							practice={practice}
							exercise={exercise}
							names={names}
							fingering={fingering}
							hints={prefs.hints}
							beat={transport.beat}
							nextRoot={goToNextRoot}
							nextRootLabel={
								prefs.keyCycle === "Random"
									? "a random key"
									: rootName(settings, nextRoot(settings.root, prefs.keyCycle))
							}
							nextExercise={nextPosition !== null ? nextInQueue : null}
							repeat={again}
							countdown={countdown}
							scalePreview={scalePreview}
							toggleScalePreview={toggleScalePreview}
							lickPreview={lickPreview}
							listen={listenToLick}
							loopPreview={prefs.loopPreview}
							toggleLoopPreview={() =>
								updatePrefs((previous) => ({ loopPreview: !previous.loopPreview }))
							}
							start={() => startExercise()}
							restart={again}
							stop={() => practice.stop()}
							openSetup={() => setSetupOpen(true)}
							queue={
								queue.position !== null
									? {
											position: queue.position,
											total: queue.items.length,
											end: endQueue,
											skip: nextPosition !== null ? nextInQueue : null,
											finished: queueFinished,
										}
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
					frame={frameNotes}
					following={followDrill ? manualOctave === null : null}
					toggleFollow={() => setManualOctave(manualOctave === null ? octave : null)}
					pressed={practice.pressed}
					selected={practice.selected}
					marked={practice.marked}
					hints={prefs.hints}
					toggleHints={() => updatePrefs((previous) => ({ hints: !previous.hints }))}
					sound={prefs.sound}
					toggleSound={() => updatePrefs((previous) => ({ sound: !previous.sound }))}
					full={prefs.fullKeyboard}
					toggleFull={() => updatePrefs((previous) => ({ fullKeyboard: !previous.fullKeyboard }))}
					names={names}
					range={range}
					computerKeysEnabled={prefs.computerKeys}
					chordSelection={chordSelection}
					onNote={screenNote}
					onRelease={practice.noteOff}
				/>
			</Tabs>
			<SetupSheet
				open={setupOpen}
				onOpenChange={setSetupOpen}
				onStart={() => startExercise()}
				settings={settings}
				maxOctaves={maxOctaves}
				change={update}
				addToQueue={addToQueue}
				addAllKeys={addAllKeys}
				queueLocked={queueRunning || queue.items.length >= queueLimit}
				allKeysLocked={queueRunning || queue.items.length + 12 > queueLimit}
			/>
			<SessionDrawer
				open={sessionOpen}
				onOpenChange={setSessionOpen}
				tab={sessionTab}
				onTabChange={setSessionTab}
				queueCount={queue.items.length}
				history={
					<HistoryPanel
						history={history}
						settings={settings}
						range={range}
						open={sessionOpen && sessionTab === "history"}
						keepLocal={prefs.localHistory}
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
						autoAdvance={prefs.autoAdvance}
						toggleAutoAdvance={() =>
							updatePrefs((previous) => ({ autoAdvance: !previous.autoAdvance }))
						}
						threshold={prefs.advanceThreshold === 90}
						toggleThreshold={() =>
							updatePrefs((previous) => ({
								advanceThreshold: previous.advanceThreshold === 90 ? 0 : 90,
							}))
						}
						start={() => {
							startQueued(0);
							setSessionOpen(false);
						}}
						end={endQueue}
					/>
				}
			/>
			<ShortcutsDialog open={showHelp} onOpenChange={setShowHelp} />
			<InstallDialog open={showInstallHelp} onOpenChange={setShowInstallHelp} />
			<PreferencesDialog
				open={showPreferences}
				onOpenChange={setShowPreferences}
				preferences={prefs}
				update={updatePrefs}
				calibrate={calibrate}
			/>
		</ShortcutProvider>
	);
}
