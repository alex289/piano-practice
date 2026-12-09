import { History as HistoryIcon, ListMusic } from "lucide-react";
import type { ReactNode } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "./ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";

export type SessionTab = "history" | "queue";

/** Side sheet holding practice history and the practice queue. */
export function SessionDrawer({
	open,
	onOpenChange,
	tab,
	onTabChange,
	queueCount,
	history,
	queue,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	tab: SessionTab;
	onTabChange: (tab: SessionTab) => void;
	queueCount: number;
	history: ReactNode;
	queue: ReactNode;
}) {
	return (
		<Sheet open={open} onOpenChange={onOpenChange}>
			<SheetContent
				side="right"
				className="w-[min(24rem,calc(100vw-2.5rem))] gap-0 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] sm:max-w-sm"
			>
				<Tabs
					value={tab}
					onValueChange={(value) => onTabChange(value as SessionTab)}
					className="min-h-0 flex-1 gap-0"
				>
					<SheetHeader className="border-b border-border py-3 pr-14">
						<SheetTitle className="sr-only">Practice history and queue</SheetTitle>
						<TabsList className="w-full">
							<TabsTrigger value="history">
								<HistoryIcon /> History
							</TabsTrigger>
							<TabsTrigger value="queue">
								<ListMusic /> Queue
								{queueCount > 0 && (
									<span className="font-mono text-xs text-muted-foreground tabular-nums">
										{queueCount}
									</span>
								)}
							</TabsTrigger>
						</TabsList>
					</SheetHeader>
					<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
						<TabsContent value="history">{history}</TabsContent>
						<TabsContent value="queue">{queue}</TabsContent>
					</div>
				</Tabs>
			</SheetContent>
		</Sheet>
	);
}
