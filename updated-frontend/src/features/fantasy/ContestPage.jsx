import { ArrowLeft, Crown } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import { ConnectionNote } from "@/features/sports/SportsPage";
import { notifyError } from "@/lib/notify";
import { cn, formatINR } from "@/lib/utils";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { EmptyState } from "@/ui/empty-state";
import { Skeleton } from "@/ui/skeleton";

import { Spots, poolOf } from "./parts";
import { CONTEST_STATE, ordinal, pointsText, roleName } from "./rules";
import { useContest, viewTeam } from "./use-fantasy";

function TeamDialog({ view, onClose }) {
  if (!view) return null;
  const mark = (id) => (id === view.team.captainId ? "C" : id === view.team.viceCaptainId ? "VC" : null);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{view.team.name}</DialogTitle>
          <DialogDescription>
            {view.owner} · {pointsText(view.team.points)} points
          </DialogDescription>
        </DialogHeader>
        <ul className="max-h-80 divide-y divide-border overflow-y-auto">
          {[...view.players]
            .sort((a, b) => b.points - a.points)
            .map((player) => (
              <li key={player.id} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{player.name}</span>
                  <span className="block text-xs text-muted-foreground">{roleName(player.role)}</span>
                </span>
                {mark(player.id) && <Badge>{mark(player.id)}</Badge>}
                <span className="w-14 shrink-0 text-right text-sm font-semibold tabular-nums">{pointsText(player.points)}</span>
              </li>
            ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

// One contest: what it pays and its standings, moving live while the match is played.
export default function ContestPage() {
  const { contestId } = useParams();
  const { data, missing } = useContest(contestId);
  const [view, setView] = useState(null);

  if (missing) return <EmptyState className="m-6" icon={Crown} title="This contest is no longer available" />;
  if (!data) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <ConnectionNote />
        <Skeleton className="h-36 rounded-xl" />
        <Skeleton className="h-48 rounded-xl" />
      </div>
    );
  }
  const { contest, fixture, leaderboard, entries } = data;
  const state = CONTEST_STATE[contest.status];
  const mine = new Set(entries.map((e) => e.id));
  const pool = poolOf(contest);
  const open = contest.status === "OPEN";

  const show = async (row) => {
    const reply = await viewTeam(row.teamId);
    if (!reply.ok) return notifyError(reply.message);
    setView(reply);
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <ConnectionNote />
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="icon" className="size-9 shrink-0">
          <Link to={`/fantasy/${fixture.id}`} aria-label="Back to the match">
            <ArrowLeft />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-semibold">{contest.name}</h1>
          <p className="truncate text-xs text-muted-foreground">
            {fixture.home} v {fixture.away}
            {fixture.inPlay && fixture.scoreboard?.text ? ` · ${fixture.scoreboard.text}` : ""}
          </p>
        </div>
        <Badge variant={state.variant} className="shrink-0">
          {state.label}
        </Badge>
      </div>

      <section className="surface-panel space-y-4 p-4">
        <div className="grid grid-cols-3 gap-3">
          {[
            ["Prize pool", formatINR(pool)],
            ["Entry", formatINR(contest.entryFee)],
            ["Teams", `${contest.entries.toLocaleString("en-IN")}/${contest.maxEntries.toLocaleString("en-IN")}`],
          ].map(([label, value], i) => (
            <div key={label} className="min-w-0">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
              <p className={cn("truncate font-display text-lg font-bold tabular-nums", i === 0 && "text-primary")}>{value}</p>
            </div>
          ))}
        </div>
        <Spots contest={contest} />
        {contest.status === "CANCELLED" && <p className="text-sm text-muted-foreground">{contest.cancelReason ?? "This contest was cancelled and the entry fees returned."}</p>}
        {contest.status !== "CANCELLED" && (
          <div>
            <p className="mb-1.5 text-xs text-muted-foreground">{open && !contest.isGuaranteed ? "Prizes if the contest fills (the pool follows the teams that join)" : "Prizes"}</p>
            <ul className="flex flex-wrap gap-2">
              {contest.prizeTable.map((band) => (
                <li key={band.from} className="rounded-lg bg-muted/60 px-3 py-1.5 text-sm">
                  <span className="text-muted-foreground">{band.from === band.to ? ordinal(band.from) : `${ordinal(band.from)}–${ordinal(band.to)}`}</span> <b className="tabular-nums">{formatINR((pool * band.percent) / 100)}</b>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="surface-panel overflow-hidden">
        <header className="flex items-center justify-between gap-3 border-b px-4 py-2.5">
          <h2 className="text-sm font-semibold">{contest.status === "SETTLED" ? "Final standings" : "Standings"}</h2>
          <span className="text-xs text-muted-foreground">{open ? "Teams can be seen once the match starts" : "Tap a team to see its players"}</span>
        </header>
        {leaderboard.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">No team has joined yet.</p>
        ) : (
          <ol className="divide-y divide-border">
            {leaderboard.map((row) => (
              <li key={row.entryId}>
                <button type="button" onClick={() => show(row)} className={cn("flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-accent/30", mine.has(row.entryId) && "bg-primary/10")}>
                  <span className="w-8 shrink-0 font-display text-sm font-bold tabular-nums text-muted-foreground">{row.rank}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {row.teamName} {mine.has(row.entryId) && <span className="text-xs font-medium text-primary">· You</span>}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">{row.userName}</span>
                  </span>
                  {row.prize > 0 && <Badge variant="success">Won {formatINR(row.prize)}</Badge>}
                  <span className="w-16 shrink-0 text-right text-sm font-semibold tabular-nums">{pointsText(row.points)}</span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>

      <TeamDialog view={view} onClose={() => setView(null)} />
    </div>
  );
}
