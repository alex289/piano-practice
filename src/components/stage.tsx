import { Check, CheckCircle2, CircleAlert, Flag, RotateCcw, Timer } from "lucide-react";
import { useEffect, useRef } from "react";
import {
	accuracy,
	beatsFor,
	detailFor,
	noteName,
	sequence,
	titleFor,
	type Settings,
} from "../practice/exercises";
import type { usePractice } from "../practice/use-practice";
import { elapsed } from "./history";
import { Button } from "./ui/button";

export function PracticeStage({
	settings,
	practice,
	hints,
	beat,
	nextRoot,
}: {
	settings: Settings;
	practice: ReturnType<typeof usePractice>;
	hints: boolean;
	beat: number;
	nextRoot: () => void;
}) {
	const { view, phase, clock, feedback, checkSelected, selected } = practice;
	const rhythm = settings.mode === "rhythm";
	const chord = settings.mode === "chord";
	const notes = sequence(settings);
	const beats = rhythm ? beatsFor(settings) : [];
	const elapsedMs = view ? Math.max(0, clock - view.startAt) : 0;
	const beatPosition = elapsedMs / (60_000 / settings.bpm);
	const countingIn = rhythm && phase === "active" && view && clock < view.startAt;
	const total = rhythm ? beats.length : chord ? 1 : notes.length;
	const current = rhythm
		? beats.findIndex((_, i) => !(i in (view?.graded ?? {})))
		: (view?.step ?? 0);
	const score = accuracy(view?.correct ?? 0, view?.mistakes ?? 0);
	const row = useRef<HTMLDivElement>(null);
	const activeStep = useRef<HTMLSpanElement>(null);
	useEffect(() => {
		if (!activeStep.current || !row.current || phase !== "active") {
			return;
		}
		const left =
			activeStep.current.offsetLeft +
			activeStep.current.offsetWidth / 2 -
			row.current.clientWidth / 2;
		row.current.scrollTo({ left, behavior: "auto" });
	}, [current, phase]);

	const Icon =
		feedback.kind === "correct" ? Check : feedback.kind === "neutral" ? Flag : CircleAlert;
	let target = hints && notes[current] !== undefined ? noteName(notes[current]) : "Play next note";
	if (chord) {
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
		<div className="flex flex-col gap-3 short-desktop:gap-2">
			<div className="mt-2 flex items-start short-desktop:mt-0 justify-between gap-2">
				<div>
					<h2 className="text-xl leading-tight font-bold tracking-tight">{titleFor(settings)}</h2>
					<p className="mt-0.5 text-sm text-muted-foreground">{detailFor(settings)}</p>
				</div>
				<span className="rounded-md border border-border px-2 py-1 whitespace-nowrap font-mono text-xs text-muted-foreground tabular-nums">
					{view ? (rhythm ? Object.keys(view.graded).length : view.step) : 0} / {total}
				</span>
			</div>
			<div
				className="flex min-h-[168px] flex-col items-center justify-center rounded-xl border border-brand/30 bg-radial-[at_top] from-target to-card px-3 py-4 text-center data-[summary=true]:border-success/35 short-desktop:min-h-32 short-desktop:py-2 max-[680px]:min-h-[140px]"
				data-summary={phase === "complete"}
			>
				{phase === "complete" ? (
					<>
						<CheckCircle2 className="mb-1 text-success short-desktop:hidden" size={24} />
						<span className="text-xs font-semibold tracking-widest text-brand uppercase">
							Exercise complete
						</span>
						<strong className="my-1 font-mono text-[clamp(2.7rem,5vw,4rem)] leading-[1.12] font-semibold -tracking-[.08em] tabular-nums data-[compact=true]:text-[clamp(1.65rem,3vw,2.8rem)] data-[compact=true]:-tracking-[.055em] short-desktop:text-[clamp(2.5rem,6dvh,3.5rem)] short-desktop:data-[compact=true]:text-3xl">
							{score}%
						</strong>
						<p className="mt-0.5 text-sm text-muted-foreground">
							{view?.correct} correct · {view?.mistakes}{" "}
							{view?.mistakes === 1 ? "mistake" : "mistakes"}
						</p>
						<div className="mt-2.5 flex gap-2 short-desktop:mt-1.5">
							<Button size="sm" onClick={() => void practice.start()}>
								<RotateCcw /> Again
							</Button>
							{!rhythm && (
								<Button size="sm" variant="outline" onClick={nextRoot}>
									Next root
								</Button>
							)}
						</div>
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
									: "Next note"}
						</span>
						<strong
							className="my-1 font-mono text-[clamp(2.7rem,5vw,4rem)] leading-[1.12] font-semibold -tracking-[.08em] tabular-nums data-[compact=true]:text-[clamp(1.65rem,3vw,2.8rem)] data-[compact=true]:-tracking-[.055em] short-desktop:text-[clamp(2.5rem,6dvh,3.5rem)] short-desktop:data-[compact=true]:text-3xl"
							data-compact={target.length > 6}
						>
							{target}
						</strong>
						<p className="mt-0.5 text-sm text-muted-foreground">
							{chord
								? `${detailFor(settings)}${hints ? ` · ${notes.map(noteName).join("  ")}` : ""}`
								: rhythm
									? "Play any key on the marked beats"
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
				<div
					className="grid gap-1 short-desktop:grid-cols-2 short-desktop:gap-x-3"
					aria-label="Rhythm pattern"
				>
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
											className="min-h-8 short-desktop:min-h-7 rounded border border-transparent bg-muted px-1.5 py-0.5 font-mono tabular-nums data-[current=true]:border-brand data-[current=true]:bg-brand-soft"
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
					className="relative flex min-h-10 items-center short-desktop:min-h-8 gap-1.5 overflow-auto px-px py-1 font-mono tabular-nums [scrollbar-width:thin]"
					ref={row}
					aria-label={chord ? "Chord tones" : "Note sequence"}
				>
					{notes.map((note, i) => {
						const done = chord ? phase === "complete" : i < current;
						const next = !done && (chord || i === current);
						return (
							<span
								key={i}
								ref={next && (!chord || i === 0) ? activeStep : undefined}
								className="inline-flex min-w-9 shrink-0 items-center justify-center gap-0.5 rounded-sm border border-transparent bg-muted px-2 py-1 text-xs text-muted-foreground data-[state=next]:border-brand data-[state=next]:bg-brand-soft data-[state=next]:text-brand data-[state=done]:text-success"
								data-state={done ? "done" : next ? "next" : undefined}
							>
								{done && <Check size={13} />}
								{hints || done ? noteName(note) : "•"}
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
				<Icon size={17} /> {feedback.text}
			</div>
			<div className="grid grid-cols-3 gap-2 [&>div]:flex [&>div]:flex-col [&>div]:gap-1 [&>div]:rounded-md [&>div]:border [&>div]:border-border [&>div]:bg-background [&>div]:px-2.5 [&>div]:py-2 short-desktop:[&>div]:py-1 [&_span]:flex [&_span]:items-center [&_span]:gap-1 [&_span]:text-xs [&_span]:text-muted-foreground [&_strong]:font-mono [&_strong]:font-semibold [&_strong]:tabular-nums">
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
