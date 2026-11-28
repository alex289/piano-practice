import { Play, RotateCcw, Settings2, Square } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "./ui/button";
import {
	chords,
	directions,
	inversions,
	patterns,
	roots,
	scales,
	type Chord,
	type Pattern,
	type Scale,
	type Settings,
} from "../practice/exercises";

export function Choice({ label, children }: { label: string; children: ReactNode }) {
	return (
		<label className="block min-w-0 [&>span]:mb-2 [&>span]:block [&>span]:text-sm [&>span]:font-medium [&>span]:text-muted-foreground">
			<span>{label}</span>
			{children}
		</label>
	);
}

export function Setup({
	settings,
	change,
	active,
	pending,
	start,
	stop,
}: {
	settings: Settings;
	change: (value: Partial<Settings>) => void;
	active: boolean;
	pending: boolean;
	start: () => void;
	stop: () => void;
}) {
	return (
		<aside className="min-w-0 rounded-xl border border-border bg-card [grid-area:setup] flex flex-col gap-4 p-5 short-desktop:gap-3 short-desktop:py-3 max-[680px]:gap-3 max-[680px]:p-3">
			<div className="flex items-center gap-2.5 text-[.96rem] font-semibold tracking-tight [&>svg]:text-brand">
				<Settings2 size={18} />
				<h2>Exercise setup</h2>
			</div>
			{settings.mode !== "rhythm" && (
				<fieldset className="min-w-0 p-0 [&>legend]:mb-2 [&>legend]:text-sm [&>legend]:font-medium [&>legend]:text-muted-foreground">
					<legend>Root note</legend>
					<div className="grid grid-cols-4 gap-1.5 max-[680px]:grid-cols-6">
						{roots.map((name, root) => (
							<Button
								key={name}
								className="h-8 w-full px-0 font-mono tabular-nums"
								size="sm"
								variant={root === settings.root ? "default" : "outline"}
								onClick={() => change({ root })}
								aria-pressed={root === settings.root}
							>
								{name}
							</Button>
						))}
					</div>
				</fieldset>
			)}
			{settings.mode === "scale" && (
				<>
					<Choice label="Scale or mode">
						<select
							className="w-full min-h-9 appearance-none rounded-md border border-border bg-background py-1.5 pl-2.5 pr-7 text-sm bg-size-[14px] bg-position-[right_8px_center] bg-no-repeat bg-[image:var(--select-chevron)]"
							value={settings.scale}
							onChange={(event) => change({ scale: event.target.value as Scale })}
						>
							{Object.keys(scales).map((key) => (
								<option key={key}>{key}</option>
							))}
						</select>
					</Choice>
					<div className="grid grid-cols-[1.5fr_1fr] gap-2">
						<Choice label="Direction">
							<select
								className="w-full min-h-9 appearance-none rounded-md border border-border bg-background py-1.5 pl-2.5 pr-7 text-sm bg-size-[14px] bg-position-[right_8px_center] bg-no-repeat bg-[image:var(--select-chevron)]"
								value={settings.direction}
								onChange={(event) =>
									change({ direction: event.target.value as Settings["direction"] })
								}
							>
								{directions.map((direction) => (
									<option key={direction}>{direction}</option>
								))}
							</select>
						</Choice>
						<Choice label="Octaves">
							<select
								className="w-full min-h-9 appearance-none rounded-md border border-border bg-background py-1.5 pl-2.5 pr-7 text-sm bg-size-[14px] bg-position-[right_8px_center] bg-no-repeat bg-[image:var(--select-chevron)]"
								value={settings.octaves}
								onChange={(event) =>
									change({ octaves: Number(event.target.value) as Settings["octaves"] })
								}
							>
								<option value={1}>1</option>
								<option value={2}>2</option>
							</select>
						</Choice>
					</div>
				</>
			)}
			{settings.mode === "chord" && (
				<>
					<Choice label="Chord quality">
						<select
							className="w-full min-h-9 appearance-none rounded-md border border-border bg-background py-1.5 pl-2.5 pr-7 text-sm bg-size-[14px] bg-position-[right_8px_center] bg-no-repeat bg-[image:var(--select-chevron)]"
							value={settings.chord}
							onChange={(event) => {
								const chord = event.target.value as Chord;
								change({
									chord,
									inversion: Math.min(settings.inversion, chords[chord].length - 1),
								});
							}}
						>
							{Object.keys(chords).map((key) => (
								<option key={key}>{key}</option>
							))}
						</select>
					</Choice>
					<Choice label="Inversion">
						<select
							className="w-full min-h-9 appearance-none rounded-md border border-border bg-background py-1.5 pl-2.5 pr-7 text-sm bg-size-[14px] bg-position-[right_8px_center] bg-no-repeat bg-[image:var(--select-chevron)]"
							value={settings.inversion}
							onChange={(event) => change({ inversion: Number(event.target.value) })}
						>
							{inversions.slice(0, chords[settings.chord].length).map((value, index) => (
								<option value={index} key={value}>
									{value}
								</option>
							))}
						</select>
					</Choice>
				</>
			)}
			{settings.mode === "rhythm" && (
				<>
					<Choice label="Pattern">
						<select
							className="w-full min-h-9 appearance-none rounded-md border border-border bg-background py-1.5 pl-2.5 pr-7 text-sm bg-size-[14px] bg-position-[right_8px_center] bg-no-repeat bg-[image:var(--select-chevron)]"
							value={settings.pattern}
							onChange={(event) => change({ pattern: event.target.value as Pattern })}
						>
							{Object.keys(patterns).map((key) => (
								<option key={key}>{key}</option>
							))}
						</select>
					</Choice>
					<Choice label="Bars">
						<select
							className="w-full min-h-9 appearance-none rounded-md border border-border bg-background py-1.5 pl-2.5 pr-7 text-sm bg-size-[14px] bg-position-[right_8px_center] bg-no-repeat bg-[image:var(--select-chevron)]"
							value={settings.bars}
							onChange={(event) => change({ bars: Number(event.target.value) as Settings["bars"] })}
						>
							{[1, 2, 4].map((bars) => (
								<option key={bars}>{bars}</option>
							))}
						</select>
					</Choice>
					<p className="text-sm leading-relaxed text-muted-foreground">
						Listen to the one-bar count-in, then play any key on each marked beat.
					</p>
				</>
			)}
			{settings.mode === "lick" && (
				<p className="text-sm leading-relaxed text-muted-foreground">
					Play a short blues turnaround, then change the root to transpose it.
				</p>
			)}
			<div className="mt-auto flex gap-2 pt-1 [&>button:first-child]:flex-1 [&_kbd]:ml-1 [&_kbd]:border-white/20 [&_kbd]:bg-black/20 [&_kbd]:text-inherit">
				<Button
					size="lg"
					variant={active ? "outline" : "default"}
					disabled={pending}
					onClick={active ? stop : start}
				>
					{active ? <Square /> : <Play />}
					{active ? "Stop" : pending ? "Starting…" : "Start"}
					<kbd>Space</kbd>
				</Button>
				{active && (
					<Button size="icon-lg" variant="outline" onClick={start} aria-label="Restart practice">
						<RotateCcw />
					</Button>
				)}
			</div>
		</aside>
	);
}
