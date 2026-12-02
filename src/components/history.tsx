import { CircleAlert, Clock3, History as HistoryIcon, LockKeyhole, LogIn } from "lucide-react";
import { useState } from "react";
import type { History } from "../practice/history";
import { accuracy, detailFor, titleFor, type Settings } from "../practice/exercises";
import { Button } from "./ui/button";
import { Alert, AlertAction, AlertDescription } from "./ui/alert";
import { Badge } from "./ui/badge";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "./ui/empty";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";

const filters = [
	{ value: "all", label: "All exercises" },
	{ value: "scale", label: "Scales" },
	{ value: "chord", label: "Chords" },
	{ value: "rhythm", label: "Rhythm" },
	{ value: "lick", label: "Licks" },
];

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
		<>
			{error && (
				<Alert className="mt-4 pr-20" role="status">
					<CircleAlert className="text-warning" />
					<AlertDescription>{error}</AlertDescription>
					<AlertAction>
						<Button size="xs" variant="outline" onClick={retry}>
							Retry
						</Button>
					</AlertAction>
				</Alert>
			)}
			{!history && !error && (
				<p className="mt-4 text-sm leading-relaxed text-muted-foreground">Loading history…</p>
			)}
			{history && !history.user && (
				<Empty className="px-0">
					<EmptyHeader>
						<EmptyMedia variant="icon">
							<LockKeyhole />
						</EmptyMedia>
						<EmptyTitle>Keep your progress</EmptyTitle>
						<EmptyDescription>
							{history.authProviderId
								? "Sign in with SSO to save your practice attempts."
								: "You’re practicing as a guest. Configure an OIDC provider to save your attempts."}
						</EmptyDescription>
					</EmptyHeader>
					{history.authProviderId && (
						<EmptyContent>
							<Button variant="outline" size="sm" onClick={signIn}>
								<LogIn /> Sign in with SSO
							</Button>
						</EmptyContent>
					)}
				</Empty>
			)}
			{history?.user && (
				<>
					<Select
						items={filters}
						value={filter}
						onValueChange={(next) => {
							if (next !== null) {
								setFilter(next);
							}
						}}
					>
						<SelectTrigger aria-label="Filter recent attempts" className="mt-4 w-full">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{filters.map((option) => (
								<SelectItem key={option.value} value={option.value}>
									{option.label}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					{!rows?.length && (
						<Empty className="px-0">
							<EmptyHeader>
								<EmptyMedia variant="icon">
									<HistoryIcon />
								</EmptyMedia>
								<EmptyDescription>
									{filter === "all"
										? "Complete an exercise to see it here."
										: "No attempts in this category."}
								</EmptyDescription>
							</EmptyHeader>
						</Empty>
					)}
					<ul className="mt-2 -mx-2">
						{rows?.map((row) => {
							const score = accuracy(row.correct, row.mistakes);
							return (
								<li key={row.id}>
									<button
										onClick={() => load(row.settings)}
										title="Practice this exercise again"
										className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-muted"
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
		</>
	);
}
