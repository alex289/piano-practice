import { Clock3, History as HistoryIcon, LockKeyhole, LogIn } from "lucide-react";
import { useState } from "react";
import type { History } from "../practice/history";
import { accuracy, detailFor, titleFor, type Settings } from "../practice/exercises";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";

export function elapsed(ms: number) {
	const seconds = Math.floor(ms / 1000);
	return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function HistoryPanel({
	history,
	error,
	retry,
	signIn,
	load,
}: {
	history: History | null;
	error: string;
	retry: () => void;
	signIn: () => void;
	load: (settings: Settings) => void;
}) {
	const [filter, setFilter] = useState("all");
	const rows = history?.attempts.filter(
		(attempt) => filter === "all" || filter === attempt.settings.mode,
	);
	return (
		<aside className="min-w-0 rounded-xl border border-border bg-card [grid-area:history] p-5 short-desktop:py-3 max-[680px]:p-3">
			<div className="flex items-center gap-2.5 text-[.96rem] font-semibold tracking-tight [&>svg]:text-brand">
				<HistoryIcon size={18} />
				<h2>Recent attempts</h2>
			</div>
			{error && (
				<div
					className="mt-4 grid justify-items-start gap-1.5 text-sm leading-relaxed text-muted-foreground"
					role="status"
				>
					<p>{error}</p>
					<Button size="sm" variant="outline" onClick={retry}>
						Retry
					</Button>
				</div>
			)}
			{!history && !error && (
				<p className="mt-4 text-sm leading-relaxed text-muted-foreground">Loading history…</p>
			)}
			{history && !history.user && (
				<div className="flex flex-col items-start gap-2.5 py-4 max-[1100px]:pb-0">
					<span className="grid size-9 place-items-center rounded-lg bg-muted text-muted-foreground">
						<LockKeyhole size={19} />
					</span>
					<h3 className="font-semibold">Keep your progress</h3>
					<p className="text-sm leading-relaxed text-muted-foreground">
						{history.authProviderId
							? "Sign in with SSO to save your practice attempts."
							: "You’re practicing as a guest. Configure an OIDC provider to save your attempts."}
					</p>
					{history.authProviderId && (
						<Button variant="outline" size="sm" onClick={signIn}>
							<LogIn /> Sign in with SSO
						</Button>
					)}
				</div>
			)}
			{history?.user && (
				<>
					<select
						className="mt-4 w-full min-h-9 appearance-none rounded-md border border-border bg-background py-1.5 pl-2.5 pr-7 text-sm bg-size-[14px] bg-position-[right_8px_center] bg-no-repeat bg-[image:var(--select-chevron)]"
						aria-label="Filter recent attempts"
						value={filter}
						onChange={(event) => setFilter(event.target.value)}
					>
						<option value="all">All exercises</option>
						<option value="scale">Scales</option>
						<option value="chord">Chords</option>
						<option value="rhythm">Rhythm</option>
						<option value="lick">Licks</option>
					</select>
					{!rows?.length && (
						<p className="mt-4 text-sm leading-relaxed text-muted-foreground">
							{filter === "all"
								? "Complete an exercise to see it here."
								: "No attempts in this category."}
						</p>
					)}
					<ul className="mt-2 -mx-1 max-h-[345px] overflow-auto short-desktop:max-h-[30dvh]">
						{rows?.map((row) => {
							const score = accuracy(row.correct, row.mistakes);
							return (
								<li key={row.id}>
									<button
										onClick={() => load(row.settings)}
										title="Practice this exercise again"
										className="flex w-full items-center justify-between gap-1.5 border-b border-border px-1 py-2.5 text-left hover:bg-muted"
									>
										<span className="grid min-w-0 gap-0.5">
											<strong className="text-sm font-semibold">{titleFor(row.settings)}</strong>
											<small className="flex items-center gap-1 text-xs text-muted-foreground">
												{detailFor(row.settings)}
											</small>
										</span>
										<span className="grid min-w-0 justify-items-end gap-0.5">
											<Badge
												variant="outline"
												className="data-[grade=correct]:text-success data-[grade=wrong]:text-destructive data-[grade=timing]:text-warning"
												data-grade={score >= 90 ? "correct" : score >= 70 ? "timing" : "wrong"}
											>
												{score}%
											</Badge>
											<small className="flex items-center gap-1 text-xs text-muted-foreground">
												<Clock3 size={12} /> {elapsed(row.elapsedMs)}
											</small>
										</span>
									</button>
								</li>
							);
						})}
					</ul>
				</>
			)}
		</aside>
	);
}
