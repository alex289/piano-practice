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
				<ol className="grid gap-3 text-sm text-secondary-foreground">
					<li className="flex items-start gap-3">
						<Share className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
						<span>
							Tap the <strong className="font-medium text-foreground">Share</strong> button in your
							browser toolbar.
						</span>
					</li>
					<li className="flex items-start gap-3">
						<SquarePlus
							className="mt-0.5 size-4 shrink-0 text-muted-foreground"
							aria-hidden="true"
						/>
						<span>
							Choose <strong className="font-medium text-foreground">Add to Home Screen</strong>,
							then tap <strong className="font-medium text-foreground">Add</strong>.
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
