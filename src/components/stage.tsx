import {
	Check,
	CheckCircle2,
	CircleAlert,
	Flag,
	Eye,
	EyeOff,
	Headphones,
	Lightbulb,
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
import { Badge } from "./ui/badge";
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
	const Icon =
		feedback.kind === "correct" ? Check : feedback.kind === "neutral" ? Flag : CircleAlert;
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
		<div className="flex flex-col gap-4 compact:gap-2.5 landscape-compact:gap-1.5">
			<div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 compact:items-center compact:gap-y-2.5 landscape-compact:flex-nowrap">
				<div className="relative min-w-0 compact:flex compact:w-full compact:items-center compact:justify-between compact:gap-2 compact:rounded-xl compact:border compact:border-border compact:bg-card compact:px-3 compact:py-2 landscape-compact:w-auto landscape-compact:flex-1 landscape-compact:py-1.5">
					<div className="min-w-0 flex-1">
						<div className="flex flex-wrap items-center gap-2">
							<h2 className="truncate text-xl leading-tight font-semibold tracking-tight compact:text-base">
								{practice.calibrating ? "Timing calibration" : titleFor(settings)}
							</h2>
							{queue && (
								<Badge className="relative z-10 h-6 gap-1 bg-brand-soft pr-0.5 pl-2 text-brand">
									<ListMusic />
									Queue {queue.position + 1}/{queue.total}
									{queue.skip && (
										<Button
											size="icon-xs"
											variant="ghost"
											className="size-5 rounded-full hover:bg-brand/15 hover:text-brand"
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
										className="size-5 rounded-full hover:bg-brand/15 hover:text-brand"
										aria-label="End queue"
										title="End queue"
										onClick={queue.end}
									>
										<X />
									</Button>
								</Badge>
							)}
						</div>
						{(settings.mode === "lick" || settings.timed) && !practice.calibrating && (
							<p className="mt-0.5 text-sm text-muted-foreground compact:hidden">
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
							className="hidden shrink-0 gap-1.5 px-2.5 text-muted-foreground after:absolute after:inset-0 compact:inline-flex"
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
									className="text-muted-foreground aria-pressed:bg-brand-soft aria-pressed:text-brand"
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
										className="text-muted-foreground aria-pressed:bg-brand-soft aria-pressed:text-brand"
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
										className="text-muted-foreground aria-pressed:bg-brand-soft aria-pressed:text-brand"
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
								<Kbd className="ml-1 bg-black/20 text-inherit compact:hidden dark:bg-black/25">
									Space
								</Kbd>
							</Button>
						}
					/>
				</div>
			</div>
			<div
				className="relative flex min-h-[200px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-brand/15 bg-radial-[ellipse_at_top] from-target via-card/60 to-card px-4 py-6 text-center transition-colors data-[summary=true]:border-success/25 compact:min-h-[104px] compact:rounded-xl compact:px-3 compact:py-3 landscape-compact:min-h-0 landscape-compact:flex-row landscape-compact:flex-wrap landscape-compact:gap-x-3 landscape-compact:gap-y-1 landscape-compact:py-1.5"
				data-summary={phase === "complete"}
			>
				{phase === "complete" ? (
					<>
						<CheckCircle2
							className="mb-1 text-success compact:size-5 landscape-compact:mb-0"
							size={24}
						/>
						<span className="text-xs font-semibold tracking-widest text-brand uppercase compact:text-[11px] landscape-compact:sr-only">
							{queue?.finished ? "Queue complete" : "Exercise complete"}
						</span>
						<strong className="my-1 font-mono text-[clamp(3rem,6vw,4.75rem)] leading-[1.05] font-semibold -tracking-[.08em] tabular-nums compact:my-0.5 compact:text-4xl landscape-compact:my-0 landscape-compact:text-2xl">
							{score}%
						</strong>
						<p className="mt-0.5 text-sm text-muted-foreground compact:text-xs landscape-compact:mt-0">
							{view?.correct} correct · {view?.mistakes}{" "}
							{view?.mistakes === 1 ? "mistake" : "mistakes"}
						</p>
						{view && view.insights.length > 0 && (
							<ul className="mt-2 grid gap-0.5 text-sm compact:mt-1.5 compact:text-xs landscape-compact:mt-0 landscape-compact:flex landscape-compact:gap-3">
								{view.insights.map((tip) => (
									<li key={tip} className="flex items-center justify-center gap-1.5">
										<Lightbulb className="size-3.5 shrink-0 text-warning" /> {tip}
									</li>
								))}
							</ul>
						)}
						<div className="mt-2.5 flex flex-wrap justify-center gap-2 landscape-compact:mt-0">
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
								className="mt-1.5 flex items-center gap-2 text-xs text-muted-foreground"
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
						<span className="text-xs font-semibold tracking-widest text-brand uppercase compact:text-[11px]">
							{eyebrow}
						</span>
						<strong
							className="my-1 font-mono text-[clamp(3rem,6vw,4.75rem)] leading-[1.05] font-semibold -tracking-[.08em] tabular-nums data-[compact=true]:font-sans data-[compact=true]:text-[clamp(2.25rem,4.5vw,3.5rem)] data-[compact=true]:-tracking-[.035em] compact:my-0.5 compact:text-[2.25rem] compact:data-[compact=true]:text-[1.65rem] landscape-compact:my-0 landscape-compact:text-[1.5rem] landscape-compact:data-[compact=true]:text-[1.25rem]"
							data-compact={target.length > 6}
						>
							{target}
						</strong>
						<p className="mt-0.5 text-sm text-muted-foreground compact:text-xs landscape-compact:mt-0">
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
							className="grid grid-cols-[3.3rem_1fr] items-center text-xs text-muted-foreground compact:grid-cols-[2.75rem_1fr]"
							key={bar}
						>
							<span>Bar {bar + 1}</span>
							<div className="grid grid-cols-4 gap-1">
								{Array.from({ length: 4 }, (_, beatIndex) => {
									const whole = bar * 4 + beatIndex;
									return (
										<div
											className="min-h-9 rounded-md border border-border/60 px-1.5 py-0.5 font-mono tabular-nums transition-colors data-[current=true]:border-brand/60 data-[current=true]:bg-brand-soft compact:min-h-8"
											key={whole}
											data-current={
												phase === "active" && !countingIn && Math.floor(beatPosition) === whole
											}
										>
											<span>{beatIndex + 1}</span>
											<div className="relative mt-0.5 h-3">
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
															className="absolute top-0 grid size-3 -translate-x-1/2 place-items-center text-[10px] leading-none font-bold data-[grade=correct]:text-success data-[grade=wrong]:text-destructive"
															style={{ left: `${10 + (at - whole) * 80}%` }}
															data-grade={grade}
															aria-label={
																grade === "correct" ? "hit" : grade === "wrong" ? "missed" : "beat"
															}
														>
															{grade === "correct" ? "●" : grade === "wrong" ? "✕" : "○"}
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
					className="relative -mx-2 flex min-h-10 items-center justify-center-safe gap-0.5 overflow-auto px-8 py-1 font-mono tabular-nums [mask-image:linear-gradient(90deg,transparent,#000_2rem,#000_calc(100%-2rem),transparent)] [scrollbar-width:none] data-[wrap=true]:flex-wrap compact:min-h-8 compact:px-5 compact:py-0.5 landscape-compact:min-h-7 landscape-compact:py-0"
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
								className="inline-flex min-w-9 shrink-0 flex-col items-center justify-center rounded-md px-1.5 py-1 text-xs text-muted-foreground/75 transition-colors data-[state=next]:bg-brand-soft data-[state=next]:font-semibold data-[state=next]:text-brand data-[state=next]:ring-1 data-[state=next]:ring-brand/40 data-[state=done]:text-success data-[state=late]:text-warning"
								data-state={next ? "next" : offTime ? "late" : done ? "done" : undefined}
							>
								<span className="inline-flex items-center gap-0.5">
									{done &&
										!listening &&
										(offTime ? <CircleAlert size={12} /> : <Check size={13} />)}
									{label}
								</span>
								{finger !== undefined && (
									<span
										className="text-[10px] text-muted-foreground"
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
					className="flex min-h-6 min-w-0 items-center gap-2 text-sm text-muted-foreground [&>svg]:shrink-0 data-[grade=correct]:text-success data-[grade=wrong]:text-destructive data-[grade=timing]:text-warning compact:min-h-5 compact:text-xs"
					data-grade={feedback.kind}
				>
					<Icon size={17} aria-hidden="true" className="compact:size-3.5" />{" "}
					{lickPreview.status === "unavailable"
						? "Lick preview audio is unavailable."
						: feedback.text}
				</div>
				<div className="sr-only" aria-live="polite" role="status">
					{announcement}
				</div>
				<dl className="flex items-center gap-5 text-xs text-muted-foreground [&_dd]:font-mono [&_dd]:text-sm [&_dd]:font-semibold [&_dd]:text-foreground [&_dd]:tabular-nums [&>div]:flex [&>div]:items-baseline [&>div]:gap-1.5 compact:w-full compact:justify-between compact:gap-2 compact:text-[11px] compact:[&_dd]:text-xs compact:[&>div]:gap-1 landscape-compact:w-auto landscape-compact:gap-4">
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
