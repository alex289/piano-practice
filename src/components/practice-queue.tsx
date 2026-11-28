import { ChevronDown, ChevronUp, ListMusic, Play, Square, X } from "lucide-react";
import { detailFor, titleFor } from "../practice/exercises";
import type { usePracticeQueue } from "../practice/use-practice-queue";
import { Button } from "./ui/button";

export function PracticeQueue({
	queue,
	busy,
	complete,
	autoAdvance,
	toggleAutoAdvance,
	start,
	end,
}: {
	queue: ReturnType<typeof usePracticeQueue>;
	busy: boolean;
	complete: boolean;
	autoAdvance: boolean;
	toggleAutoAdvance: () => void;
	start: () => void;
	end: () => void;
}) {
	const { items, position } = queue;
	const running = position !== null;
	const finished = complete && position === items.length - 1;

	if (!items.length) {
		return (
			<div className="flex flex-col items-start gap-2.5 pt-4 text-sm text-muted-foreground">
				<span className="grid size-9 place-items-center rounded-lg bg-muted">
					<ListMusic size={19} />
				</span>
				<p>
					Use <strong>Add to queue</strong> in Exercise setup to build a practice session.
				</p>
			</div>
		);
	}

	return (
		<div className="mt-4 space-y-3">
			<ol
				aria-label="Queued exercises"
				className="max-h-64 divide-y divide-border overflow-auto rounded-md border border-border"
			>
				{items.map((entry, index) => (
					<li
						key={entry.id}
						aria-current={index === position ? "step" : undefined}
						className="flex items-center gap-2 px-2 py-2 aria-[current=step]:bg-brand-soft"
					>
						<span className="w-5 shrink-0 text-right font-mono text-xs text-muted-foreground">
							{index + 1}.
						</span>
						<div className="min-w-0 flex-1 text-sm">
							<strong className="block truncate">{titleFor(entry.settings)}</strong>
							<span className="line-clamp-2 text-xs text-muted-foreground">
								{detailFor(entry.settings)}
							</span>
						</div>
						{!running && (
							<div className="flex shrink-0 gap-0.5">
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
			<label className="flex items-center gap-2 text-sm text-muted-foreground">
				<input
					type="checkbox"
					className="accent-primary"
					checked={autoAdvance}
					onChange={toggleAutoAdvance}
				/>
				Auto-advance after results
			</label>
			{running ? (
				<div className="flex flex-wrap items-center justify-between gap-2">
					<p role="status" className="text-xs text-muted-foreground">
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
				<Button size="sm" disabled={busy} onClick={start}>
					<Play /> Start queue
				</Button>
			)}
		</div>
	);
}
