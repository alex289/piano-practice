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
import {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	type CSSProperties,
	type KeyboardEvent,
	type PointerEvent,
} from "react";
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

export type ChordSelection = {
	notes: number[];
	onCheck: () => void;
	onClear: () => void;
};

type Props = {
	octave: number;
	shift: (delta: number) => void;
	target: number[];
	preview: number[];
	/** Notes the keyboard should keep framed when horizontally scrollable. */
	frame: number[];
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
	chordSelection: ChordSelection | null;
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

type ScrollMetrics = { left: number; client: number; total: number };
const emptyScroll: ScrollMetrics = { left: 0, client: 0, total: 0 };

export function Keyboard(props: Props) {
	const base = (props.octave + 1) * 12;
	const { low, high } = visibleRange(props.octave, props.full);
	const [focusNote, setFocusNote] = useState<number | null>(null);
	const [scroll, setScroll] = useState<ScrollMetrics>(emptyScroll);
	const scrollerRef = useRef<HTMLDivElement>(null);
	const railRef = useRef<HTMLDivElement>(null);
	const dragRef = useRef<{ offset: number } | null>(null);
	const prevRangeRef = useRef<{ low: number; high: number } | null>(null);

	const layout = useMemo(() => {
		let whiteKeys = 0;
		const keys: { note: number; black: boolean; position: number }[] = [];
		const whites: number[] = [];
		const byNote = new Map<number, { black: boolean; position: number }>();
		for (let note = low; note <= high; note++) {
			const black = blackNotes.includes(pitchClass(note));
			const entry = { note, black, position: whiteKeys };
			keys.push(entry);
			byNote.set(note, { black, position: whiteKeys });
			if (!black) {
				whites.push(note);
				whiteKeys++;
			}
		}
		return { keys, whites, byNote, whiteKeys };
	}, [low, high]);

	const syncScroll = useCallback(() => {
		const element = scrollerRef.current;
		if (!element) {
			return;
		}
		const left = element.scrollLeft;
		const client = element.clientWidth;
		const total = element.scrollWidth;
		setScroll((previous) =>
			Math.abs(previous.left - left) < 1 && previous.client === client && previous.total === total
				? previous
				: { left, client, total },
		);
	}, []);

	useEffect(() => {
		const element = scrollerRef.current;
		if (!element) {
			return;
		}
		syncScroll();
		if (typeof ResizeObserver === "undefined") {
			window.addEventListener("resize", syncScroll);
			return () => window.removeEventListener("resize", syncScroll);
		}
		const observer = new ResizeObserver(syncScroll);
		observer.observe(element);
		if (element.firstElementChild) {
			observer.observe(element.firstElementChild);
		}
		return () => observer.disconnect();
	}, [syncScroll, low, high, props.full]);

	const frameKey = props.frame.join(",");
	useEffect(() => {
		const scroller = scrollerRef.current;
		if (!scroller || scroller.scrollWidth <= scroller.clientWidth + 2 || !layout.whiteKeys) {
			prevRangeRef.current = { low, high };
			return;
		}
		const visible = props.frame.filter((note) => note >= low && note <= high);
		const rangeChanged =
			prevRangeRef.current === null ||
			prevRangeRef.current.low !== low ||
			prevRangeRef.current.high !== high;
		prevRangeRef.current = { low, high };
		if (!visible.length) {
			return;
		}
		const whiteWidth = scroller.scrollWidth / layout.whiteKeys;
		let minLeft = Infinity;
		let maxRight = -Infinity;
		for (const note of visible) {
			const entry = layout.byNote.get(note);
			if (!entry) {
				continue;
			}
			const leftPx = (entry.black ? entry.position - 0.305 : entry.position) * whiteWidth;
			const rightPx = (entry.black ? entry.position + 0.305 : entry.position + 1) * whiteWidth;
			minLeft = Math.min(minLeft, leftPx);
			maxRight = Math.max(maxRight, rightPx);
		}
		if (!Number.isFinite(minLeft)) {
			return;
		}
		const maxScroll = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
		const spanPx = maxRight - minLeft;
		let nextLeft: number;
		if (spanPx <= scroller.clientWidth) {
			const margin = Math.min(whiteWidth * 0.5, (scroller.clientWidth - spanPx) / 2);
			const alreadyVisible =
				!rangeChanged &&
				minLeft >= scroller.scrollLeft + margin &&
				maxRight <= scroller.scrollLeft + scroller.clientWidth - margin;
			if (alreadyVisible) {
				return;
			}
			nextLeft = (minLeft + maxRight) / 2 - scroller.clientWidth / 2;
		} else {
			nextLeft = minLeft - whiteWidth * 0.25;
		}
		const clamped = Math.max(0, Math.min(maxScroll, nextLeft));
		if (Math.abs(clamped - scroller.scrollLeft) < 2) {
			return;
		}
		const reduced =
			typeof window.matchMedia === "function" &&
			window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		scroller.scrollTo({ left: clamped, behavior: rangeChanged || reduced ? "auto" : "smooth" });
		// Re-read scroll metrics right away when jumping synchronously.
		if (rangeChanged || reduced) {
			syncScroll();
		}
		// `frameKey` tracks changes to `props.frame`.
		// oxlint-disable-next-line react-hooks/exhaustive-deps
	}, [frameKey, low, high, layout, scroll.client, scroll.total, syncScroll]);

	const tabStop =
		focusNote !== null && focusNote >= low && focusNote <= high
			? focusNote
			: (props.target.find((note) => note >= low && note <= high) ??
				Math.min(Math.max(60, low), high));
	const below = props.pressed.filter((note) => note < low);
	const above = props.pressed.filter((note) => note > high);
	const maxScroll = Math.max(0, scroll.total - scroll.client);
	const overflowing = maxScroll > 2;

	const visibleLabel = useMemo(() => {
		if (!overflowing || !scroll.total || !layout.whites.length) {
			return `${noteName(low, props.names)}–${noteName(high, props.names)}`;
		}
		const whiteWidth = scroll.total / layout.whiteKeys;
		const firstIndex = Math.max(
			0,
			Math.min(layout.whites.length - 1, Math.floor((scroll.left + 4) / whiteWidth)),
		);
		const lastIndex = Math.max(
			firstIndex,
			Math.min(
				layout.whites.length - 1,
				Math.ceil((scroll.left + scroll.client - 4) / whiteWidth) - 1,
			),
		);
		return `${noteName(layout.whites[firstIndex], props.names)}–${noteName(layout.whites[lastIndex], props.names)}`;
	}, [overflowing, scroll, layout, low, high, props.names]);

	const canShiftLower = props.full ? scroll.left > 2 : props.octave > 0 || scroll.left > 2;
	const canShiftHigher = props.full
		? scroll.left < maxScroll - 2
		: props.octave < maxOctave || scroll.left < maxScroll - 2;

	function panOrShift(delta: number) {
		const scroller = scrollerRef.current;
		if (!overflowing || !scroller || !layout.whiteKeys) {
			props.shift(delta);
			return;
		}
		const stepPx = (scroll.total / layout.whiteKeys) * 7;
		if (delta < 0) {
			if (scroller.scrollLeft > 4) {
				scroller.scrollTo({ left: Math.max(0, scroller.scrollLeft - stepPx), behavior: "smooth" });
			} else if (!props.full && props.octave > 0) {
				props.shift(-1);
			}
		} else if (scroller.scrollLeft < maxScroll - 4) {
			scroller.scrollTo({
				left: Math.min(maxScroll, scroller.scrollLeft + stepPx),
				behavior: "smooth",
			});
		} else if (!props.full && props.octave < maxOctave) {
			props.shift(1);
		}
	}

	const thumbLeftPct = scroll.total > 0 ? (scroll.left / scroll.total) * 100 : 0;
	const thumbWidthPct =
		scroll.total > 0 ? Math.min(100, (scroll.client / scroll.total) * 100) : 100;

	function scrubTo(clientX: number, offset: number) {
		const rail = railRef.current;
		const scroller = scrollerRef.current;
		if (!rail || !scroller || !scroll.total) {
			return;
		}
		const rect = rail.getBoundingClientRect();
		if (!rect.width) {
			return;
		}
		const fraction = (clientX - rect.left) / rect.width;
		const nextLeft = Math.max(0, Math.min(maxScroll, (fraction - offset) * scroll.total));
		scroller.scrollLeft = nextLeft;
		syncScroll();
	}

	function onRailPointerDown(event: PointerEvent<HTMLDivElement>) {
		if (event.pointerType === "mouse" && event.button !== 0) {
			return;
		}
		const rail = railRef.current;
		if (!rail || !scroll.total) {
			return;
		}
		const rect = rail.getBoundingClientRect();
		const fraction = (event.clientX - rect.left) / rect.width;
		const thumbStart = scroll.left / scroll.total;
		const thumbSpan = scroll.client / scroll.total;
		const insideThumb = fraction >= thumbStart && fraction <= thumbStart + thumbSpan;
		const offset = insideThumb ? fraction - thumbStart : thumbSpan / 2;
		dragRef.current = { offset };
		try {
			event.currentTarget.setPointerCapture(event.pointerId);
		} catch {
			// Synthetic pointer events may not have an active pointer to capture.
		}
		scrubTo(event.clientX, offset);
	}

	function onRailPointerMove(event: PointerEvent<HTMLDivElement>) {
		if (!dragRef.current) {
			return;
		}
		scrubTo(event.clientX, dragRef.current.offset);
	}

	function onRailPointerEnd() {
		dragRef.current = null;
	}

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

	const railMarkers = useMemo(() => {
		if (!overflowing || !layout.whiteKeys) {
			return [];
		}
		const markers: { note: number; leftPct: number; kind: "target" | "preview" | "pressed" }[] = [];
		const seen = new Set<number>();
		const pushNotes = (list: number[], kind: "target" | "preview" | "pressed") => {
			for (const note of list) {
				if (seen.has(note)) {
					continue;
				}
				const entry = layout.byNote.get(note);
				if (!entry) {
					continue;
				}
				seen.add(note);
				const center = entry.black ? entry.position : entry.position + 0.5;
				markers.push({ note, leftPct: (center / layout.whiteKeys) * 100, kind });
			}
		};
		if (props.hints) {
			pushNotes(props.target, "target");
		}
		pushNotes(props.preview, "preview");
		pushNotes(props.pressed, "pressed");
		return markers;
	}, [overflowing, layout, props.hints, props.target, props.preview, props.pressed]);

	const octaveTicks = useMemo(() => {
		if (!overflowing || !layout.whiteKeys) {
			return [];
		}
		return layout.keys
			.filter((entry) => !entry.black && pitchClass(entry.note) === 0 && entry.position > 0)
			.map((entry) => ({
				note: entry.note,
				leftPct: (entry.position / layout.whiteKeys) * 100,
			}));
	}, [overflowing, layout]);

	const sortedSelected = useMemo(
		() => (props.chordSelection ? [...props.chordSelection.notes].sort((a, b) => a - b) : []),
		[props.chordSelection],
	);

	return (
		<section
			className="mt-auto border-t border-border bg-card pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
			aria-label="Practice keyboard"
		>
			<div className="mx-auto max-w-[1440px] px-6 py-4 max-sm:px-0 max-sm:pt-1.5 max-sm:pb-1 landscape-compact:py-1">
				<div className="mb-3 flex min-h-8 items-center justify-between gap-2 max-sm:mb-1.5 max-sm:px-3 landscape-compact:mb-1">
					{props.chordSelection ? (
						<div className="flex w-full items-center justify-between gap-2">
							<div className="flex min-w-0 items-center gap-2">
								<Button
									size="icon-sm"
									variant="ghost"
									className="shrink-0 text-muted-foreground"
									aria-label="Clear selected notes"
									onClick={props.chordSelection.onClear}
								>
									<X />
								</Button>
								<span className="truncate font-mono text-xs text-secondary-foreground tabular-nums">
									{sortedSelected.map((note) => noteName(note, props.names)).join(" · ")}
								</span>
							</div>
							<Button size="sm" className="shrink-0" onClick={props.chordSelection.onCheck}>
								<Check /> Check chord ({props.chordSelection.notes.length})
							</Button>
						</div>
					) : (
						<>
							<p className="flex items-center gap-2 text-xs text-muted-foreground max-md:hidden landscape-compact:hidden">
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
							<div className="flex items-center gap-1 max-md:w-full max-md:justify-between landscape-compact:w-full landscape-compact:justify-between">
								<div className="flex items-center gap-1">
									{props.following !== null && (
										<Shortcut
											label="Follow the target chord’s register"
											trigger={
												<Toggle
													className="h-8 gap-2 px-3 text-muted-foreground max-sm:gap-1 max-sm:px-2 max-sm:text-xs"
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
												className="h-8 gap-2 px-3 text-muted-foreground max-sm:gap-1 max-sm:px-2 max-sm:text-xs"
												pressed={props.hints}
												onPressedChange={props.toggleHints}
											>
												<Lightbulb /> Hints
											</Toggle>
										}
									/>
									<Toggle
										className="h-8 gap-2 px-3 text-muted-foreground max-sm:gap-1 max-sm:px-2 max-sm:text-xs"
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
												className="h-8 gap-2 px-3 text-muted-foreground max-sm:hidden"
												pressed={props.full}
												onPressedChange={props.toggleFull}
											>
												<Maximize2 /> 88 keys
											</Toggle>
										}
									/>
								</div>
								<div className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-input bg-background px-1 whitespace-nowrap font-mono text-xs text-secondary-foreground tabular-nums md:ml-2 dark:bg-(--surface-deep)">
									<Shortcut
										label="Lower keyboard octave"
										keys="Z"
										trigger={
											<Button
												variant="ghost"
												size="icon-xs"
												aria-label="Lower keyboard octave"
												onClick={() => panOrShift(-1)}
												disabled={!canShiftLower}
											>
												<ChevronLeft />
											</Button>
										}
									/>
									<span className="px-1 max-sm:px-0.5 max-sm:text-[11px]">{visibleLabel}</span>
									<Shortcut
										label="Raise keyboard octave"
										keys="X"
										trigger={
											<Button
												variant="ghost"
												size="icon-xs"
												aria-label="Raise keyboard octave"
												onClick={() => panOrShift(1)}
												disabled={!canShiftHigher}
											>
												<ChevronRight />
											</Button>
										}
									/>
								</div>
							</div>
						</>
					)}
				</div>
				{overflowing && (
					<div className="mb-2 px-0 max-sm:mb-1 max-sm:px-3 landscape-compact:mb-1">
						<div
							ref={railRef}
							role="slider"
							aria-label="Scroll keyboard range"
							aria-valuemin={0}
							aria-valuemax={Math.round(maxScroll)}
							aria-valuenow={Math.round(scroll.left)}
							aria-valuetext={visibleLabel}
							tabIndex={-1}
							className="relative flex h-5 cursor-ew-resize touch-none items-center select-none"
							onPointerDown={onRailPointerDown}
							onPointerMove={onRailPointerMove}
							onPointerUp={onRailPointerEnd}
							onPointerCancel={onRailPointerEnd}
							onLostPointerCapture={onRailPointerEnd}
						>
							<div className="relative h-2 w-full overflow-hidden rounded-md border border-border bg-background dark:bg-(--surface-deep)">
								{octaveTicks.map((tick) => (
									<span
										key={tick.note}
										aria-hidden="true"
										className="pointer-events-none absolute inset-y-0 w-px bg-border"
										style={{ left: `${tick.leftPct}%` }}
									/>
								))}
								{railMarkers.map((marker) => (
									<span
										key={marker.note}
										aria-hidden="true"
										className="pointer-events-none absolute top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full data-[kind=pressed]:bg-foreground data-[kind=preview]:bg-brand/75 data-[kind=target]:bg-primary"
										data-kind={marker.kind}
										style={{ left: `${marker.leftPct}%` }}
									/>
								))}
								<div
									aria-hidden="true"
									className="pointer-events-none absolute inset-y-0 rounded-[4px] border border-primary/50 bg-brand-soft"
									style={{ left: `${thumbLeftPct}%`, width: `${thumbWidthPct}%` }}
								/>
							</div>
						</div>
					</div>
				)}
				<div className="relative overflow-hidden rounded-xl border border-input bg-(--keybed-bg) p-1 pt-2 max-sm:rounded-none max-sm:border-x-0 max-sm:border-b-0 max-sm:p-0 landscape-compact:p-0.5">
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
					<div
						ref={scrollerRef}
						onScroll={syncScroll}
						className="overflow-x-auto rounded-lg [scrollbar-width:none] max-sm:rounded-none [&::-webkit-scrollbar]:hidden sm:[scrollbar-width:thin] sm:[&::-webkit-scrollbar]:auto"
					>
						<div
							role="group"
							aria-label={`Piano keys ${noteName(low, props.names)} to ${noteName(high, props.names)}`}
							className="relative h-[clamp(128px,15vw,192px)] min-w-[672px] [--white:calc(100%/var(--white-keys))] before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:z-[2] before:h-0.5 before:bg-(--keybed-felt) data-[full=true]:min-w-[1312px] max-sm:h-[clamp(144px,23dvh,188px)] max-sm:min-w-[calc(var(--white-keys)*clamp(42px,11.5vw,50px))] max-sm:data-[full=true]:min-w-[calc(var(--white-keys)*42px)] landscape-compact:h-[clamp(108px,30dvh,148px)]"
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
										className={`absolute flex touch-none flex-col items-center justify-end rounded-b-md border p-0 font-mono text-[clamp(0.6875rem,0.9vw,0.75rem)] transition-[background-color,box-shadow,opacity,transform] duration-150 ease-ui select-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] focus-visible:z-[3] data-[outside=true]:opacity-40 motion-reduce:transition-none data-[state=target]:bg-(--key-target) data-[state=target]:text-(--key-target-ink) data-[state=target]:shadow-[inset_0_0_0_2px_var(--key-target-ring)] data-[state=preview]:bg-(--key-preview) data-[state=preview]:text-(--key-preview-ink) data-[state=preview]:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--key-target-ring)_45%,transparent)] data-[state=held]:translate-y-px data-[state=held]:bg-(--key-held) data-[state=held]:text-(--key-held-ink) data-[state=correct]:bg-(--key-correct) data-[state=correct]:text-(--key-correct-ink) data-[state=wrong]:bg-(--key-wrong) data-[state=wrong]:text-(--key-wrong-ink) data-[state]:bg-none max-sm:text-[11px] ${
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
											if (event.pointerType === "mouse" && event.button !== 0) {
												return;
											}
											try {
												event.currentTarget.setPointerCapture(event.pointerId);
											} catch {
												// Synthetic pointer events may not have an active pointer to capture.
											}
											props.onNote(source, note);
										}}
										onPointerUp={() => props.onRelease(source)}
										onPointerCancel={() => props.onRelease(source)}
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
