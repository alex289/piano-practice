import { Play, Square } from "lucide-react";
import { useState, type ComponentProps } from "react";
import { BackingControl } from "./backing-control";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "./ui/input-group";
import { Separator } from "./ui/separator";
import { Shortcut } from "./ui/shortcut";
import { Toggle } from "./ui/toggle";

/** Metronome, tempo and backing track grouped as one transport control. */
export function TempoControl({
	bpm,
	changeTempo,
	metronome,
	locked,
	toggleMetronome,
	beat,
	error,
	backing,
}: {
	bpm: number;
	changeTempo: (bpm: number) => void;
	metronome: boolean;
	locked: boolean;
	toggleMetronome: () => void;
	beat: number;
	error: boolean;
	backing: ComponentProps<typeof BackingControl>;
}) {
	const [draft, setDraft] = useState<string | null>(null);
	const running = metronome || locked;
	return (
		<InputGroup className="h-9 w-auto bg-card">
			<InputGroupAddon align="inline-start" className="pl-0.5">
				<Shortcut
					label={
						error
							? "Audio could not start. Click the page, then try again."
							: running
								? "Stop metronome"
								: "Start metronome"
					}
					keys="M"
					trigger={
						<Toggle
							className="size-8 rounded-md border-0 text-muted-foreground data-[error=true]:text-warning"
							data-error={error}
							aria-label={running ? "Stop metronome" : "Start metronome"}
							pressed={running}
							disabled={locked}
							onPressedChange={toggleMetronome}
						>
							{running ? <Square className="fill-current" /> : <Play />}
						</Toggle>
					}
				/>
			</InputGroupAddon>
			<InputGroupInput
				className="h-full w-[3ch] flex-none px-0! text-right font-mono text-sm font-medium tabular-nums [appearance:textfield] md:text-sm [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
				aria-label="Tempo in beats per minute"
				title={locked ? "Stop the timed drill to change the tempo" : undefined}
				disabled={locked}
				type="number"
				value={draft ?? bpm}
				min={30}
				max={240}
				step={1}
				onChange={(event) => {
					const value = event.currentTarget.valueAsNumber;
					setDraft(event.currentTarget.value);
					if (Number.isInteger(value) && value >= 30 && value <= 240) {
						changeTempo(value);
					}
				}}
				onBlur={() => setDraft(null)}
				onKeyDown={(event) => {
					if (event.key === "Enter") {
						event.currentTarget.blur();
					} else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
						event.preventDefault();
						const step = (event.shiftKey ? 10 : 1) * (event.key === "ArrowUp" ? 1 : -1);
						setDraft(null);
						changeTempo(bpm + step);
					}
				}}
			/>
			<InputGroupAddon align="inline-end" className="gap-0 pr-0.5">
				<InputGroupText
					className="pl-1 text-xs font-normal text-muted-foreground max-sm:data-[running=false]:pr-2"
					data-running={running}
				>
					BPM
				</InputGroupText>
				<span
					className="flex gap-1 px-2 max-sm:data-[running=false]:hidden"
					data-running={running}
					aria-hidden="true"
				>
					{[0, 1, 2, 3].map((i) => (
						<i
							className="size-1.5 rounded-full bg-muted-foreground/30 transition-[background-color,transform] duration-150 ease-ui data-[lit=true]:bg-foreground data-[accent=true]:data-[lit=true]:scale-125 data-[accent=true]:data-[lit=true]:bg-primary"
							key={i}
							data-lit={i === beat}
							data-accent={i === 0}
						/>
					))}
				</span>
				<Separator orientation="vertical" className="mx-1 self-center data-vertical:h-4" />
				<BackingControl {...backing} />
			</InputGroupAddon>
		</InputGroup>
	);
}
