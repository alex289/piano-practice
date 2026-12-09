import { ListOrdered, ListPlus, Play, Timer } from "lucide-react";
import { Button } from "./ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "./ui/sheet";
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
	titleFor,
	type Chord,
	type Pattern,
	type Scale,
	type Settings,
} from "../practice/exercises";

type Option<T> = { value: T; label: string };

const named = <T extends string>(values: readonly T[]) =>
	values.map((value) => ({ value, label: value }));

/** Concise one-line settings summary shown in the compact mobile exercise bar. */
export function setupSummary(settings: Settings) {
	const root = rootName(settings, settings.root);
	const timed = settings.timed ? " · In time" : "";
	switch (settings.mode) {
		case "scale":
			return `${settings.direction} · ${settings.octaves} oct · ${root}${settings.register}${timed}`;
		case "chord": {
			const position =
				settings.inversion === "all" ? "All inversions" : inversions[settings.inversion];
			if (isProgression(settings.chordDrill)) {
				return `Voice-led · ${root}${settings.register}`;
			}
			if (settings.chordDrill === "Arpeggio") {
				return `${settings.direction} · ${settings.octaves} oct · ${root}${settings.register}${timed}`;
			}
			if (settings.chordDrill === "One register") {
				return `${position} · ${root}${settings.register}`;
			}
			if (settings.chordDrill === "Chromatic") {
				return `Chromatic · ${position} · ${root}${settings.register}`;
			}
			return `Across keyboard · ${position}`;
		}
		case "rhythm":
			return `${settings.bars} ${settings.bars === 1 ? "bar" : "bars"} · ${settings.bpm} BPM`;
		case "lick": {
			const section = settings.section === "all" ? "Whole lick" : `Bar ${settings.section}`;
			return `${section} · ${root}${settings.register}${timed}`;
		}
	}
}

/** A labelled select that reads like a filter pill: "Scale  Major ⌄". */
function Field<T>({
	label,
	value,
	options,
	onChange,
	className,
}: {
	label: string;
	value: T;
	options: readonly Option<T>[];
	onChange: (value: T) => void;
	className?: string;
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
				className={`gap-2 bg-card pl-3 data-[size=default]:h-9 dark:bg-card dark:hover:bg-muted ${className ?? ""}`}
			>
				<span className="shrink-0 text-xs text-muted-foreground" aria-hidden="true">
					{label}
				</span>
				<SelectValue className="truncate font-medium" />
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

type SetupProps = {
	settings: Settings;
	/** The most octaves of this scale or arpeggio that fit the keyboard. */
	maxOctaves: Settings["octaves"];
	change: (value: Partial<Settings>) => void;
	addToQueue: () => void;
	addAllKeys: () => void;
	queueLocked: boolean;
	allKeysLocked: boolean;
};

function useSetupControls(settings: Settings, maxOctaves: Settings["octaves"]) {
	const { mode, chordDrill } = settings;
	const progression = mode === "chord" && isProgression(chordDrill);
	const arpeggio = mode === "chord" && chordDrill === "Arpeggio";
	const canTime = mode === "scale" || mode === "lick" || arpeggio;
	const hasRegister =
		mode === "scale" || mode === "lick" || (mode === "chord" && chordDrill !== "Across keyboard");
	const octaveOptions = ([1, 2, 3, 4] as const)
		.filter((value) => value <= maxOctaves)
		.map((value) => ({ value, label: String(value) }));
	const registerOptions = ([1, 2, 3, 4, 5] as const).map((value) => ({
		value,
		label: `${rootName(settings, settings.root)}${value}`,
	}));
	const inversionOptions = [
		...(arpeggio ? [] : [{ value: "all" as const, label: "All" }]),
		...inversions
			.slice(0, chords[settings.chord].length)
			.map((label, index) => ({ value: index, label })),
	];
	return {
		progression,
		arpeggio,
		canTime,
		hasRegister,
		octaveOptions,
		registerOptions,
		inversionOptions,
	};
}

export function Setup({
	settings,
	maxOctaves,
	change,
	addToQueue,
	addAllKeys,
	queueLocked,
	allKeysLocked,
}: SetupProps) {
	const { mode, chordDrill } = settings;
	const {
		progression,
		arpeggio,
		canTime,
		hasRegister,
		octaveOptions,
		registerOptions,
		inversionOptions,
	} = useSetupControls(settings, maxOctaves);
	const octaves = (
		<Field<Settings["octaves"]>
			label="Octaves"
			value={Math.min(settings.octaves, maxOctaves) as Settings["octaves"]}
			options={octaveOptions}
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
			className="flex flex-wrap items-center justify-center gap-2 compact:hidden"
			aria-label="Exercise setup"
		>
			{mode !== "rhythm" && (
				<ToggleGroup
					aria-label={progression ? "Key" : "Root note"}
					spacing={0.5}
					className="grid h-9 grid-cols-12 border border-border bg-card p-0.5"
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
							className="h-full min-w-8 rounded-md px-1 font-mono text-[13px] font-normal text-muted-foreground tabular-nums aria-pressed:bg-primary aria-pressed:font-semibold aria-pressed:text-primary-foreground aria-pressed:shadow-sm"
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
								options={inversionOptions}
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
					options={registerOptions}
					onChange={(register) => change({ register })}
				/>
			)}
			{canTime && (
				<Shortcut
					label="Play against a count-in and grade timing"
					trigger={
						<Toggle
							className="h-9 gap-1.5 border border-border bg-card px-3 text-muted-foreground aria-pressed:bg-brand-soft aria-pressed:text-brand"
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
			<div className="flex items-center">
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

/** Bottom sheet holding touch-friendly exercise setup on compact/mobile screens. */
export function SetupSheet({
	open,
	onOpenChange,
	onStart,
	settings,
	maxOctaves,
	change,
	addToQueue,
	addAllKeys,
	queueLocked,
	allKeysLocked,
}: SetupProps & {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onStart: () => void;
}) {
	const { mode, chordDrill } = settings;
	const {
		progression,
		arpeggio,
		canTime,
		hasRegister,
		octaveOptions,
		registerOptions,
		inversionOptions,
	} = useSetupControls(settings, maxOctaves);
	const fullField = "col-span-2 w-full data-[size=default]:h-10";
	const halfField = "w-full data-[size=default]:h-10";

	return (
		<Sheet open={open} onOpenChange={onOpenChange}>
			<SheetContent side="bottom" className="max-h-[85dvh] gap-0 rounded-t-2xl p-0">
				<div
					className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-muted-foreground/30"
					aria-hidden="true"
				/>
				<SheetHeader className="border-b border-border px-4 pt-2.5 pb-3 pr-12 text-left">
					<SheetTitle>{titleFor(settings)}</SheetTitle>
					<SheetDescription>
						{mode === "lick" ? licks[settings.lick].description : setupSummary(settings)}
					</SheetDescription>
				</SheetHeader>
				<div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
					{mode !== "rhythm" && (
						<div className="space-y-2">
							<span className="block text-xs font-medium tracking-wide text-muted-foreground uppercase">
								{progression ? "Key" : "Root note"}
							</span>
							<ToggleGroup
								aria-label={progression ? "Key" : "Root note"}
								spacing={1.5}
								className="grid w-full grid-cols-6 gap-1.5 bg-transparent p-0"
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
										className="h-10 w-full rounded-lg border border-border bg-card font-mono text-sm font-medium text-muted-foreground tabular-nums aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:font-semibold aria-pressed:text-primary-foreground aria-pressed:shadow-sm"
									>
										{rootName(settings, root)}
									</ToggleGroupItem>
								))}
							</ToggleGroup>
						</div>
					)}
					<div className="grid grid-cols-2 gap-2.5">
						{mode === "scale" && (
							<>
								<Field
									label="Scale"
									value={settings.scale}
									options={named(Object.keys(scales) as Scale[])}
									onChange={(scale) => change({ scale })}
									className={fullField}
								/>
								<Field
									label="Direction"
									value={settings.direction}
									options={named(directions)}
									onChange={(direction) => change({ direction })}
									className={fullField}
								/>
								<Field<Settings["octaves"]>
									label="Octaves"
									value={Math.min(settings.octaves, maxOctaves) as Settings["octaves"]}
									options={octaveOptions}
									onChange={(octaves) => change({ octaves })}
									className={halfField}
								/>
							</>
						)}
						{mode === "chord" && (
							<>
								<Field
									label="Drill"
									value={chordDrill}
									options={named(chordDrills)}
									onChange={(chordDrill) => change({ chordDrill })}
									className={fullField}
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
											className={fullField}
										/>
										<Field<Settings["inversion"]>
											label={arpeggio ? "Start on" : "Inversion"}
											value={arpeggio && settings.inversion === "all" ? 0 : settings.inversion}
											options={inversionOptions}
											onChange={(inversion) => change({ inversion })}
											className={fullField}
										/>
									</>
								)}
								{!progression && chordDrill !== "One register" && (
									<Field
										label="Direction"
										value={settings.direction}
										options={named(directions)}
										onChange={(direction) => change({ direction })}
										className={fullField}
									/>
								)}
								{arpeggio && (
									<Field<Settings["octaves"]>
										label="Octaves"
										value={Math.min(settings.octaves, maxOctaves) as Settings["octaves"]}
										options={octaveOptions}
										onChange={(octaves) => change({ octaves })}
										className={halfField}
									/>
								)}
							</>
						)}
						{mode === "rhythm" && (
							<>
								<Field
									label="Pattern"
									value={settings.pattern}
									options={named(Object.keys(patterns) as Pattern[])}
									onChange={(pattern) => change({ pattern })}
									className={fullField}
								/>
								<Field<Settings["bars"]>
									label="Bars"
									value={settings.bars}
									options={[1, 2, 4].map((bars) => ({
										value: bars as Settings["bars"],
										label: String(bars),
									}))}
									onChange={(bars) => change({ bars })}
									className={fullField}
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
									className={fullField}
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
									className={halfField}
								/>
							</>
						)}
						{hasRegister && (
							<Field<Settings["register"]>
								label="Start"
								value={settings.register}
								options={registerOptions}
								onChange={(register) => change({ register })}
								className={
									canTime && mode !== "lick" ? halfField : mode === "lick" ? halfField : fullField
								}
							/>
						)}
						{canTime && (
							<Toggle
								className="col-span-2 h-10 w-full gap-1.5 border border-border bg-card px-3 text-muted-foreground aria-pressed:border-brand/40 aria-pressed:bg-brand-soft aria-pressed:text-brand"
								pressed={settings.timed}
								onPressedChange={(timed) => change({ timed })}
							>
								<Timer /> In time
							</Toggle>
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
								className={fullField}
							/>
						)}
					</div>
					<div className="flex gap-2 border-t border-border pt-3">
						<Button
							variant="outline"
							size="sm"
							className="h-9 flex-1"
							disabled={queueLocked}
							onClick={() => {
								addToQueue();
								onOpenChange(false);
							}}
						>
							<ListPlus /> Add to queue
						</Button>
						{mode !== "rhythm" && (
							<Button
								variant="outline"
								size="sm"
								className="h-9 flex-1"
								disabled={allKeysLocked}
								onClick={() => {
									addAllKeys();
									onOpenChange(false);
								}}
							>
								<ListOrdered /> All 12 keys
							</Button>
						)}
					</div>
				</div>
				<div className="flex items-center gap-2 border-t border-border bg-card/60 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
					<Button variant="outline" className="h-10 flex-1" onClick={() => onOpenChange(false)}>
						Done
					</Button>
					<Button
						className="h-10 flex-1"
						onClick={() => {
							onOpenChange(false);
							onStart();
						}}
					>
						<Play className="fill-current" /> Start
					</Button>
				</div>
			</SheetContent>
		</Sheet>
	);
}
