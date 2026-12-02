import { ChevronLeft, ChevronRight, Lightbulb, Target, Volume2, VolumeX } from "lucide-react";
import { useMemo, type CSSProperties } from "react";
import { Button } from "./ui/button";
import { Kbd, KbdGroup } from "./ui/kbd";
import { Shortcut } from "./ui/shortcut";
import { Toggle } from "./ui/toggle";
import { noteName, pianoHigh, pianoLow, pitchClass } from "../practice/exercises";

const blackNotes = [1, 3, 6, 8, 10];
export const computerKeys = ["a", "w", "s", "e", "d", "f", "t", "g", "y", "h", "u", "j", "k"];

type Props = {
	octave: number;
	shift: (delta: number) => void;
	target: number[];
	preview: number[];
	following: boolean | null;
	toggleFollow: () => void;
	pressed: number[];
	selected: number[];
	marked: { notes: number[]; kind: "correct" | "wrong" } | null;
	hints: boolean;
	toggleHints: () => void;
	sound: boolean;
	toggleSound: () => void;
	onNote: (source: string, note: number) => void;
	onRelease: (source: string) => void;
};

export function Keyboard(props: Props) {
	const base = (props.octave + 1) * 12;
	const low = Math.max(base, pianoLow);
	const high = Math.min(base + 36, pianoHigh);
	const layout = useMemo(() => {
		let whiteKeys = 0;
		const keys = [];
		for (let note = low; note <= high; note++) {
			const black = blackNotes.includes(pitchClass(note));
			keys.push({ note, black, position: whiteKeys });
			if (!black) {
				whiteKeys++;
			}
		}
		return { keys, whiteKeys };
	}, [low, high]);
	return (
		<section className="mt-auto border-t border-border bg-card" aria-label="Practice keyboard">
			<div className="mx-auto max-w-[1490px] px-6 pt-2.5 pb-5 max-sm:px-3 max-sm:pb-3">
				<div className="mb-2 flex flex-wrap items-center justify-between gap-2">
					<p className="flex items-center gap-1.5 text-xs text-muted-foreground max-md:hidden">
						Play your MIDI piano, click, or type
						<KbdGroup>
							<Kbd>A</Kbd>–<Kbd>K</Kbd>
						</KbdGroup>
						·
						<KbdGroup>
							<Kbd>Z</Kbd>
							<Kbd>X</Kbd>
						</KbdGroup>
						shift octave
					</p>
					<div className="flex flex-wrap items-center gap-0.5 max-md:w-full max-md:justify-between">
						{props.following !== null && (
							<Shortcut
								label="Follow the target chord’s register"
								trigger={
									<Toggle
										className="h-8 gap-1.5 px-2.5 text-muted-foreground aria-pressed:bg-brand-soft aria-pressed:text-brand"
										pressed={props.following}
										onPressedChange={props.toggleFollow}
									>
										<Target /> Follow
									</Toggle>
								}
							/>
						)}
						<Shortcut
							label="Toggle note hints"
							keys="Shift+H"
							trigger={
								<Toggle
									className="h-8 gap-1.5 px-2.5 text-muted-foreground aria-pressed:bg-brand-soft aria-pressed:text-brand"
									pressed={props.hints}
									onPressedChange={props.toggleHints}
								>
									<Lightbulb /> Hints
								</Toggle>
							}
						/>
						<Toggle
							className="h-8 gap-1.5 px-2.5 text-muted-foreground aria-pressed:bg-brand-soft aria-pressed:text-brand"
							pressed={props.sound}
							onPressedChange={props.toggleSound}
						>
							{props.sound ? <Volume2 /> : <VolumeX />}
							Sound
						</Toggle>
						<div className="ml-1 flex items-center rounded-lg border border-border whitespace-nowrap font-mono text-xs text-muted-foreground tabular-nums">
							<Shortcut
								label="Lower keyboard octave"
								keys="Z"
								trigger={
									<Button
										variant="ghost"
										size="icon-sm"
										aria-label="Lower keyboard octave"
										onClick={() => props.shift(-1)}
										disabled={props.octave <= 0}
									>
										<ChevronLeft />
									</Button>
								}
							/>
							<span>
								{noteName(low)}–{noteName(high)}
							</span>
							<Shortcut
								label="Raise keyboard octave"
								keys="X"
								trigger={
									<Button
										variant="ghost"
										size="icon-sm"
										aria-label="Raise keyboard octave"
										onClick={() => props.shift(1)}
										disabled={props.octave >= 5}
									>
										<ChevronRight />
									</Button>
								}
							/>
						</div>
					</div>
				</div>
				<div className="overflow-x-auto [scrollbar-width:thin]">
					<div
						className="relative h-[clamp(123px,15vw,189px)] min-w-[660px] touch-pan-x [--white:calc(100%/var(--white-keys))] max-sm:h-[150px] max-sm:min-w-[552px]"
						style={{ "--white-keys": layout.whiteKeys } as CSSProperties}
					>
						{layout.keys.map(({ note, black, position }) => {
							const label = noteName(note);
							const pressed = props.pressed.includes(note) || props.selected.includes(note);
							const state = props.marked?.notes.includes(note)
								? props.marked.kind
								: pressed
									? "held"
									: props.hints && props.target.includes(note)
										? "target"
										: props.preview.includes(note)
											? "preview"
											: undefined;
							const source = `key:${note}`;
							return (
								<button
									key={note}
									type="button"
									className={`absolute flex touch-pan-x items-end justify-center rounded-b-md border p-0 font-mono text-[clamp(.61rem,1vw,.78rem)] transition-[background,box-shadow] duration-150 focus-visible:z-[3] motion-reduce:transition-none data-[state=target]:bg-[#ada8ff] data-[state=target]:text-[#212055] data-[state=target]:shadow-[inset_0_0_0_2px_#7166fa,0_0_12px_#7c70ff70] data-[state=preview]:bg-[#d4d1ff] data-[state=preview]:text-[#29235e] data-[state=held]:bg-[#8580ea] data-[state=held]:text-[#151139] data-[state=correct]:bg-[#7ae8b8] data-[state=correct]:text-[#09352b] data-[state=wrong]:bg-[#ff9bb1] data-[state=wrong]:text-[#49182a] data-[state]:bg-none ${
										black
											? "z-[1] left-[calc((var(--position)-.305)*var(--white))] h-[63%] w-[calc(var(--white)*.61)] border-[#10101b] bg-linear-to-b from-[#323142] to-[#161620] text-[#eeeeff] shadow-[inset_0_-6px_#0e0e19,0_3px_4px_#0005]"
											: "left-[calc(var(--position)*var(--white))] h-full w-(--white) border-[#8c8b9b] bg-linear-to-b from-[#e7e6f0] to-white text-[#44445e] shadow-[inset_0_-4px_#d6d3e2]"
									}`}
									style={{ "--position": position } as CSSProperties}
									data-state={state}
									aria-label={label}
									aria-keyshortcuts={computerKeys[note - base]?.toUpperCase()}
									aria-pressed={pressed}
									onPointerDown={(event) => {
										if (event.button !== 0) {
											return;
										}
										event.currentTarget.setPointerCapture(event.pointerId);
										props.onNote(source, note);
									}}
									onLostPointerCapture={() => props.onRelease(source)}
									onClick={(event) => {
										if (event.detail === 0) {
											props.onNote(source, note);
											props.onRelease(source);
										}
									}}
								>
									{state === "target" && (
										<span className="absolute bottom-8 size-1.5 rounded-full bg-current" />
									)}
									{((!black && (pitchClass(note) === 0 || note === low)) || state) && (
										<span className="pointer-events-none mb-2.5">{label}</span>
									)}
								</button>
							);
						})}
					</div>
				</div>
			</div>
		</section>
	);
}
