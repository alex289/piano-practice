import { Cable, RefreshCw } from "lucide-react";
import { noteName } from "../practice/exercises";
import type { useMidi } from "../practice/use-midi";
import { Button } from "./ui/button";
import {
	Popover,
	PopoverContent,
	PopoverDescription,
	PopoverHeader,
	PopoverTitle,
	PopoverTrigger,
} from "./ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";

/** The connection state, and the next thing to try when notes aren't arriving. */
function guidance(midi: ReturnType<typeof useMidi>) {
	switch (midi.status) {
		case "idle":
			return "Not connected. Click Connect and allow MIDI access when the browser asks.";
		case "connecting":
			return "Waiting for the browser’s MIDI permission…";
		case "denied":
			return "MIDI access was blocked. Allow MIDI devices in the site settings (the icon left of the address), then reload.";
		case "unsupported":
			return "This browser has no Web MIDI. Use desktop Chrome or Edge over HTTPS or localhost, or play on-screen.";
		case "disconnected":
			return "Your keyboard disconnected. Plug it back in and it reconnects automatically.";
		default:
			return midi.inputs.length
				? midi.lastNote
					? "Notes are arriving"
					: "Connected. Play any key to test. If nothing shows, pick another input below."
				: "No MIDI inputs found. Switch the piano on, use its USB TO HOST port, and close other apps that use it.";
	}
}

export function MidiStatus({ midi, live }: { midi: ReturnType<typeof useMidi>; live: boolean }) {
	const device = midi.inputs.find((input) => input.id === midi.selected);
	const label = device
		? device.name || "MIDI keyboard"
		: midi.status === "connecting"
			? "Connecting…"
			: midi.status === "disconnected"
				? "Disconnected"
				: midi.status === "ready"
					? "No keyboard found"
					: midi.status === "denied"
						? "MIDI blocked"
						: midi.status === "unsupported"
							? "MIDI unavailable"
							: "Connect piano";
	return (
		<Popover>
			<PopoverTrigger
				render={
					<Button
						size="sm"
						variant="ghost"
						className="h-9 max-w-[200px] gap-2 text-muted-foreground data-[device=true]:border data-[device=true]:border-input data-[device=true]:bg-card data-[device=true]:text-foreground data-popup-open:bg-muted max-md:max-w-[120px] compact:data-[unsupported=true]:hidden"
					/>
				}
				data-device={Boolean(device)}
				data-unsupported={midi.status === "unsupported"}
				aria-label={`MIDI: ${label}`}
				onClick={() => {
					if (midi.status === "idle") {
						void midi.connect();
					}
				}}
			>
				{device ? (
					<span
						className="size-2 shrink-0 rounded-full bg-success transition-transform duration-150 ease-ui data-[live=true]:scale-125"
						data-live={live}
					/>
				) : (
					<Cable
						className="data-[warn=true]:text-warning"
						data-warn={midi.status === "disconnected" || midi.status === "denied"}
					/>
				)}
				<span className={device ? "truncate" : "truncate max-xl:sr-only"}>{label}</span>
			</PopoverTrigger>
			<PopoverContent align="end" sideOffset={8} className="w-72 gap-3 p-4">
				<PopoverHeader>
					<PopoverTitle>MIDI keyboard</PopoverTitle>
					<PopoverDescription role="status">{guidance(midi)}</PopoverDescription>
				</PopoverHeader>
				{midi.inputs.length > 0 && (
					<Select
						items={midi.inputs.map((input) => ({
							value: input.id,
							label: input.name || "MIDI keyboard",
						}))}
						value={midi.selected}
						onValueChange={(id) => {
							if (id !== null) {
								midi.select(id);
							}
						}}
					>
						<SelectTrigger aria-label="MIDI input" className="w-full">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{midi.inputs.map((input) => (
								<SelectItem key={input.id} value={input.id}>
									{input.name || "MIDI keyboard"}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				)}
				{midi.lastNote && (
					<dl className="grid grid-cols-2 gap-2 text-xs text-muted-foreground [&_dd]:font-mono [&_dd]:text-foreground [&_dd]:tabular-nums">
						<div>
							<dt>Last note</dt>
							<dd>
								{noteName(midi.lastNote.note)} · velocity {midi.lastNote.velocity}
							</dd>
						</div>
						{midi.seen && (
							<div>
								<dt>Range played</dt>
								<dd>
									{noteName(midi.seen.low)}–{noteName(midi.seen.high)}
								</dd>
							</div>
						)}
					</dl>
				)}
				{midi.status !== "ready" && midi.status !== "unsupported" && (
					<Button
						size="sm"
						variant="outline"
						disabled={midi.status === "connecting"}
						onClick={() => void midi.connect()}
					>
						{midi.status === "idle" ? <Cable /> : <RefreshCw />}
						{midi.status === "idle" ? "Connect" : "Try again"}
					</Button>
				)}
			</PopoverContent>
		</Popover>
	);
}
