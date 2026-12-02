import { ListPlus } from "lucide-react";
import { Button } from "./ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Shortcut } from "./ui/shortcut";
import { ToggleGroup, ToggleGroupItem } from "./ui/toggle-group";
import { licks, type LickId } from "../practice/licks";
import {
	chordDrills,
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

type Option<T> = { value: T; label: string };

const named = <T extends string>(values: readonly T[]) =>
	values.map((value) => ({ value, label: value }));

/** A labelled select that reads like a filter pill: "Scale  Major ⌄". */
function Field<T>({
	label,
	value,
	options,
	onChange,
}: {
	label: string;
	value: T;
	options: readonly Option<T>[];
	onChange: (value: T) => void;
}) {
	return (
		<Select
			items={options}
			value={value}
			onValueChange={(next) => {
				if (next !== null) {
					onChange(next);
				}
			}}
		>
			<SelectTrigger
				aria-label={label}
				className="gap-2 bg-card pl-3 data-[size=default]:h-9 dark:bg-card dark:hover:bg-muted max-sm:flex-auto"
			>
				<span className="text-xs text-muted-foreground" aria-hidden="true">
					{label}
				</span>
				<SelectValue className="font-medium" />
			</SelectTrigger>
			<SelectContent align="start" alignItemWithTrigger={false} className="min-w-44">
				{options.map((option) => (
					<SelectItem key={String(option.value)} value={option.value}>
						{option.label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}

export function Setup({
	settings,
	change,
	addToQueue,
	queueLocked,
}: {
	settings: Settings;
	change: (value: Partial<Settings>) => void;
	addToQueue: () => void;
	queueLocked: boolean;
}) {
	return (
		<section
			className="flex flex-wrap items-center justify-center gap-2 max-sm:justify-stretch"
			aria-label="Exercise setup"
		>
			{settings.mode !== "rhythm" && (
				<ToggleGroup
					aria-label="Root note"
					spacing={0.5}
					className="grid h-9 grid-cols-12 border border-border bg-card p-0.5 max-sm:w-full"
					value={[String(settings.root)]}
					onValueChange={(value) => {
						if (value[0] !== undefined) {
							change({ root: Number(value[0]) });
						}
					}}
				>
					{roots.map((name, root) => (
						<ToggleGroupItem
							key={name}
							value={String(root)}
							size="sm"
							className="h-full min-w-8 rounded-md px-1 font-mono text-[13px] font-normal text-muted-foreground tabular-nums aria-pressed:bg-primary aria-pressed:font-semibold aria-pressed:text-primary-foreground aria-pressed:shadow-sm max-sm:min-w-0"
						>
							{name}
						</ToggleGroupItem>
					))}
				</ToggleGroup>
			)}
			{settings.mode === "scale" && (
				<>
					<Field
						label="Scale"
						value={settings.scale}
						options={named(Object.keys(scales) as Scale[])}
						onChange={(scale) => change({ scale })}
					/>
					<Field
						label="Direction"
						value={settings.direction}
						options={named(directions)}
						onChange={(direction) => change({ direction })}
					/>
					<Field<Settings["octaves"]>
						label="Octaves"
						value={settings.octaves}
						options={[
							{ value: 1, label: "1" },
							{ value: 2, label: "2" },
						]}
						onChange={(octaves) => change({ octaves })}
					/>
				</>
			)}
			{settings.mode === "chord" && (
				<>
					<Field
						label="Chord"
						value={settings.chord}
						options={named(Object.keys(chords) as Chord[])}
						onChange={(chord) =>
							change({
								chord,
								inversion:
									settings.inversion === "all"
										? "all"
										: Math.min(settings.inversion, chords[chord].length - 1),
							})
						}
					/>
					<Field
						label="Drill"
						value={settings.chordDrill}
						options={named(chordDrills)}
						onChange={(chordDrill) => change({ chordDrill })}
					/>
					<Field<Settings["inversion"]>
						label="Inversion"
						value={settings.inversion}
						options={[
							{ value: "all", label: "All" },
							...inversions
								.slice(0, chords[settings.chord].length)
								.map((label, value) => ({ value, label })),
						]}
						onChange={(inversion) => change({ inversion })}
					/>
					{settings.chordDrill !== "One register" && (
						<Field
							label="Direction"
							value={settings.direction}
							options={named(directions)}
							onChange={(direction) => change({ direction })}
						/>
					)}
				</>
			)}
			{settings.mode === "rhythm" && (
				<>
					<Field
						label="Pattern"
						value={settings.pattern}
						options={named(Object.keys(patterns) as Pattern[])}
						onChange={(pattern) => change({ pattern })}
					/>
					<Field<Settings["bars"]>
						label="Bars"
						value={settings.bars}
						options={[1, 2, 4].map((bars) => ({
							value: bars as Settings["bars"],
							label: String(bars),
						}))}
						onChange={(bars) => change({ bars })}
					/>
				</>
			)}
			{settings.mode === "lick" && (
				<Field
					label="Lick"
					value={settings.lick}
					options={(Object.keys(licks) as LickId[]).map((id) => ({
						value: id,
						label: licks[id].name,
					}))}
					onChange={(lick) => change({ lick })}
				/>
			)}
			<Shortcut
				label="Add this exercise to the practice queue"
				trigger={
					<Button
						size="icon"
						variant="ghost"
						className="text-muted-foreground"
						aria-label="Add to queue"
						disabled={queueLocked}
						onClick={addToQueue}
					>
						<ListPlus />
					</Button>
				}
			/>
		</section>
	);
}
