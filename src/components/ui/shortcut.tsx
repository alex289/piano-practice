import { Tooltip } from "@base-ui/react/tooltip";
import { useId, useState, type ReactElement } from "react";

export const ShortcutProvider = Tooltip.Provider;

export function Shortcut({
	label,
	keys,
	trigger,
}: {
	label: string;
	keys?: string;
	trigger: ReactElement;
}) {
	const id = useId();
	const [open, setOpen] = useState(false);
	return (
		<Tooltip.Root open={open} onOpenChange={setOpen}>
			<Tooltip.Trigger
				render={trigger}
				aria-keyshortcuts={keys}
				aria-describedby={open ? id : undefined}
			/>
			<Tooltip.Portal>
				<Tooltip.Positioner sideOffset={6} className="z-50">
					<Tooltip.Popup
						role="tooltip"
						id={id}
						className="flex items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs text-foreground shadow-md"
					>
						{label}
						{keys && <kbd>{keys}</kbd>}
					</Tooltip.Popup>
				</Tooltip.Positioner>
			</Tooltip.Portal>
		</Tooltip.Root>
	);
}
