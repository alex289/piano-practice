import { Share, SquarePlus } from "lucide-react";
import { Button } from "./ui/button";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "./ui/dialog";

export function InstallDialog({
	open,
	onOpenChange,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-sm">
				<DialogHeader>
					<DialogTitle>Install Piano Practice</DialogTitle>
					<DialogDescription>
						Add Piano Practice to your Home Screen to open it full screen and practice offline.
					</DialogDescription>
				</DialogHeader>
				<ol className="grid gap-3 text-sm">
					<li className="flex items-start gap-2.5">
						<Share className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
						<span>
							Tap the <strong>Share</strong> button in your browser toolbar.
						</span>
					</li>
					<li className="flex items-start gap-2.5">
						<SquarePlus className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
						<span>
							Choose <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
						</span>
					</li>
				</ol>
				<DialogFooter>
					<DialogClose render={<Button size="sm" />}>Got it</DialogClose>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
