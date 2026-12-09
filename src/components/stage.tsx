import {
	Check,
	CircleAlert,
	Eye,
	EyeOff,
	Headphones,
	ListMusic,
	Play,
	Repeat,
	RotateCcw,
	SkipForward,
	SlidersHorizontal,
	Square,
	X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
	accuracy,
	chordSymbols,
	detailFor,
	formatSpelling,
	inversions,
	isProgression,
	namesFor,
	noteName,
	pitchClass,
	type Exercise,
	type NameTable,
	titleFor,
	type Settings,
} from "../practice/exercises";
import type { usePractice } from "../practice/use-practice";
import { elapsed } from "./history";
import { setupSummary } from "./setup";
import { Button } from "./ui/button";
import { Kbd } from "./ui/kbd";
import { Shortcut } from "./ui/shortcut";
import { Toggle } from "./ui/toggle";

/** `performance.now()` refreshed every animation frame while `running`. */
function useNow(running: boolean) {
	const [now, setNow] = useState(0);
	useEffect(() => {
		if (!running) {
			return;
		}
		let frame = requestAnimationFrame(function tick() {
			setNow(performance.now());
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	}, [running]);
	return now;
}

export type Countdown = { label: string; seconds: number; cancel: () => void } | null;

export function PracticeStage({
	settings,
	practice,
	exercise,
	names,
	fingering,
	hints,
	beat,
	nextRoot,
	nextRootLabel,
	nextExercise,
	repeat,
	countdown,
	scalePreview,
	toggleScalePreview,
	lickPreview,
	listen,
	loopPreview,
	toggleLoopPreview,
	start,
	restart,
	stop,
	openSetup,
	queue,
}: {
	settings: Settings;
	practice: ReturnType<typeof usePractice>;
	exercise: Exercise;
	names: NameTable;
	fingering: (number | undefined)[] | null;
	hints: boolean;
	beat: number;
	nextRoot: () => void;
	nextRootLabel: string;
	nextExercise: (() => void) | null;
	repeat: () => void;
	countdown: Countdown;
	scalePreview: boolean;
	toggleScalePreview: () => void;
	lickPreview: { status: "idle" | "loading" | "playing" | "unavailable"; noteIndex: number };
	listen: () => void;
	loopPreview: boolean;
	toggleLoopPreview: () => void;
	start: () => void;
	/** Restarts the active run, or recalibrates during calibration. */
	restart: () => void;
	stop: () => void;
	openSetup: () => void;
	queue: {
		position: number;
		total: number;
		end: () => void;
		skip: (() => void) | null;
		finished: boolean;
	} | null;
}) {
	const { view, phase, feedback } = practice;
	const active = phase === "active";
	const now = useNow(active);
	const clock = active ? now : 0;
	const rhythm = exercise.kind === "rhythm";
	const chord = exercise.kind === "chords";
	const notes = exercise.kind === "notes" ? exercise.notes : [];
	const timedNotes = exercise.kind === "notes" && exercise.times !== undefined;
	const beats = exercise.kind === "rhythm" ? exercise.beats : [];
	const chordSteps = exercise.kind === "chords" ? exercise.steps : [];
	const elapsedMs = !view
		? 0
		: active
			? Math.max(0, clock - view.startAt)
			: Math.max(0, (view.endAt ?? view.startAt) - view.startAt);
	const beatPosition = elapsedMs / (60_000 / settings.bpm);
	const countingIn = (rhythm || timedNotes) && active && view !== null && clock < view.startAt;
	const total = rhythm ? beats.length : chord ? chordSteps.length : notes.length;
	const completed = view?.step ?? 0;
	const current = chordSteps[completed];
	const chordNames = current ? namesFor(settings, current) : names;
	const canPreview = phase !== "active" && !practice.pending;
	const listening = lickPreview.status === "playing" || lickPreview.status === "loading";
	const previewStep = canPreview && listening ? lickPreview.noteIndex : -1;
	const focusStep = listening ? previewStep : completed;
	const showNotes = hints || scalePreview || listening;
	const score = accuracy(view?.correct ?? 0, view?.mistakes ?? 0);
	const progress = view ? (rhythm ? Object.keys(view.graded).length : view.step) : 0;
	const row = useRef<HTMLDivElement>(null);
	const activeStep = useRef<HTMLSpanElement>(null);
	useEffect(() => {
		if (!activeStep.current || !row.current || (phase !== "active" && !listening)) {
			return;
		}
		const left =
			activeStep.current.offsetLeft +
			activeStep.current.offsetWidth / 2 -
			row.current.clientWidth / 2;
		row.current.scrollTo({ left, behavior: "auto" });
	}, [focusStep, phase, listening]);

	// Announce starts, mistakes, and results, not every correct note.
	const announcement =
		phase === "complete"
			? `Exercise complete. ${score}% accuracy. ${view?.insights.join(" ") ?? ""}`
			: practice.calibrating
				? "Calibration. Tap any key on each click."
				: feedback.kind === "correct"
					? ""
					: feedback.text;

	const chordGuidance =
		current &&
		(hints
			? current.notes.map((note) => noteName(note, chordNames)).join("  ")
			: view?.exercise.kind === "chords" && view.exercise.bass === "exact"
				? `${noteName(current.notes[0], chordNames)} in the bass`
				: "");
	const FeedbackIcon =
		feedback.kind === "correct" ? Check : feedback.kind === "neutral" ? null : CircleAlert;
	let target =
		showNotes && notes[focusStep] !== undefined
			? noteName(notes[focusStep], names)
			: "Play next note";
	if (current) {
		target = `${formatSpelling(chordNames[pitchClass(current.root)])} ${current.quality}`;
	}
	if (scalePreview) {
		target = titleFor(settings);
	}
	if (countingIn) {
		target = beat >= 0 ? String(beat + 1) : "Listen";
	} else if (rhythm) {
		target =
			phase === "active"
				? `${Math.min(settings.bars, Math.floor(beatPosition / 4) + 1)} / ${settings.bars}`
				: "Ready";
	}
	const eyebrow = countingIn
		? "Count-in"
		: chord
			? "Play this chord"
			: rhythm
				? phase === "active"
					? "Current bar"
					: "Rhythm drill"
				: scalePreview
					? "Scale preview"
					: listening
						? "Lick preview"
						: "Next note";
	return (
		<div className="flex flex-col gap-4 compact:gap-2 landscape-compact:gap-1">
			<div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 compact:items-center compact:gap-y-2 landscape-compact:flex-nowrap">
				<div className="relative min-w-0 compact:flex compact:w-full compact:items-center compact:justify-between compact:gap-2 compact:rounded-xl compact:border compact:border-border compact:bg-card compact:px-3 compact:py-2 landscape-compact:w-auto landscape-compact:flex-1 landscape-compact:py-1">
					<div className="min-w-0 flex-1">
						<div className="flex flex-wrap items-center gap-3 compact:gap-2">
							<h2 className="truncate text-xl leading-tight font-medium compact:text-base">
								{practice.calibrating ? "Timing calibration" : titleFor(settings)}
							</h2>
							{queue && (
								<span className="relative z-10 inline-flex h-7 items-center gap-1 rounded-md border border-border bg-card pr-1 pl-2 font-mono text-xs text-secondary-foreground tabular-nums">
									<span>
										Queue {queue.position + 1}/{queue.total}
									</span>
									{queue.skip && (
										<Button
											size="icon-xs"
											variant="ghost"
											className="size-5 rounded-[4px] text-muted-foreground hover:bg-muted hover:text-foreground"
											aria-label="Skip to the next exercise"
											title="Skip to the next exercise"
											onClick={queue.skip}
										>
											<SkipForward />
										</Button>
									)}
									<Button
										size="icon-xs"
										variant="ghost"
										className="size-5 rounded-[4px] text-muted-foreground hover:bg-muted hover:text-foreground"
										aria-label="End queue"
										title="End queue"
										onClick={queue.end}
									>
										<X />
									</Button>
								</span>
							)}
						</div>
						{(settings.mode === "lick" || settings.timed) && !practice.calibrating && (
							<p className="mt-1 text-sm text-secondary-foreground compact:hidden">
								{detailFor(settings)}
							</p>
						)}
						{!practice.calibrating && (
							<p className="mt-0.5 hidden truncate text-xs text-muted-foreground compact:block">
								{setupSummary(settings)}
							</p>
						)}
					</div>
					{!practice.calibrating && (
						<Button
							type="button"
							variant="ghost"
							size="sm"
							className="hidden shrink-0 gap-2 px-2 text-muted-foreground after:absolute after:inset-0 compact:inline-flex"
							onClick={openSetup}
							aria-label="Exercise setup"
						>
							<SlidersHorizontal />
							<span>Setup</span>
						</Button>
					)}
				</div>
				<div className="flex items-center gap-2 max-sm:w-full landscape-compact:shrink-0">
					{settings.mode === "scale" && phase === "idle" && !practice.pending && (
						<Shortcut
							label={scalePreview ? "Hide the whole-scale preview" : "Preview the whole scale"}
							keys="V"
							trigger={
								<Toggle
									size="lg"
									className="text-muted-foreground"
									pressed={scalePreview}
									onPressedChange={toggleScalePreview}
								>
									{scalePreview ? <EyeOff /> : <Eye />}
									Preview
								</Toggle>
							}
						/>
					)}
					{settings.mode === "lick" && canPreview && (
						<>
							<Shortcut
								label="Loop the preview"
								trigger={
									<Toggle
										size="lg"
										aria-label="Loop the preview"
										className="text-muted-foreground"
										pressed={loopPreview}
										onPressedChange={toggleLoopPreview}
									>
										<Repeat />
									</Toggle>
								}
							/>
							<Shortcut
								label={listening ? "Stop lick preview" : "Hear the lick at this tempo"}
								keys="L"
								trigger={
									<Toggle
										size="lg"
										className="text-muted-foreground"
										pressed={listening}
										onPressedChange={listen}
									>
										{listening ? <Square /> : <Headphones />}
										{listening ? "Stop" : "Listen"}
									</Toggle>
								}
							/>
						</>
					)}
					{active && (
						<Shortcut
							label="Restart exercise"
							keys="R"
							trigger={
								<Button
									variant="outline"
									size="icon"
									onClick={restart}
									aria-label="Restart practice"
								>
									<RotateCcw />
								</Button>
							}
						/>
					)}
					<Shortcut
						label={active ? "Stop exercise" : "Start exercise"}
						keys="Space"
						trigger={
							<Button
								className="min-w-32 max-sm:flex-1"
								variant={active ? "outline" : "default"}
								disabled={practice.pending}
								onClick={active ? stop : start}
							>
								{active ? <Square className="fill-current" /> : <Play className="fill-current" />}
								{active ? "Stop" : practice.pending ? "Starting…" : "Start"}
								<Kbd
									className={
										active
											? "ml-1 compact:hidden"
											: "ml-1 border-white/20 bg-white/15 text-primary-foreground compact:hidden"
									}
								>
									Space
								</Kbd>
							</Button>
						}
					/>
				</div>
			</div>
			<div className="relative flex min-h-[208px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-border bg-card px-6 py-8 text-center shadow-[0_1px_2px_rgb(0_0_0/0.04)] transition-[border-color,background-color] duration-200 ease-ui dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.05)] compact:min-h-[104px] compact:rounded-xl compact:px-3 compact:py-3 landscape-compact:min-h-0 landscape-compact:flex-row landscape-compact:flex-wrap landscape-compact:gap-x-3 landscape-compact:gap-y-1 landscape-compact:py-1.5">
				{phase === "complete" ? (
					<>
						<span className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground landscape-compact:sr-only">
							<span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
							<span>{queue?.finished ? "Queue complete" : "Exercise complete"}</span>
						</span>
						<strong className="my-2 font-mono text-[clamp(3rem,6vw,4.5rem)] leading-[1.05] font-medium -tracking-[0.03em] tabular-nums compact:my-1 compact:text-4xl landscape-compact:my-0 landscape-compact:text-2xl">
							{score}%
						</strong>
						<p className="text-sm text-secondary-foreground tabular-nums compact:text-xs">
							{view?.correct} correct · {view?.mistakes}{" "}
							{view?.mistakes === 1 ? "mistake" : "mistakes"}
						</p>
						{view && view.insights.length > 0 && (
							<ul className="mt-3 grid gap-1 text-sm text-muted-foreground compact:mt-2 compact:text-xs landscape-compact:mt-0 landscape-compact:flex landscape-compact:gap-3">
								{view.insights.map((tip) => (
									<li key={tip}>{tip}</li>
								))}
							</ul>
						)}
						<div className="mt-4 flex flex-wrap justify-center gap-2 compact:mt-2 landscape-compact:mt-0">
							<Shortcut
								label="Repeat exercise"
								keys="Enter"
								trigger={
									<Button size="sm" onClick={repeat}>
										<RotateCcw /> Again
									</Button>
								}
							/>
							{nextExercise ? (
								<Shortcut
									label="Advance in the practice queue"
									keys="N"
									trigger={
										<Button size="sm" variant="outline" onClick={nextExercise}>
											<ListMusic /> Next exercise
										</Button>
									}
								/>
							) : (
								!rhythm &&
								!queue && (
									<Shortcut
										label={`Change to ${nextRootLabel}`}
										keys="N"
										trigger={
											<Button size="sm" variant="outline" onClick={nextRoot}>
												Next key
											</Button>
										}
									/>
								)
							)}
							{queue?.finished && (
								<Button size="sm" variant="outline" onClick={queue.end}>
									Done
								</Button>
							)}
						</div>
						{countdown && (
							<p
								className="mt-2 flex items-center gap-2 font-mono text-xs text-muted-foreground tabular-nums"
								role="status"
							>
								{countdown.label} in {countdown.seconds}s
								<Button size="xs" variant="ghost" onClick={countdown.cancel}>
									Cancel
								</Button>
							</p>
						)}
					</>
				) : (
					<>
						<span className="text-xs font-medium text-muted-foreground">{eyebrow}</span>
						<strong
							className="my-2 font-mono text-[clamp(3rem,6vw,4.5rem)] leading-[1.05] font-medium -tracking-[0.03em] tabular-nums data-[compact=true]:font-sans data-[compact=true]:text-[clamp(2rem,4vw,3rem)] data-[compact=true]:-tracking-[0.02em] compact:my-1 compact:text-4xl compact:data-[compact=true]:text-2xl landscape-compact:my-0 landscape-compact:text-2xl landscape-compact:data-[compact=true]:text-xl"
							data-compact={target.length > 6}
						>
							{target}
						</strong>
						<p className="text-sm text-secondary-foreground compact:text-xs">
							{practice.calibrating
								? "Tap any key exactly on each click. Your typical offset becomes the timing adjustment."
								: current
									? `${inversions[current.inversion]}${chordGuidance ? ` · ${chordGuidance}` : ""}`
									: rhythm
										? "Play any key on the marked beats"
										: scalePreview
											? "The full note sequence is shown below"
											: listening
												? "Listen to the phrasing"
												: timedNotes
													? "Play each note on its beat"
													: hints
														? "Match the highlighted key"
														: "Keyboard hints are off"}
						</p>
					</>
				)}
			</div>
			{rhythm ? (
				<div className="grid gap-1" aria-label="Rhythm pattern">
					{Array.from({ length: settings.bars }, (_, bar) => (
						<div
							className="grid grid-cols-[48px_1fr] items-center text-xs text-muted-foreground compact:grid-cols-[44px_1fr]"
							key={bar}
						>
							<span className="tabular-nums">Bar {bar + 1}</span>
							<div className="grid grid-cols-4 gap-1">
								{Array.from({ length: 4 }, (_, beatIndex) => {
									const whole = bar * 4 + beatIndex;
									return (
										<div
											className="min-h-10 rounded-lg border border-border bg-card px-2 py-1 font-mono tabular-nums transition-[border-color,background-color] duration-150 ease-ui data-[current=true]:border-primary/50 data-[current=true]:bg-brand-soft compact:min-h-8"
											key={whole}
											data-current={
												phase === "active" && !countingIn && Math.floor(beatPosition) === whole
											}
										>
											<span>{beatIndex + 1}</span>
											<div className="relative mt-1 h-3">
												{beats.map((at, i) => {
													if (at < whole || at >= whole + 1) {
														return null;
													}
													const grade =
														view?.graded[i] === true
															? "correct"
															: view?.graded[i] === false
																? "wrong"
																: undefined;
													return (
														<span
															key={i}
															className="absolute top-0 grid size-3 -translate-x-1/2 place-items-center data-[grade=correct]:text-success data-[grade=wrong]:text-destructive"
															style={{ left: `${10 + (at - whole) * 80}%` }}
															data-grade={grade}
															aria-label={
																grade === "correct" ? "hit" : grade === "wrong" ? "missed" : "beat"
															}
														>
															{grade === "wrong" ? (
																<X className="size-3" aria-hidden="true" />
															) : (
																<span
																	aria-hidden="true"
																	className={
																		grade === "correct"
																			? "size-2 rounded-full bg-current"
																			: "size-2 rounded-full border border-current"
																	}
																/>
															)}
														</span>
													);
												})}
											</div>
										</div>
									);
								})}
							</div>
						</div>
					))}
				</div>
			) : (
				<div
					className="relative -mx-2 flex min-h-10 items-center justify-center-safe gap-1 overflow-auto px-8 py-1 font-mono tabular-nums [mask-image:linear-gradient(90deg,transparent,#000_2rem,#000_calc(100%-2rem),transparent)] [scrollbar-width:none] data-[wrap=true]:flex-wrap compact:min-h-8 compact:px-4 compact:py-0.5 landscape-compact:min-h-7 landscape-compact:py-0"
					data-wrap={scalePreview}
					ref={row}
					aria-label={chord ? "Chord sequence" : "Note sequence"}
				>
					{(chord ? chordSteps : notes).map((item, index) => {
						const done = phase === "complete" || index < completed;
						const offTime = done && view?.graded[index] === false;
						const next =
							!scalePreview && (listening ? index === previewStep : !done && index === completed);
						let label = "•";
						if (typeof item !== "number") {
							const stepNames = namesFor(settings, item);
							const root = formatSpelling(stepNames[pitchClass(item.root)]);
							label =
								settings.chordDrill === "Chromatic"
									? root
									: isProgression(settings.chordDrill)
										? `${root}${chordSymbols[item.quality]}`
										: ["Root", "1st", "2nd", "3rd"][item.inversion];
							if (hints) {
								label = `${label} · ${noteName(item.notes[0], stepNames)}`;
							}
						} else if (showNotes || done) {
							label = noteName(item, names);
						}
						const finger = typeof item === "number" && hints ? fingering?.[index] : undefined;
						return (
							<span
								key={index}
								ref={next ? activeStep : undefined}
								className="inline-flex min-w-9 shrink-0 flex-col items-center justify-center rounded-md px-2 py-1 text-xs text-muted-foreground transition-[color,background-color] duration-150 ease-ui data-[state=next]:bg-brand-soft data-[state=next]:font-medium data-[state=next]:text-brand data-[state=next]:ring-1 data-[state=next]:ring-primary/40 data-[state=done]:text-success data-[state=late]:text-warning"
								data-state={next ? "next" : offTime ? "late" : done ? "done" : undefined}
							>
								<span className="inline-flex items-center gap-1">
									{done &&
										!listening &&
										(offTime ? <CircleAlert className="size-3" /> : <Check className="size-3" />)}
									{label}
								</span>
								{finger !== undefined && (
									<span
										className="text-[11px] leading-tight text-muted-foreground"
										aria-label={`finger ${finger}`}
									>
										{finger}
									</span>
								)}
							</span>
						);
					})}
				</div>
			)}
			<div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 compact:gap-x-3 compact:gap-y-1">
				<div
					className="flex min-h-6 min-w-0 items-center gap-2 text-sm text-secondary-foreground [&>svg]:size-4 [&>svg]:shrink-0 data-[grade=correct]:text-success data-[grade=wrong]:text-destructive data-[grade=timing]:text-warning compact:min-h-5 compact:text-xs compact:[&>svg]:size-3.5"
					data-grade={feedback.kind}
				>
					{FeedbackIcon && <FeedbackIcon aria-hidden="true" />}
					{lickPreview.status === "unavailable"
						? "Lick preview audio is unavailable"
						: feedback.text}
				</div>
				<div className="sr-only" aria-live="polite" role="status">
					{announcement}
				</div>
				<dl className="flex items-center gap-6 text-xs text-muted-foreground [&_dd]:font-mono [&_dd]:text-sm [&_dd]:font-medium [&_dd]:text-foreground [&_dd]:tabular-nums [&>div]:flex [&>div]:items-baseline [&>div]:gap-2 compact:w-full compact:justify-between compact:gap-2 compact:text-xs compact:[&_dd]:text-xs compact:[&>div]:gap-1 landscape-compact:w-auto landscape-compact:gap-4">
					<div>
						<dt>Progress</dt>
						<dd>
							{progress}/{total}
						</dd>
					</div>
					<div>
						<dt>Accuracy</dt>
						<dd>{view && (view.correct || view.mistakes) ? `${score}%` : "—"}</dd>
					</div>
					<div>
						<dt>Streak</dt>
						<dd>{view?.streak ?? 0}</dd>
					</div>
					<div>
						<dt>Time</dt>
						<dd>{elapsed(elapsedMs)}</dd>
					</div>
				</dl>
			</div>
		</div>
	);
}
