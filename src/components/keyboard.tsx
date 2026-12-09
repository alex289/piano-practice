import {
	Check,
	ChevronLeft,
	ChevronRight,
	Lightbulb,
	Maximize2,
	Target,
	Volume2,
	VolumeX,
	X,
} from "lucide-react";
import { useMemo, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Button } from "./ui/button";
import { Kbd, KbdGroup } from "./ui/kbd";
import { Shortcut } from "./ui/shortcut";
import { Toggle } from "./ui/toggle";
import {
	noteName,
	pianoHigh,
	pianoLow,
	pitchClass,
	type NameTable,
	type Range,
} from "../practice/exercises";

const blackNotes = [1, 3, 6, 8, 10];
export const computerKeys = ["a", "w", "s", "e", "d", "f", "t", "g", "y", "h", "u", "j", "k"];
/** The highest octave the computer keys can start on: C7, so they reach C8. */
export const maxOctave = 7;
const span = 36;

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
	full: boolean;
	toggleFull: () => void;
	names: NameTable;
	range: Range;
	computerKeysEnabled: boolean;
	onNote: (source: string, note: number) => void;
	onRelease: (source: string) => void;
};

/** The visible keys: three octaves around the computer-key octave, or the whole piano. */
export function visibleRange(octave: number, full: boolean): Range {
	if (full) {
		return { low: pianoLow, high: pianoHigh };
	}
	const low = Math.max(pianoLow, Math.min((octave + 1) * 12, pianoHigh - span));
	return { low, high: Math.min(low + span, pianoHigh) };
}

export function Keyboard(props: Props) {
	const base = (props.octave + 1) * 12;
	const { low, high } = visibleRange(props.octave, props.full);
	const [focusNote, setFocusNote] = useState<number | null>(null);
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
	const tabStop =
		focusNote !== null && focusNote >= low && focusNote <= high
			? focusNote
			: (props.target.find((note) => note >= low && note <= high) ??
				Math.min(Math.max(60, low), high));
	const below = props.pressed.filter((note) => note < low);
	const above = props.pressed.filter((note) => note > high);

	function moveFocus(event: KeyboardEvent<HTMLButtonElement>, note: number) {
		const next =
			event.key === "ArrowLeft"
				? note - 1
				: event.key === "ArrowRight"
					? note + 1
					: event.key === "Home"
						? low
						: event.key === "End"
							? high
							: null;
		if (next === null) {
			return;
		}
		event.preventDefault();
		const clamped = Math.max(low, Math.min(high, next));
		setFocusNote(clamped);
		event.currentTarget.parentElement
			?.querySelector<HTMLButtonElement>(`[data-note="${clamped}"]`)
			?.focus();
	}

	return (
		<section className="mt-auto border-t border-border bg-card" aria-label="Practice keyboard">
			<div className="mx-auto max-w-[1440px] px-6 py-4 max-sm:px-4 max-sm:py-3">
				<div className="mb-3 flex flex-wrap items-center justify-between gap-2">
					<p className="flex items-center gap-2 text-xs text-muted-foreground max-md:hidden">
						{props.computerKeysEnabled ? (
							<>
								Play your MIDI piano, click, or type
								<KbdGroup>
									<Kbd>A</Kbd>–<Kbd>K</Kbd>
								</KbdGroup>
								<span className="font-mono tabular-nums">
									({noteName(base, props.names)}–{noteName(base + 12, props.names)})
								</span>
								·
								<KbdGroup>
									<Kbd>Z</Kbd>
									<Kbd>X</Kbd>
								</KbdGroup>
								shift octave
							</>
						) : (
							"Play your MIDI piano or click the keys. Use the arrow keys to move between keys."
						)}
					</p>
					<div className="flex flex-wrap items-center gap-1 max-md:w-full max-md:justify-between">
						{props.following !== null && (
							<Shortcut
								label="Follow the target chord’s register"
								trigger={
									<Toggle
										className="h-8 gap-2 px-3 text-muted-foreground aria-pressed:bg-muted aria-pressed:text-foreground"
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
									className="h-8 gap-2 px-3 text-muted-foreground aria-pressed:bg-muted aria-pressed:text-foreground"
									pressed={props.hints}
									onPressedChange={props.toggleHints}
								>
									<Lightbulb /> Hints
								</Toggle>
							}
						/>
						<Toggle
							className="h-8 gap-2 px-3 text-muted-foreground aria-pressed:bg-muted aria-pressed:text-foreground"
							pressed={props.sound}
							onPressedChange={props.toggleSound}
						>
							{props.sound ? <Volume2 /> : <VolumeX />}
							Sound
						</Toggle>
						<Shortcut
							label="Show all 88 keys"
							trigger={
								<Toggle
									className="h-8 gap-2 px-3 text-muted-foreground aria-pressed:bg-muted aria-pressed:text-foreground"
									pressed={props.full}
									onPressedChange={props.toggleFull}
								>
									<Maximize2 /> 88 keys
								</Toggle>
							}
						/>
						<div className="flex h-8 items-center gap-1 rounded-lg border border-input bg-background px-1 whitespace-nowrap font-mono text-xs text-secondary-foreground tabular-nums md:ml-2 dark:bg-(--surface-deep)">
							<Shortcut
								label="Lower keyboard octave"
								keys="Z"
								trigger={
									<Button
										variant="ghost"
										size="icon-xs"
										aria-label="Lower keyboard octave"
										onClick={() => props.shift(-1)}
										disabled={props.octave <= 0}
									>
										<ChevronLeft />
									</Button>
								}
							/>
							<span className="px-1">
								{noteName(low, props.names)}–{noteName(high, props.names)}
							</span>
							<Shortcut
								label="Raise keyboard octave"
								keys="X"
								trigger={
									<Button
										variant="ghost"
										size="icon-xs"
										aria-label="Raise keyboard octave"
										onClick={() => props.shift(1)}
										disabled={props.octave >= maxOctave}
									>
										<ChevronRight />
									</Button>
								}
							/>
						</div>
					</div>
				</div>
				<div className="relative overflow-hidden rounded-xl border border-input bg-(--keybed-bg) p-1 pt-2">
					{below.length > 0 && (
						<span className="absolute top-2 left-2 z-[4] inline-flex items-center gap-1 rounded-md bg-primary px-2 py-1 font-mono text-xs text-primary-foreground tabular-nums">
							<ChevronLeft className="size-3" aria-hidden="true" />
							{below.map((note) => noteName(note, props.names)).join(" ")}
						</span>
					)}
					{above.length > 0 && (
						<span className="absolute top-2 right-2 z-[4] inline-flex items-center gap-1 rounded-md bg-primary px-2 py-1 font-mono text-xs text-primary-foreground tabular-nums">
							{above.map((note) => noteName(note, props.names)).join(" ")}
							<ChevronRight className="size-3" aria-hidden="true" />
						</span>
					)}
					<div className="relative overflow-x-auto rounded-lg [scrollbar-width:thin] before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:z-[2] before:h-0.5 before:bg-(--keybed-felt)">
						<div
							role="group"
							aria-label={`Piano keys ${noteName(low, props.names)} to ${noteName(high, props.names)}`}
							className="relative h-[clamp(128px,15vw,192px)] min-w-[672px] touch-pan-x [--white:calc(100%/var(--white-keys))] data-[full=true]:min-w-[1312px] max-sm:h-[152px] max-sm:min-w-[560px]"
							data-full={props.full}
							style={{ "--white-keys": layout.whiteKeys } as CSSProperties}
						>
							{layout.keys.map(({ note, black, position }) => {
								const label = noteName(note, props.names);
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
								const shortcut =
									props.computerKeysEnabled && note >= base
										? computerKeys[note - base]?.toUpperCase()
										: undefined;
								const outside = note < props.range.low || note > props.range.high;
								const description =
									state === "target"
										? `${label}, play next`
										: state === "correct"
											? `${label}, correct`
											: state === "wrong"
												? `${label}, wrong`
												: label;
								return (
									<button
										key={note}
										type="button"
										data-note={note}
										tabIndex={note === tabStop ? 0 : -1}
										className={`absolute flex touch-pan-x flex-col items-center justify-end rounded-b-md border p-0 font-mono text-[clamp(0.6875rem,0.9vw,0.75rem)] transition-[background-color,box-shadow,opacity,transform] duration-150 ease-ui focus-visible:z-[3] data-[outside=true]:opacity-40 motion-reduce:transition-none data-[state=target]:bg-(--key-target) data-[state=target]:text-(--key-target-ink) data-[state=target]:shadow-[inset_0_0_0_2px_var(--key-target-ring)] data-[state=preview]:bg-(--key-preview) data-[state=preview]:text-(--key-preview-ink) data-[state=held]:translate-y-px data-[state=held]:bg-(--key-held) data-[state=held]:text-(--key-held-ink) data-[state=correct]:bg-(--key-correct) data-[state=correct]:text-(--key-correct-ink) data-[state=wrong]:bg-(--key-wrong) data-[state=wrong]:text-(--key-wrong-ink) data-[state]:bg-none ${
											black
												? "z-[1] left-[calc((var(--position)-.305)*var(--white))] h-[62%] w-[calc(var(--white)*.61)] border-(--key-black-edge) bg-linear-to-b from-(--key-black-from) to-(--key-black-to) text-(--key-black-ink) shadow-[inset_0_-5px_0_var(--key-black-edge),0_2px_3px_rgb(0_0_0/0.35)]"
												: "left-[calc(var(--position)*var(--white))] h-full w-(--white) border-(--key-white-edge) bg-linear-to-b from-(--key-white-from) to-(--key-white-to) text-(--key-white-ink) shadow-[inset_0_-3px_0_var(--key-white-shadow)]"
										}`}
										style={{ "--position": position } as CSSProperties}
										data-state={state}
										data-outside={outside}
										aria-label={description}
										aria-keyshortcuts={shortcut}
										aria-pressed={pressed}
										onFocus={() => setFocusNote(note)}
										onKeyDown={(event) => moveFocus(event, note)}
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
											<span aria-hidden="true" className="mb-1 size-1.5 rounded-full bg-current" />
										)}
										{(state === "correct" || state === "wrong") &&
											(state === "correct" ? (
												<Check aria-hidden="true" className="mb-1 size-3 shrink-0" />
											) : (
												<X aria-hidden="true" className="mb-1 size-3 shrink-0" />
											))}
										{((!black && (pitchClass(note) === 0 || note === low)) || state) && (
											<span aria-hidden="true" className="pointer-events-none mb-2">
												{label}
											</span>
										)}
									</button>
								);
							})}
						</div>
					</div>
				</div>
			</div>
		</section>
	);
}
