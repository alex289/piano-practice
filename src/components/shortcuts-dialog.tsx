import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { Kbd } from "./ui/kbd";

const groups = [
	{
		title: "Practice",
		items: [
			["Space", "Start or stop"],
			["R", "Restart"],
			["Enter", "Again, after results"],
			["N", "Next exercise or key"],
			["1 – 4", "Switch exercise mode"],
		],
	},
	{
		title: "Playing",
		items: [
			["A – K", "Play notes"],
			["Z / X", "Shift keyboard octave"],
			["Shift H", "Toggle note hints"],
		],
	},
	{
		title: "Listening",
		items: [
			["M", "Metronome"],
			["V", "Preview whole scale"],
			["L", "Listen to lick"],
			["?", "Show this list"],
			[",", "Preferences"],
		],
	},
] as const;

export function ShortcutsDialog({
	open,
	onOpenChange,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[calc(100dvh-2rem)] gap-5 overflow-auto p-6 sm:max-w-[40rem] max-sm:p-4">
				<DialogHeader>
					<DialogTitle>Keyboard shortcuts</DialogTitle>
				</DialogHeader>
				<div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
					{groups.map((group) => (
						<section key={group.title}>
							<h3 className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
								{group.title}
							</h3>
							<dl className="grid gap-1.5 text-sm">
								{group.items.map(([keys, action]) => (
									<div key={keys} className="flex items-center justify-between gap-4">
										<dt>{action}</dt>
										<dd>
											<Kbd>{keys}</Kbd>
										</dd>
									</div>
								))}
							</dl>
						</section>
					))}
				</div>
			</DialogContent>
		</Dialog>
	);
}
