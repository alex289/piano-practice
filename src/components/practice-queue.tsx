import { ChevronDown, ChevronUp, ListMusic, ListPlus, Play, Square, X } from "lucide-react";
import { detailFor, titleFor } from "../practice/exercises";
import type { usePracticeQueue } from "../practice/use-practice-queue";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "./ui/empty";

export function PracticeQueue({
	queue,
	busy,
	complete,
	autoAdvance,
	toggleAutoAdvance,
	threshold,
	toggleThreshold,
	start,
	end,
}: {
	queue: ReturnType<typeof usePracticeQueue>;
	busy: boolean;
	complete: boolean;
	autoAdvance: boolean;
	toggleAutoAdvance: () => void;
	threshold: boolean;
	toggleThreshold: () => void;
	start: () => void;
	end: () => void;
}) {
	const { items, position } = queue;
	const running = position !== null;
	const finished = complete && position === items.length - 1;

	if (!items.length) {
		return (
			<Empty className="px-0">
				<EmptyHeader>
					<EmptyMedia variant="icon">
						<ListMusic />
					</EmptyMedia>
					<EmptyTitle>No exercises queued</EmptyTitle>
					<EmptyDescription>
						Set up an exercise, then use <ListPlus className="inline size-4 align-text-bottom" />{" "}
						<strong className="font-medium text-foreground">Add to queue</strong> next to its
						settings to build a session.
					</EmptyDescription>
				</EmptyHeader>
			</Empty>
		);
	}

	return (
		<div className="mt-4 space-y-4">
			<ol
				aria-label="Queued exercises"
				className="divide-y divide-border overflow-hidden rounded-xl border border-border"
			>
				{items.map((entry, index) => (
					<li
						key={entry.id}
						aria-current={index === position ? "step" : undefined}
						className="flex items-center gap-2 px-3 py-2 aria-[current=step]:bg-brand-soft"
					>
						<span className="w-6 shrink-0 text-right font-mono text-xs text-muted-foreground tabular-nums">
							{index + 1}.
						</span>
						<div className="min-w-0 flex-1 text-sm">
							<strong className="block truncate font-medium">{titleFor(entry.settings)}</strong>
							<span className="line-clamp-2 text-xs text-secondary-foreground">
								{detailFor(entry.settings)}
							</span>
						</div>
						{!running && (
							<div className="flex shrink-0 gap-1">
								<Button
									size="icon-xs"
									variant="ghost"
									aria-label={`Move exercise ${index + 1} up`}
									disabled={index === 0}
									onClick={() => queue.move(index, -1)}
								>
									<ChevronUp />
								</Button>
								<Button
									size="icon-xs"
									variant="ghost"
									aria-label={`Move exercise ${index + 1} down`}
									disabled={index === items.length - 1}
									onClick={() => queue.move(index, 1)}
								>
									<ChevronDown />
								</Button>
								<Button
									size="icon-xs"
									variant="ghost"
									aria-label={`Remove exercise ${index + 1}`}
									onClick={() => queue.remove(index)}
								>
									<X />
								</Button>
							</div>
						)}
					</li>
				))}
			</ol>
			<div className="grid gap-2">
				<label className="flex items-center gap-2 text-sm text-secondary-foreground">
					<Checkbox checked={autoAdvance} onCheckedChange={toggleAutoAdvance} />
					Auto-advance after results
				</label>
				<label className="flex items-center gap-2 text-sm text-secondary-foreground data-[disabled=true]:opacity-50">
					<Checkbox checked={threshold} onCheckedChange={toggleThreshold} disabled={!autoAdvance} />
					Only after 90% accuracy or better
				</label>
			</div>
			{running ? (
				<div className="flex flex-wrap items-center justify-between gap-2">
					<p role="status" className="text-xs text-muted-foreground tabular-nums">
						{finished ? "Queue complete" : `Exercise ${position + 1} of ${items.length}`}
					</p>
					<Button size="sm" variant="outline" onClick={end}>
						{finished ? (
							"Done"
						) : (
							<>
								<Square /> End queue
							</>
						)}
					</Button>
				</div>
			) : (
				<div className="flex flex-wrap items-center justify-between gap-2">
					<Button size="sm" disabled={busy} onClick={start}>
						<Play /> Start queue
					</Button>
					<Button size="sm" variant="ghost" className="text-muted-foreground" onClick={queue.clear}>
						Clear queue
					</Button>
				</div>
			)}
		</div>
	);
}
