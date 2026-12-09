import { AudioLines } from "lucide-react";
import { useId } from "react";
import { backingStyles, feels, type Backing, type Feel } from "../practice/backing";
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
import { Slider } from "./ui/slider";

export function BackingControl({
	backing,
	volume,
	change,
	changeVolume,
	feel,
	changeFeel,
	error,
}: {
	backing: Backing;
	volume: number;
	change: (style: Backing) => void;
	changeVolume: (volume: number) => void;
	feel: Feel;
	changeFeel: (feel: Feel) => void;
	error: string;
}) {
	const enabled = backing !== "Off";
	const volumeId = useId();
	return (
		<Popover>
			<PopoverTrigger
				render={
					<Button
						size="sm"
						variant="ghost"
						className="h-8 gap-2 rounded-md px-2 text-muted-foreground data-[enabled=true]:text-foreground data-popup-open:bg-muted"
					/>
				}
				aria-label={enabled ? `Backing track: ${backing}` : "Backing track"}
				data-enabled={enabled}
			>
				<AudioLines />
				<span className="max-md:hidden">{enabled ? backing : "Backing"}</span>
			</PopoverTrigger>
			<PopoverContent align="end" sideOffset={8} className="w-64 gap-4 p-4">
				<PopoverHeader>
					<PopoverTitle>Backing track</PopoverTitle>
					<PopoverDescription>Plays during exercises at your tempo</PopoverDescription>
				</PopoverHeader>
				<Select
					value={backing}
					onValueChange={(style) => {
						if (style !== null) {
							change(style);
						}
					}}
				>
					<SelectTrigger aria-label="Backing style" className="w-full">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{backingStyles.map((style) => (
							<SelectItem key={style} value={style}>
								{style}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<Select
					value={feel}
					onValueChange={(next) => {
						if (next !== null) {
							changeFeel(next);
						}
					}}
				>
					<SelectTrigger aria-label="Eighth-note feel" className="w-full">
						<span className="text-xs text-muted-foreground">Feel</span>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{feels.map((option) => (
							<SelectItem key={option} value={option}>
								{option === "Auto" ? "Auto (swing for blues and licks)" : option}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<div className="flex items-center gap-3 text-muted-foreground">
					<span id={volumeId}>Volume</span>
					<Slider
						aria-labelledby={volumeId}
						min={0}
						max={100}
						step={5}
						value={[volume]}
						onValueChange={(next) => changeVolume(Array.isArray(next) ? next[0] : next)}
						className="flex-1"
					/>
					<span className="w-9 text-right font-mono text-xs tabular-nums">{volume}%</span>
				</div>
				{error && (
					<p role="status" className="text-warning">
						{error}
					</p>
				)}
			</PopoverContent>
		</Popover>
	);
}
