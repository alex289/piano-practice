import {
	Check,
	CheckCircle2,
	CircleAlert,
	Flag,
	Headphones,
	ListMusic,
	RotateCcw,
	Square,
	Timer,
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
import { Shortcut } from "./ui/shortcut";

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
			: settings.chordDrill !== "Single chord"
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
		<div className="flex flex-col gap-3">
			<div className="mt-2 flex flex-wrap items-start justify-between gap-2">
				<div>
					<h2 className="text-xl leading-tight font-bold tracking-tight">{titleFor(settings)}</h2>
					<p className="mt-0.5 text-sm text-muted-foreground">{detailFor(settings)}</p>
				</div>
				<div className="flex items-center gap-2">
					{settings.mode === "scale" && phase === "idle" && !practice.pending && (
						<Shortcut
							label="Toggle the whole-scale preview"
							keys="V"
							trigger={
								<Button
									size="sm"
									variant="outline"
									aria-pressed={scalePreview}
									onClick={toggleScalePreview}
								>
									{scalePreview ? "Hide scale" : "Show whole scale"}
								</Button>
							}
						/>
					)}
					{settings.mode === "lick" && canPreview && (
						<Shortcut
							label={listening ? "Stop lick preview" : "Hear the lick at this tempo"}
							keys="L"
							trigger={
								<Button size="sm" variant="outline" onClick={listen}>
									{listening ? (
										<>
											<Square /> Stop preview
										</>
									) : (
										<>
											<Headphones /> Listen
										</>
									)}
								</Button>
							}
						/>
					)}
					<span className="rounded-md border border-border px-2 py-1 whitespace-nowrap font-mono text-xs text-muted-foreground tabular-nums">
						{view ? (rhythm ? Object.keys(view.graded).length : view.step) : 0} / {total}
					</span>
				</div>
			</div>
			<div
				className="flex min-h-[168px] flex-col items-center justify-center rounded-xl border border-brand/30 bg-radial-[at_top] from-target to-card px-3 py-4 text-center data-[summary=true]:border-success/35 max-[680px]:min-h-[140px]"
				data-summary={phase === "complete"}
			>
				{phase === "complete" ? (
					<>
						<CheckCircle2 className="mb-1 text-success" size={24} />
						<span className="text-xs font-semibold tracking-widest text-brand uppercase">
							Exercise complete
						</span>
						<strong className="my-1 font-mono text-[clamp(2.7rem,5vw,4rem)] leading-[1.12] font-semibold -tracking-[.08em] tabular-nums data-[compact=true]:text-[clamp(1.65rem,3vw,2.8rem)] data-[compact=true]:-tracking-[.055em]">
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
							className="my-1 font-mono text-[clamp(2.7rem,5vw,4rem)] leading-[1.12] font-semibold -tracking-[.08em] tabular-nums data-[compact=true]:text-[clamp(1.65rem,3vw,2.8rem)] data-[compact=true]:-tracking-[.055em]"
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
											className="min-h-8 rounded border border-transparent bg-muted px-1.5 py-0.5 font-mono tabular-nums data-[current=true]:border-brand data-[current=true]:bg-brand-soft"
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
					className="relative flex min-h-10 items-center gap-1.5 overflow-auto px-px py-1 font-mono tabular-nums [scrollbar-width:thin] data-[wrap=true]:flex-wrap"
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
								className="inline-flex min-w-9 shrink-0 items-center justify-center gap-0.5 rounded-sm border border-transparent bg-muted px-2 py-1 text-xs text-muted-foreground data-[state=next]:border-brand data-[state=next]:bg-brand-soft data-[state=next]:text-brand data-[state=done]:text-success"
								data-state={next ? "next" : done ? "done" : undefined}
							>
								{done && !listening && <Check size={13} />}
								{label}
							</span>
						);
					})}
				</div>
			)}
			<div
				className="flex min-h-6 items-center gap-2 text-sm text-muted-foreground [&>svg]:shrink-0 data-[grade=correct]:text-success data-[grade=wrong]:text-destructive data-[grade=timing]:text-warning"
				role="status"
				data-grade={feedback.kind}
			>
				<Icon size={17} />{" "}
				{lickPreview.status === "unavailable"
					? "Lick preview audio is unavailable."
					: feedback.text}
			</div>
			<div className="grid grid-cols-3 gap-2 [&>div]:flex [&>div]:flex-col [&>div]:gap-1 [&>div]:rounded-md [&>div]:border [&>div]:border-border [&>div]:bg-background [&>div]:px-2.5 [&>div]:py-2 [&_span]:flex [&_span]:items-center [&_span]:gap-1 [&_span]:text-xs [&_span]:text-muted-foreground [&_strong]:font-mono [&_strong]:font-semibold [&_strong]:tabular-nums">
				<div>
					<span>Accuracy</span>
					<strong>{view && (view.correct || view.mistakes) ? `${score}%` : "—"}</strong>
				</div>
				<div>
					<span>Streak</span>
					<strong>{view?.streak ?? 0}</strong>
				</div>
				<div>
					<span>
						<Timer size={13} /> Time
					</span>
					<strong>{elapsed(elapsedMs)}</strong>
				</div>
			</div>
		</div>
	);
}
