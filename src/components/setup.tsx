import { ListOrdered, ListPlus, Timer } from "lucide-react";
import { Button } from "./ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Shortcut } from "./ui/shortcut";
import { Toggle } from "./ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "./ui/toggle-group";
import { licks, type LickId } from "../practice/licks";
import {
	chordDrills,
	chords,
	directions,
	inversions,
	isProgression,
	patterns,
	rootName,
	scales,
	subdivisions,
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
			<SelectTrigger aria-label={label} className="gap-2 bg-card pl-3 max-sm:flex-auto">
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
	maxOctaves,
	change,
	addToQueue,
	addAllKeys,
	queueLocked,
	allKeysLocked,
}: {
	settings: Settings;
	/** The most octaves of this scale or arpeggio that fit the keyboard. */
	maxOctaves: Settings["octaves"];
	change: (value: Partial<Settings>) => void;
	addToQueue: () => void;
	addAllKeys: () => void;
	queueLocked: boolean;
	allKeysLocked: boolean;
}) {
	const { mode, chordDrill } = settings;
	const progression = mode === "chord" && isProgression(chordDrill);
	const arpeggio = mode === "chord" && chordDrill === "Arpeggio";
	const canTime = mode === "scale" || mode === "lick" || arpeggio;
	const hasRegister =
		mode === "scale" || mode === "lick" || (mode === "chord" && chordDrill !== "Across keyboard");
	const octaves = (
		<Field<Settings["octaves"]>
			label="Octaves"
			value={Math.min(settings.octaves, maxOctaves) as Settings["octaves"]}
			options={([1, 2, 3, 4] as const)
				.filter((value) => value <= maxOctaves)
				.map((value) => ({ value, label: String(value) }))}
			onChange={(octaves) => change({ octaves })}
		/>
	);
	const direction = (
		<Field
			label="Direction"
			value={settings.direction}
			options={named(directions)}
			onChange={(direction) => change({ direction })}
		/>
	);
	return (
		<section
			className="flex flex-wrap items-center justify-center gap-2 max-sm:justify-stretch"
			aria-label="Exercise setup"
		>
			{mode !== "rhythm" && (
				<ToggleGroup
					aria-label={progression ? "Key" : "Root note"}
					spacing={0.5}
					className="grid h-9 grid-cols-12 rounded-[10px] border border-input bg-card p-1 max-sm:w-full"
					value={[String(settings.root)]}
					onValueChange={(value) => {
						if (value[0] !== undefined) {
							change({ root: Number(value[0]) });
						}
					}}
				>
					{Array.from({ length: 12 }, (_, root) => (
						<ToggleGroupItem
							key={root}
							value={String(root)}
							size="sm"
							className="h-full min-w-8 rounded-md border-0 px-1 font-mono text-xs font-normal text-muted-foreground tabular-nums aria-pressed:bg-primary aria-pressed:font-medium aria-pressed:text-primary-foreground dark:aria-pressed:shadow-none max-sm:min-w-0"
						>
							{rootName(settings, root)}
						</ToggleGroupItem>
					))}
				</ToggleGroup>
			)}
			{mode === "scale" && (
				<>
					<Field
						label="Scale"
						value={settings.scale}
						options={named(Object.keys(scales) as Scale[])}
						onChange={(scale) => change({ scale })}
					/>
					{direction}
					{octaves}
				</>
			)}
			{mode === "chord" && (
				<>
					<Field
						label="Drill"
						value={chordDrill}
						options={named(chordDrills)}
						onChange={(chordDrill) => change({ chordDrill })}
					/>
					{!progression && (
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
							<Field<Settings["inversion"]>
								label={arpeggio ? "Start on" : "Inversion"}
								value={arpeggio && settings.inversion === "all" ? 0 : settings.inversion}
								options={[
									...(arpeggio ? [] : [{ value: "all" as const, label: "All" }]),
									...inversions
										.slice(0, chords[settings.chord].length)
										.map((label, index) => ({ value: index, label })),
								]}
								onChange={(inversion) => change({ inversion })}
							/>
						</>
					)}
					{!progression && chordDrill !== "One register" && direction}
					{arpeggio && octaves}
				</>
			)}
			{mode === "rhythm" && (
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
			{mode === "lick" && (
				<>
					<Field
						label="Lick"
						value={settings.lick}
						options={(Object.keys(licks) as LickId[]).map((id) => ({
							value: id,
							label: licks[id].name,
						}))}
						onChange={(lick) => change({ lick })}
					/>
					<Field<Settings["section"]>
						label="Play"
						value={settings.section}
						options={[
							{ value: "all", label: "Whole lick" },
							{ value: 1, label: "Bar 1" },
							{ value: 2, label: "Bar 2" },
						]}
						onChange={(section) => change({ section })}
					/>
				</>
			)}
			{hasRegister && (
				<Field<Settings["register"]>
					label="Start"
					value={settings.register}
					options={([1, 2, 3, 4, 5] as const).map((value) => ({
						value,
						label: `${rootName(settings, settings.root)}${value}`,
					}))}
					onChange={(register) => change({ register })}
				/>
			)}
			{canTime && (
				<Shortcut
					label="Play against a count-in and grade timing"
					trigger={
						<Toggle
							className="h-9 gap-2 border border-input bg-card px-3 text-muted-foreground aria-pressed:border-input aria-pressed:bg-muted aria-pressed:text-foreground dark:aria-pressed:shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]"
							pressed={settings.timed}
							onPressedChange={(timed) => change({ timed })}
						>
							<Timer /> In time
						</Toggle>
					}
				/>
			)}
			{canTime && settings.timed && mode !== "lick" && (
				<Field<Settings["subdivision"]>
					label="Rhythm"
					value={settings.subdivision}
					options={([1, 2, 3, 4] as const).map((value) => ({
						value,
						label: subdivisions[value],
					}))}
					onChange={(subdivision) => change({ subdivision })}
				/>
			)}
			<div className="flex items-center gap-1">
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
				{mode !== "rhythm" && (
					<Shortcut
						label="Queue this exercise in all 12 keys, in your key order"
						trigger={
							<Button
								size="icon"
								variant="ghost"
								className="text-muted-foreground"
								aria-label="Add in all 12 keys"
								disabled={allKeysLocked}
								onClick={addAllKeys}
							>
								<ListOrdered />
							</Button>
						}
					/>
				)}
			</div>
		</section>
	);
}
