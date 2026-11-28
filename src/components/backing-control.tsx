import { Popover } from "@base-ui/react/popover";
import { AudioLines } from "lucide-react";
import { backingStyles, type Backing } from "../practice/backing";
import { Button } from "./ui/button";

export function BackingControl({
	backing,
	volume,
	change,
	changeVolume,
	error,
}: {
	backing: Backing;
	volume: number;
	change: (style: Backing) => void;
	changeVolume: (volume: number) => void;
	error: string;
}) {
	return (
		<Popover.Root>
			<Popover.Trigger
				render={<Button size="sm" variant="outline" className="data-[enabled=true]:text-brand" />}
				data-enabled={backing !== "Off"}
			>
				<AudioLines /> Backing
			</Popover.Trigger>
			<Popover.Portal>
				<Popover.Positioner sideOffset={8} align="end" className="z-40">
					<Popover.Popup className="w-60 space-y-3 rounded-lg border border-border bg-card p-4 text-sm text-foreground shadow-lg">
						<Popover.Title className="font-semibold">Backing track</Popover.Title>
						<Popover.Description className="text-muted-foreground">
							Plays during exercises at the tempo you set.
						</Popover.Description>
						<select
							aria-label="Backing style"
							className="w-full rounded-md border border-border bg-background p-2"
							value={backing}
							onChange={(event) => change(event.target.value as Backing)}
						>
							{backingStyles.map((style) => (
								<option key={style}>{style}</option>
							))}
						</select>
						<label className="flex items-center justify-between gap-3 text-muted-foreground">
							Volume
							<input
								type="range"
								min={0}
								max={100}
								step={5}
								value={volume}
								aria-valuetext={`${volume}%`}
								onChange={(event) => changeVolume(event.target.valueAsNumber)}
								className="min-w-0 flex-1 accent-primary"
							/>
						</label>
						{error && (
							<p role="status" className="text-warning">
								{error}
							</p>
						)}
					</Popover.Popup>
				</Popover.Positioner>
			</Popover.Portal>
		</Popover.Root>
	);
}
