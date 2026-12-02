import {
	Check,
	CheckCircle2,
	CircleAlert,
	Flag,
	Eye,
	EyeOff,
	Headphones,
	ListMusic,
	Play,
	RotateCcw,
	Square,
	X,
} from "lucide-react";
import { useEffect, useRef } from "react";
import {
	accuracy,
	detailFor,
	noteName,
	inversions,
	pitchClass,
	roots,
	type Exercise,
	titleFor,
	type Settings,
} from "../practice/exercises";
import type { usePractice } from "../practice/use-practice";
import { elapsed } from "./history";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Kbd } from "./ui/kbd";
import { Shortcut } from "./ui/shortcut";
import { Toggle } from "./ui/toggle";

export function PracticeStage({
	settings,
	practice,
	exercise,
	hints,
	beat,
	nextRoot,
	nextExercise,
	repeat,
	autoAdvance,
	scalePreview,
	toggleScalePreview,
	lickPreview,
	listen,
	start,
	stop,
	queue,
}: {
	settings: Settings;
	practice: ReturnType<typeof usePractice>;
	exercise: Exercise;
	hints: boolean;
	beat: number;
	nextRoot: () => void;
	nextExercise: (() => void) | null;
	repeat: () => void;
	autoAdvance: boolean;
	scalePreview: boolean;
	toggleScalePreview: () => void;
	lickPreview: { status: "idle" | "loading" | "playing" | "unavailable"; noteIndex: number };
	listen: () => void;
	start: () => void;
	stop: () => void;
	queue: { position: number; total: number; end: () => void } | null;
}) {
	const { view, phase, clock, feedback, checkSelected, selected } = practice;
	const rhythm = exercise.kind === "rhythm";
	const chord = exercise.kind === "chords";
	const notes = exercise.kind === "notes" ? exercise.notes : [];
	const beats = exercise.kind === "rhythm" ? exercise.beats : [];
	const chordSteps = exercise.kind === "chords" ? exercise.steps : [];
	const elapsedMs = view ? Math.max(0, clock - view.startAt) : 0;
	const beatPosition = elapsedMs / (60_000 / settings.bpm);
	const countingIn = rhythm && phase === "active" && view && clock < view.startAt;
	const total = rhythm ? beats.length : chord ? chordSteps.length : notes.length;
	const completed = view?.step ?? 0;
	const current = chordSteps[completed];
	const canPreview = phase !== "active" && !practice.pending;
	const listening = lickPreview.status === "playing" || lickPreview.status === "loading";
	const previewStep = canPreview && listening ? lickPreview.noteIndex : -1;
	const focusStep = listening ? previewStep : completed;
	const showNotes = hints || scalePreview || listening;
	const score = accuracy(view?.correct ?? 0, view?.mistakes ?? 0);
	const active = phase === "active";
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

	const chordGuidance =
		current &&
		(hints
			? current.notes.map(noteName).join("  ")
			: settings.chordDrill !== "One register"
				? `${noteName(current.notes[0])} in the bass`
				: "");
	const Icon =
		feedback.kind === "correct" ? Check : feedback.kind === "neutral" ? Flag : CircleAlert;
	let target =
		showNotes && notes[focusStep] !== undefined ? noteName(notes[focusStep]) : "Play next note";
	if (current) {
		target = `${roots[pitchClass(current.root)]} ${settings.chord}`;
	}
	if (scalePreview) {
		target = titleFor(settings);
	}

	if (rhythm) {
		target = countingIn
			? beat >= 0
				? String(beat + 1)
				: "Listen"
			: phase === "active"
				? `${Math.min(settings.bars, Math.floor(beatPosition / 4) + 1)} / ${settings.bars}`
				: "Ready";
	}
	return (
		<div className="flex flex-col gap-4">
			<div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
				<div className="min-w-0">
					<div className="flex flex-wrap items-center gap-2">
						<h2 className="text-xl leading-tight font-semibold tracking-tight">
							{titleFor(settings)}
						</h2>
						{queue && (
							<Badge className="h-6 gap-1 bg-brand-soft pr-0.5 pl-2 text-brand">
								<ListMusic />
								Queue {queue.position + 1}/{queue.total}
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
					{settings.mode === "lick" && (
						<p className="mt-0.5 text-sm text-muted-foreground">{detailFor(settings)}</p>
					)}
				</div>
				<div className="flex items-center gap-2 max-sm:w-full">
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
					)}
					{active && (
						<Shortcut
							label="Restart exercise"
							keys="R"
							trigger={
								<Button variant="outline" size="icon" onClick={start} aria-label="Restart practice">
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
								<Kbd className="ml-1 bg-black/20 text-inherit max-sm:hidden dark:bg-black/25">
									Space
								</Kbd>
							</Button>
						}
					/>
				</div>
			</div>
			<div
				className="relative flex min-h-[200px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-brand/15 bg-radial-[ellipse_at_top] from-target via-card/60 to-card px-4 py-6 text-center transition-colors data-[summary=true]:border-success/25 max-sm:min-h-[160px]"
				data-summary={phase === "complete"}
			>
				{phase === "complete" ? (
					<>
						<CheckCircle2 className="mb-1 text-success" size={24} />
						<span className="text-xs font-semibold tracking-widest text-brand uppercase">
							Exercise complete
						</span>
						<strong className="my-1 font-mono text-[clamp(3rem,6vw,4.75rem)] leading-[1.05] font-semibold -tracking-[.08em] tabular-nums data-[compact=true]:font-sans data-[compact=true]:text-[clamp(2.25rem,4.5vw,3.5rem)] data-[compact=true]:-tracking-[.035em]">
							{score}%
						</strong>
						<p className="mt-0.5 text-sm text-muted-foreground">
							{view?.correct} correct · {view?.mistakes}{" "}
							{view?.mistakes === 1 ? "mistake" : "mistakes"}
						</p>
						<div className="mt-2.5 flex flex-wrap justify-center gap-2">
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
								!rhythm && (
									<Shortcut
										label="Change to the next root"
										keys="N"
										trigger={
											<Button size="sm" variant="outline" onClick={nextRoot}>
												Next root
											</Button>
										}
									/>
								)
							)}
						</div>
						{autoAdvance && nextExercise && (
							<p className="mt-1.5 text-xs text-muted-foreground">Advancing in a moment…</p>
						)}
					</>
				) : (
					<>
						<span className="text-xs font-semibold tracking-widest text-brand uppercase">
							{chord
								? "Play this chord"
								: rhythm
									? countingIn
										? "Count-in"
										: phase === "active"
											? "Current bar"
											: "Rhythm drill"
									: scalePreview
										? "Scale preview"
										: listening
											? "Lick preview"
											: "Next note"}
						</span>
						<strong
							className="my-1 font-mono text-[clamp(3rem,6vw,4.75rem)] leading-[1.05] font-semibold -tracking-[.08em] tabular-nums data-[compact=true]:font-sans data-[compact=true]:text-[clamp(2.25rem,4.5vw,3.5rem)] data-[compact=true]:-tracking-[.035em]"
							data-compact={target.length > 6}
						>
							{target}
						</strong>
						<p className="mt-0.5 text-sm text-muted-foreground">
							{current
								? `${inversions[current.inversion]}${chordGuidance ? ` · ${chordGuidance}` : ""}`
								: rhythm
									? "Play any key on the marked beats"
									: scalePreview
										? "The full note sequence is shown below"
										: listening
											? "Listen to the phrasing"
											: hints
												? "Match the highlighted key"
												: "Keyboard hints are off"}
						</p>
						{chord && phase === "active" && selected.length > 0 && (
							<Button className="mt-2.5" size="sm" onClick={checkSelected}>
								Check chord ({selected.length})
							</Button>
						)}
					</>
				)}
			</div>
			{rhythm ? (
				<div className="grid gap-1" aria-label="Rhythm pattern">
					{Array.from({ length: settings.bars }, (_, bar) => (
						<div
							className="grid grid-cols-[3.3rem_1fr] items-center text-xs text-muted-foreground"
							key={bar}
						>
							<span>Bar {bar + 1}</span>
							<div className="grid grid-cols-4 gap-1">
								{Array.from({ length: 4 }, (_, beatIndex) => {
									const whole = bar * 4 + beatIndex;
									return (
										<div
											className="min-h-9 rounded-md border border-border/60 px-1.5 py-0.5 font-mono tabular-nums transition-colors data-[current=true]:border-brand/60 data-[current=true]:bg-brand-soft"
											key={whole}
											data-current={
												phase === "active" && !countingIn && Math.floor(beatPosition) === whole
											}
										>
											<span>{beatIndex + 1}</span>
											<div className="relative mt-0.5">
												{beats.map(
													(at, i) =>
														at >= whole &&
														at < whole + 1 && (
															<span
																key={i}
																className="absolute size-1.5 rounded-full bg-current data-[grade=correct]:text-success data-[grade=wrong]:text-destructive data-[grade=timing]:text-warning"
																style={{ left: `${10 + (at - whole) * 80}%` }}
																data-grade={
																	view?.graded[i] === true
																		? "correct"
																		: view?.graded[i] === false
																			? "wrong"
																			: undefined
																}
															/>
														),
												)}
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
					className="relative -mx-2 flex min-h-10 items-center justify-center-safe gap-0.5 overflow-auto px-8 py-1 font-mono tabular-nums [mask-image:linear-gradient(90deg,transparent,#000_2rem,#000_calc(100%-2rem),transparent)] [scrollbar-width:none] data-[wrap=true]:flex-wrap"
					data-wrap={scalePreview}
					ref={row}
					aria-label={chord ? "Chord sequence" : "Note sequence"}
				>
					{(chord ? chordSteps : notes).map((item, index) => {
						const done = phase === "complete" || index < completed;
						const next =
							!scalePreview && (listening ? index === previewStep : !done && index === completed);
						let label = "•";
						if (typeof item !== "number") {
							const root = roots[pitchClass(item.root)];
							label =
								settings.chordDrill === "Chromatic"
									? root
									: ["Root", "1st", "2nd", "3rd"][item.inversion];
							if (hints) {
								label = `${label} · ${noteName(item.notes[0])}`;
							}
						} else if (showNotes || done) {
							label = noteName(item);
						}
						return (
							<span
								key={index}
								ref={next ? activeStep : undefined}
								className="inline-flex min-w-9 shrink-0 items-center justify-center gap-0.5 rounded-md px-1.5 py-1 text-xs text-muted-foreground/75 transition-colors data-[state=next]:bg-brand-soft data-[state=next]:font-semibold data-[state=next]:text-brand data-[state=next]:ring-1 data-[state=next]:ring-brand/40 data-[state=done]:text-success"
								data-state={next ? "next" : done ? "done" : undefined}
							>
								{done && !listening && <Check size={13} />}
								{label}
							</span>
						);
					})}
				</div>
			)}
			<div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
				<div
					className="flex min-h-6 min-w-0 items-center gap-2 text-sm text-muted-foreground [&>svg]:shrink-0 data-[grade=correct]:text-success data-[grade=wrong]:text-destructive data-[grade=timing]:text-warning"
					role="status"
					data-grade={feedback.kind}
				>
					<Icon size={17} />{" "}
					{lickPreview.status === "unavailable"
						? "Lick preview audio is unavailable."
						: feedback.text}
				</div>
				<dl className="flex items-center gap-5 text-xs text-muted-foreground [&_dd]:font-mono [&_dd]:text-sm [&_dd]:font-semibold [&_dd]:text-foreground [&_dd]:tabular-nums [&>div]:flex [&>div]:items-baseline [&>div]:gap-1.5">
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
