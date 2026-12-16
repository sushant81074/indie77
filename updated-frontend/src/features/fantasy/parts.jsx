import { ChevronRight, Trophy, Users } from "lucide-react";
import { Link } from "react-router-dom";

import { cn, formatINR } from "@/lib/utils";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";

import { CONTEST_STATE, ENTRY_STATE, ordinal, pointsText } from "./rules";

const Stat = ({ label, value, strong }) => (
  <div className="min-w-0">
    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
    <p className={cn("truncate font-display font-bold tabular-nums", strong ? "text-lg text-primary" : "text-base")}>{value}</p>
  </div>
);

/** How full a contest is. */
export function Spots({ contest }) {
  const left = contest.maxEntries - contest.entries;
  return (
    <div className="space-y-1">
      <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={contest.maxEntries} aria-valuenow={contest.entries} aria-label="Spots taken">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.min(100, (contest.entries / contest.maxEntries) * 100)}%` }} />
      </div>
      <div className="flex justify-between text-[11px] tabular-nums text-muted-foreground">
        <span>{contest.status === "OPEN" ? (left > 0 ? `${left.toLocaleString("en-IN")} spot${left === 1 ? "" : "s"} left` : "Full") : `${contest.entries.toLocaleString("en-IN")} team${contest.entries === 1 ? "" : "s"}`}</span>
        <span>{contest.maxEntries.toLocaleString("en-IN")} spots</span>
      </div>
    </div>
  );
}

/** While a contest is open it advertises what it pays if it fills; afterwards, what it actually pays. */
export const poolOf = (contest) => (contest.status === "OPEN" ? contest.maxPrizePool : contest.prizePool);

/**
 * A contest on a match's page: what it costs, what it pays, how full it is.
 * `mine` is how many of the player's teams are in; `onJoin` is absent when it cannot be joined.
 */
export function ContestCard({ contest, mine = 0, onJoin }) {
  const state = CONTEST_STATE[contest.status];
  return (
    <article className="surface-panel relative space-y-3 p-4 transition-colors hover:border-primary/40">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link to={`/fantasy/contest/${contest.id}`} className="block truncate font-semibold outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:ring-2 focus-visible:after:ring-ring">
            {contest.name}
          </Link>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <span>{contest.prizes.length === 1 ? "Winner takes all" : `${contest.prizes.length} prizes`}</span>
            {contest.maxEntriesPerUser > 1 && <span>· up to {contest.maxEntriesPerUser} teams each</span>}
            {contest.isGuaranteed && <span>· guaranteed</span>}
          </p>
        </div>
        <Badge variant={state.variant} className="shrink-0">
          {state.label}
        </Badge>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Prize pool" value={formatINR(poolOf(contest))} strong />
        <Stat label="Entry" value={formatINR(contest.entryFee)} />
        {contest.status === "OPEN" ? <Stat label="1st prize" value={formatINR(contest.prizes[0])} /> : <Stat label="Teams" value={contest.entries.toLocaleString("en-IN")} />}
      </div>
      <Spots contest={contest} />

      {contest.status === "CANCELLED" && contest.cancelReason && <p className="text-xs text-muted-foreground">{contest.cancelReason}</p>}
      <div className="relative z-10 flex items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">{mine > 0 ? `You have ${mine} team${mine === 1 ? "" : "s"} in` : contest.status === "OPEN" ? "Not joined yet" : ""}</span>
        {onJoin ? (
          <Button size="sm" onClick={onJoin}>
            Join {formatINR(contest.entryFee)}
          </Button>
        ) : (
          <span className="inline-flex items-center gap-0.5 text-xs font-medium text-primary">
            {contest.status === "OPEN" ? "View" : "Standings"} <ChevronRight className="size-3.5" />
          </span>
        )}
      </div>
    </article>
  );
}

/** One of the player's entries, as a line that opens its contest. */
export function EntryRow({ entry, showMatch = true }) {
  const state = ENTRY_STATE[entry.status];
  const won = entry.status === "SETTLED" && entry.prize > 0;
  return (
    <li className="relative flex items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/30">
      <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", won ? "bg-success/15 text-success" : "bg-muted text-muted-foreground")}>{won ? <Trophy className="size-4" /> : <Users className="size-4" />}</span>
      <div className="min-w-0 flex-1">
        {showMatch && <p className="truncate text-xs text-muted-foreground">{entry.fixtureName}</p>}
        <Link to={`/fantasy/contest/${entry.contestId}`} className="block truncate text-sm font-semibold outline-none after:absolute after:inset-0">
          {entry.contestName}
        </Link>
        <p className="truncate text-xs text-muted-foreground">
          {entry.teamName} · Entry {formatINR(entry.entryFee)}
          {entry.status === "SETTLED" && ` · ${ordinal(entry.rank)} · ${pointsText(entry.points)} pts`}
        </p>
        {entry.status === "REJECTED" && entry.rejectReason && <p className="text-xs text-destructive">{entry.rejectReason}</p>}
      </div>
      <div className="shrink-0 text-right">
        <Badge variant={won ? "success" : state.variant}>{won ? `Won ${formatINR(entry.prize)}` : state.label}</Badge>
      </div>
    </li>
  );
}
