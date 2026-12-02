import { Gauge } from "lucide-react";
import { useId, type ReactNode } from "react";
import { keyboardRanges, type KeyboardSize } from "../practice/exercises";
import { keyCycles, type Preferences } from "../practice/use-preferences";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Slider } from "./ui/slider";

function Section({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className="grid gap-2.5">
			<h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</h3>
			{children}
		</section>
	);
}

function Check({
	label,
	hint,
	checked,
	onChange,
}: {
	label: string;
	hint?: string;
	checked: boolean;
	onChange: (checked: boolean) => void;
}) {
	return (
		<label className="flex items-start gap-2.5 text-sm">
			<Checkbox className="mt-0.5" checked={checked} onCheckedChange={onChange} />
			<span>
				{label}
				{hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
			</span>
		</label>
	);
}

function Range({
	label,
	value,
	min,
	max,
	step,
	format,
	onChange,
}: {
	label: string;
	value: number;
	min: number;
	max: number;
	step: number;
	format: (value: number) => string;
	onChange: (value: number) => void;
}) {
	const id = useId();
	return (
		<div className="grid grid-cols-[9rem_1fr_4.5rem] items-center gap-3 text-sm max-sm:grid-cols-[1fr_4.5rem]">
			<span id={id} className="max-sm:col-span-2">
				{label}
			</span>
			<Slider
				aria-labelledby={id}
				min={min}
				max={max}
				step={step}
				value={[value]}
				onValueChange={(next) => onChange(Array.isArray(next) ? next[0] : next)}
			/>
			<span className="text-right font-mono text-xs text-muted-foreground tabular-nums">
				{format(value)}
			</span>
		</div>
	);
}

function Choice<T extends string | number>({
	label,
	value,
	options,
	onChange,
}: {
	label: string;
	value: T;
	options: readonly { value: T; label: string }[];
	onChange: (value: T) => void;
}) {
	return (
		<div className="grid grid-cols-[9rem_1fr] items-center gap-3 text-sm max-sm:grid-cols-1">
			<span>{label}</span>
			<Select
				items={options}
				value={value}
				onValueChange={(next) => {
					if (next !== null) {
						onChange(next);
					}
				}}
			>
				<SelectTrigger aria-label={label} className="w-full">
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{options.map((option) => (
						<SelectItem key={String(option.value)} value={option.value}>
							{option.label}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</div>
	);
}

const named = <T extends string>(values: readonly T[]) =>
	values.map((value) => ({ value, label: value }));

export function PreferencesDialog({
	open,
	onOpenChange,
	preferences,
	update,
	calibrate,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	preferences: Preferences;
	update: (change: Partial<Preferences>) => void;
	calibrate: () => void;
}) {
	const p = preferences;
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[calc(100dvh-2rem)] gap-6 overflow-auto p-6 sm:max-w-[36rem] max-sm:p-4">
				<DialogHeader>
					<DialogTitle>Preferences</DialogTitle>
					<DialogDescription>Saved in this browser.</DialogDescription>
				</DialogHeader>
				<Section title="Keyboard and MIDI">
					<Choice<KeyboardSize>
						label="Keyboard size"
						value={p.keyboard}
						options={named(Object.keys(keyboardRanges) as KeyboardSize[])}
						onChange={(keyboard) => update({ keyboard })}
					/>
					<Check
						label="Start by playing"
						hint="The first MIDI note starts the exercise, or its count-in."
						checked={p.playToStart}
						onChange={(playToStart) => update({ playToStart })}
					/>
					<Check
						label="Sound MIDI input through the app"
						hint="For controllers without speakers. Follows velocity and the sustain pedal."
						checked={p.monitor}
						onChange={(monitor) => update({ monitor })}
					/>
					<Range
						label="Chord roll tolerance"
						value={p.chordWindowMs}
						min={40}
						max={400}
						step={10}
						format={(value) => `${value} ms`}
						onChange={(chordWindowMs) => update({ chordWindowMs })}
					/>
				</Section>
				<Section title="Timing">
					<Range
						label="Timing adjustment"
						value={p.latencyMs}
						min={-300}
						max={300}
						step={5}
						format={(value) => `${value > 0 ? "+" : ""}${value} ms`}
						onChange={(latencyMs) => update({ latencyMs })}
					/>
					<p className="text-xs text-muted-foreground">
						If on-time playing reads as late, calibrate: tap along to eight clicks and your typical
						offset is saved here.
					</p>
					<div className="flex gap-2">
						<Button
							size="sm"
							variant="outline"
							onClick={() => {
								onOpenChange(false);
								calibrate();
							}}
						>
							<Gauge /> Calibrate
						</Button>
						<Button
							size="sm"
							variant="ghost"
							disabled={p.latencyMs === 0}
							onClick={() => update({ latencyMs: 0 })}
						>
							Reset
						</Button>
					</div>
				</Section>
				<Section title="Practice flow">
					<Choice
						label="Next key order"
						value={p.keyCycle}
						options={named(keyCycles)}
						onChange={(keyCycle) => update({ keyCycle })}
					/>
					<Check
						label="Repeat automatically after results"
						checked={p.autoRepeat}
						onChange={(autoRepeat) => update({ autoRepeat })}
					/>
					<Choice
						label="Tempo ladder"
						value={p.tempoStep}
						options={[
							{ value: 0, label: "Off" },
							...[2, 4, 5, 10].map((step) => ({
								value: step,
								label: `+${step} BPM after a timed run at 90%+`,
							})),
						]}
						onChange={(tempoStep) => update({ tempoStep })}
					/>
					<Choice
						label="Major-scale fingering"
						value={p.fingering}
						options={named(["Off", "Right hand", "Left hand"] as const)}
						onChange={(fingering) => update({ fingering })}
					/>
					<Check
						label="Keep the screen awake while practicing"
						checked={p.wakeLock}
						onChange={(wakeLock) => update({ wakeLock })}
					/>
				</Section>
				<Section title="Sound">
					<Range
						label="Metronome"
						value={p.clickVolume}
						min={0}
						max={100}
						step={5}
						format={(value) => `${value}%`}
						onChange={(clickVolume) => update({ clickVolume })}
					/>
					<Range
						label="Lick preview"
						value={p.previewVolume}
						min={0}
						max={100}
						step={5}
						format={(value) => `${value}%`}
						onChange={(previewVolume) => update({ previewVolume })}
					/>
				</Section>
				<Section title="Computer keyboard">
					<Check
						label="Single-key shortcuts"
						hint="Space, R, M, N, 1–4 and others. Turn off if assistive tools type letters."
						checked={p.shortcuts}
						onChange={(shortcuts) => update({ shortcuts })}
					/>
					<Check
						label="Play notes with A–K"
						checked={p.computerKeys}
						onChange={(computerKeys) => update({ computerKeys })}
					/>
				</Section>
				<Section title="History">
					<Check
						label="Keep guest history in this browser"
						hint="Signed-in history is always saved to your account."
						checked={p.localHistory}
						onChange={(localHistory) => update({ localHistory })}
					/>
				</Section>
			</DialogContent>
		</Dialog>
	);
}
