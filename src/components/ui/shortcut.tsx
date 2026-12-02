import { useId, useState, type ReactElement } from "react";
import { Kbd } from "./kbd";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./tooltip";

export const ShortcutProvider = TooltipProvider;

/** A tooltip that names an action and, optionally, its keyboard shortcut. */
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
		<Tooltip open={open} onOpenChange={setOpen}>
			<TooltipTrigger
				render={trigger}
				aria-keyshortcuts={keys}
				aria-describedby={open ? id : undefined}
			/>
			<TooltipContent id={id} role="tooltip" sideOffset={6}>
				{label}
				{keys && <Kbd>{keys}</Kbd>}
			</TooltipContent>
		</Tooltip>
	);
}
