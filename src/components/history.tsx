import {
	CircleAlert,
	Clock3,
	Download,
	History as HistoryIcon,
	LockKeyhole,
	LogIn,
	Trash2,
	Upload,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
	accuracy,
	detailFor,
	isProgression,
	rootName,
	titleFor,
	type Range,
	type Settings,
} from "../practice/exercises";
import type { KeyProgress } from "../practice/progress";
import type { useHistory, HistoryFilter } from "../practice/use-history";
import { Button } from "./ui/button";
import { Alert, AlertAction, AlertDescription } from "./ui/alert";
import { Badge } from "./ui/badge";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "./ui/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "./ui/empty";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";

const filters: { value: HistoryFilter; label: string }[] = [
	{ value: "all", label: "All exercises" },
	{ value: "scale", label: "Scales" },
	{ value: "chord", label: "Chords" },
	{ value: "rhythm", label: "Rhythm" },
	{ value: "lick", label: "Licks" },
];
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function elapsed(ms: number) {
	const seconds = Math.floor(ms / 1000);
	return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** The exercise's title without its key, such as "Major" or "ii–V–I". */
const familyTitle = (settings: Settings) =>
	settings.mode === "chord" && isProgression(settings.chordDrill)
		? settings.chordDrill
		: titleFor(settings).replace(/^\S+\s/, "");

const grade = (score: number) => (score >= 90 ? "correct" : score >= 70 ? "timing" : "wrong");

/** Best accuracy and clean tempo in each key for the current exercise. */
function KeyGrid({ settings, keys }: { settings: Settings; keys: KeyProgress[] }) {
	return (
		<section className="mt-4" aria-label="Progress by key">
			<h3 className="mb-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
				By key · {familyTitle(settings)}
			</h3>
			<ol className="grid grid-cols-6 gap-1">
				{keys.map((key) => (
					<li
						key={key.root}
						className="grid rounded-md border border-border px-1 py-1 text-center data-[grade=correct]:border-success/40 data-[grade=timing]:border-warning/40 data-[grade=wrong]:border-destructive/40"
						data-grade={key.bestAccuracy === null ? undefined : grade(key.bestAccuracy)}
						title={
							key.attempts
								? `${key.attempts} ${key.attempts === 1 ? "attempt" : "attempts"}`
								: "Not practiced yet"
						}
					>
						<span className="font-mono text-xs font-semibold">{rootName(settings, key.root)}</span>
						<span className="font-mono text-[11px] text-muted-foreground tabular-nums">
							{key.bestAccuracy === null ? "—" : `${key.bestAccuracy}%`}
						</span>
						<span className="font-mono text-[10px] text-muted-foreground tabular-nums">
							{key.bestBpm === null ? " " : `♩${key.bestBpm}`}
						</span>
					</li>
				))}
			</ol>
			<p className="mt-1 text-[11px] text-muted-foreground">
				Best accuracy, and the fastest tempo played at 90% or better.
			</p>
		</section>
	);
}

export function HistoryPanel({
	history,
	settings,
	range,
	open,
	keepLocal,
	signIn,
	load,
}: {
	history: ReturnType<typeof useHistory>;
	settings: Settings;
	/** The keyboard, since it decides how many octaves fit from each root. */
	range: Range;
	open: boolean;
	keepLocal: boolean;
	signIn: () => void;
	load: (settings: Settings) => void;
}) {
	const [confirming, setConfirming] = useState(false);
	const [keys, setKeys] = useState<KeyProgress[] | null>(null);
	const loaded = history.history;
	const { signedIn, attempts } = history;
	const showList = signedIn || (loaded !== null && keepLocal);
	const progress = history.progress;
	const familyChanged = JSON.stringify(settings);
	useEffect(() => {
		if (!open || !showList || settings.mode === "rhythm") {
			return;
		}
		let cancelled = false;
		void (async () => {
			const result = await progress(settings, range);
			if (!cancelled) {
				setKeys(result);
			}
		})();
		return () => {
			cancelled = true;
		};
		// Refetch when the exercise or the stored attempts change.
		// oxlint-disable-next-line react-hooks/exhaustive-deps
	}, [open, showList, familyChanged, range.low, range.high, history.revision]);

	return (
		<>
			{history.error && (
				<Alert className="mt-4 pr-20" role="status">
					<CircleAlert className="text-warning" />
					<AlertDescription>
						{history.error}
						{history.unsaved.length > 0 &&
							` ${history.unsaved.length} ${history.unsaved.length === 1 ? "attempt is" : "attempts are"} waiting to be saved.`}
					</AlertDescription>
					<AlertAction>
						{history.error.startsWith("Your session") ? (
							<Button size="xs" variant="outline" onClick={signIn}>
								Sign in
							</Button>
						) : (
							<Button size="xs" variant="outline" onClick={history.retry}>
								Retry
							</Button>
						)}
					</AlertAction>
				</Alert>
			)}
			{!loaded && !history.error && (
				<p className="mt-4 text-sm leading-relaxed text-muted-foreground">Loading history…</p>
			)}
			{loaded && !signedIn && (
				<Empty className="px-0 pb-2">
					<EmptyHeader>
						<EmptyMedia variant="icon">
							<LockKeyhole />
						</EmptyMedia>
						<EmptyTitle>{keepLocal ? "Saved in this browser" : "Keep your progress"}</EmptyTitle>
						<EmptyDescription>
							{keepLocal
								? loaded.authProviderId
									? "Guest attempts stay on this device. Sign in with SSO to keep them in your account."
									: "Guest attempts stay on this device. Configure an OIDC provider to sync them across devices."
								: "Turn on guest history in Preferences, or sign in to save attempts."}
						</EmptyDescription>
					</EmptyHeader>
					{loaded.authProviderId && (
						<EmptyContent>
							<Button variant="outline" size="sm" onClick={signIn}>
								<LogIn /> Sign in with SSO
							</Button>
						</EmptyContent>
					)}
				</Empty>
			)}
			{signedIn && history.local.length > 0 && (
				<Alert className="mt-4">
					<Upload />
					<AlertDescription>
						{history.local.length} guest{" "}
						{history.local.length === 1 ? "attempt is" : "attempts are"} stored in this browser.
					</AlertDescription>
					<AlertAction>
						<Button size="xs" variant="outline" onClick={history.uploadLocal}>
							Add to account
						</Button>
					</AlertAction>
				</Alert>
			)}
			{showList && (
				<>
					{keys && settings.mode !== "rhythm" && <KeyGrid settings={settings} keys={keys} />}
					<div className="mt-4 flex items-center gap-1.5">
						<Select
							items={filters}
							value={history.filter}
							onValueChange={(next) => {
								if (next !== null) {
									history.setFilter(next);
								}
							}}
						>
							<SelectTrigger aria-label="Filter attempts" className="flex-1">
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
						<DropdownMenu>
							<DropdownMenuTrigger
								render={<Button size="icon" variant="ghost" aria-label="Export history" />}
							>
								<Download />
							</DropdownMenuTrigger>
							<DropdownMenuContent align="end">
								<DropdownMenuItem onClick={() => history.exportHistory("json")}>
									Export as JSON
								</DropdownMenuItem>
								<DropdownMenuItem onClick={() => history.exportHistory("csv")}>
									Export as CSV
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
						<Button
							size="icon"
							variant="ghost"
							aria-label="Delete all history"
							disabled={!attempts.length}
							onClick={() => setConfirming(true)}
						>
							<Trash2 />
						</Button>
					</div>
					{!attempts.length && (
						<Empty className="px-0">
							<EmptyHeader>
								<EmptyMedia variant="icon">
									<HistoryIcon />
								</EmptyMedia>
								<EmptyDescription>
									{history.filter === "all"
										? "Complete an exercise to see it here."
										: "No attempts in this category."}
								</EmptyDescription>
							</EmptyHeader>
						</Empty>
					)}
					<ul className="mt-2 -mx-2">
						{attempts.map((row) => {
							const score = accuracy(row.correct, row.mistakes);
							return (
								<li key={row.id} className="group flex items-center gap-1">
									<button
										onClick={() => load(row.settings)}
										title="Practice this exercise again"
										className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-muted"
									>
										<span className="grid min-w-0 gap-0.5">
											<strong className="text-sm font-semibold">{titleFor(row.settings)}</strong>
											<small className="truncate text-xs text-muted-foreground">
												{detailFor(row.settings)}
											</small>
											<small className="text-[11px] text-muted-foreground">
												<time dateTime={row.createdAt}>
													{dateFormat.format(new Date(row.createdAt))}
												</time>
												{row.settings.mode !== "rhythm" && ` · ${row.settings.bpm} BPM`}
											</small>
										</span>
										<span className="grid shrink-0 justify-items-end gap-0.5">
											<Badge
												variant="outline"
												className="data-[grade=correct]:text-success data-[grade=wrong]:text-destructive data-[grade=timing]:text-warning"
												data-grade={grade(score)}
											>
												{score}%
											</Badge>
											<small className="flex items-center gap-1 text-xs text-muted-foreground">
												<Clock3 size={12} /> {elapsed(row.elapsedMs)}
											</small>
										</span>
									</button>
									<Button
										size="icon-xs"
										variant="ghost"
										className="text-muted-foreground opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 max-md:opacity-100"
										aria-label={`Delete ${titleFor(row.settings)} attempt`}
										onClick={() => history.remove(row.id)}
									>
										<Trash2 />
									</Button>
								</li>
							);
						})}
					</ul>
					{history.hasMore && (
						<Button
							className="w-full"
							size="sm"
							variant="outline"
							disabled={history.loadingMore}
							onClick={() => void history.loadMore()}
						>
							{history.loadingMore ? "Loading…" : "Show older attempts"}
						</Button>
					)}
				</>
			)}
			<Dialog open={confirming} onOpenChange={setConfirming}>
				<DialogContent className="sm:max-w-sm">
					<DialogHeader>
						<DialogTitle>Delete all practice history?</DialogTitle>
						<DialogDescription>
							{signedIn
								? "This permanently removes every saved attempt from your account. Export it first if you want a copy."
								: "This removes every guest attempt stored in this browser."}
						</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
						<Button
							variant="destructive"
							onClick={() => {
								history.removeAll();
								setConfirming(false);
							}}
						>
							Delete all
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	);
}
