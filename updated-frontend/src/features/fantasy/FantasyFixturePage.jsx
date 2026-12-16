import { Crown, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { ConnectionNote } from "@/features/sports/SportsPage";
import { scoreText, sportName, startText } from "@/features/sports/labels";
import { notifyError, notifySuccess } from "@/lib/notify";
import { cn, formatINR } from "@/lib/utils";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { EmptyState } from "@/ui/empty-state";
import { Skeleton } from "@/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/tabs";

import { ContestCard, EntryRow } from "./parts";
import { pointsText, teamTotal } from "./rules";
import { joinContest, useFantasyFixture } from "./use-fantasy";

/** Spots held by the player in a contest: joined, or waiting for the wallet. */
const holding = (entries, contestId) => entries.filter((e) => e.contestId === contestId && (e.status === "JOINED" || e.status === "PENDING" || e.status === "SETTLED"));

function TeamCard({ team, data, editable, fixtureId }) {
  const name = (id) => data.players.find((p) => p.id === id)?.name ?? "—";
  const sides = ["home", "away"].map((side) => team.playerIds.filter((id) => data.players.find((p) => p.id === id)?.side === side).length);
  return (
    <article className="surface-panel space-y-2 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold">{team.name}</p>
          <p className="text-xs text-muted-foreground">
            {data.fixture.home} {sides[0]} · {data.fixture.away} {sides[1]}
          </p>
        </div>
        {editable ? (
          <Button asChild size="sm" variant="outline">
            <Link to={`/fantasy/${fixtureId}/team/${team.id}`}>
              <Pencil className="size-3.5" /> Edit
            </Link>
          </Button>
        ) : (
          <span className="shrink-0 font-display text-lg font-bold tabular-nums text-primary">{pointsText(teamTotal(data.rules, team, data.players))} pts</span>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-lg bg-muted/60 px-3 py-2">
          <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Captain · {data.rules.captainMultiplier}×</dt>
          <dd className="truncate font-medium">{name(team.captainId)}</dd>
        </div>
        <div className="rounded-lg bg-muted/60 px-3 py-2">
          <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Vice-captain · {data.rules.viceMultiplier}×</dt>
          <dd className="truncate font-medium">{name(team.viceCaptainId)}</dd>
        </div>
      </dl>
    </article>
  );
}

/** Choose which of the player's teams to enter. */
function JoinDialog({ contest, data, onClose }) {
  const [teamId, setTeamId] = useState(null);
  const [busy, setBusy] = useState(false);
  if (!contest) return null;
  const inAlready = new Set(holding(data.entries, contest.id).map((e) => e.teamId));
  const free = data.teams.filter((t) => !inAlready.has(t.id));
  const chosen = free.find((t) => t.id === teamId) ?? free[0];
  const name = (id) => data.players.find((p) => p.id === id)?.name ?? "—";

  const submit = async () => {
    setBusy(true);
    const reply = await joinContest(contest.id, chosen.id);
    setBusy(false);
    if (!reply.ok) return notifyError(reply.message);
    notifySuccess(reply.waiting ? "Your entry is being processed. See My contests." : `You're in: ${contest.name}`);
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Join {contest.name}</DialogTitle>
          <DialogDescription>
            {formatINR(contest.entryFee)} is taken from your wallet. It is returned if the contest does not go ahead.
          </DialogDescription>
        </DialogHeader>
        <ul className="max-h-64 space-y-2 overflow-y-auto">
          {free.map((team) => (
            <li key={team.id}>
              <button
                type="button"
                onClick={() => setTeamId(team.id)}
                aria-pressed={team.id === chosen?.id}
                className={cn("flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors", team.id === chosen?.id ? "border-primary bg-primary/10" : "border-border hover:border-primary/40")}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{team.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    C {name(team.captainId)} · VC {name(team.viceCaptainId)}
                  </span>
                </span>
                <span className={cn("size-4 shrink-0 rounded-full border-2", team.id === chosen?.id ? "border-primary bg-primary" : "border-muted-foreground")} />
              </button>
            </li>
          ))}
        </ul>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={busy || !chosen} onClick={submit}>
            {busy ? "Joining…" : `Join ${formatINR(contest.entryFee)}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// One match in Fantasy: its contests, and the player's teams for it.
export default function FantasyFixturePage() {
  const { fixtureId } = useParams();
  const navigate = useNavigate();
  const { data, missing } = useFantasyFixture(fixtureId);
  const [joining, setJoining] = useState(null);

  if (missing) return <EmptyState className="m-6" icon={Crown} title="This match is no longer available" />;
  if (!data) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-4">
        <ConnectionNote />
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-48 rounded-xl" />
      </div>
    );
  }
  const { fixture, rules, contests, teams, entries } = data;
  if (!rules) return <EmptyState className="m-6" icon={Crown} title="Fantasy is not available for this match" />;

  const open = fixture.status === "SCHEDULED";
  const canBuild = open && teams.length < rules.maxTeams;
  const order = { OPEN: 0, LIVE: 0, SETTLED: 1, CANCELLED: 2 };
  const shown = [...contests].sort((a, b) => order[a.status] - order[b.status]);

  const join = (contest) => {
    const mine = holding(entries, contest.id);
    const free = teams.filter((t) => !mine.some((e) => e.teamId === t.id));
    // No team to enter yet: build one, then come back to this contest.
    if (free.length === 0) return navigate(`/fantasy/${fixtureId}/team?join=${contest.id}`);
    setJoining(contest);
  };
  const joinable = (contest) => open && fixture.bettable && contest.status === "OPEN" && contest.entries < contest.maxEntries && holding(entries, contest.id).length < contest.maxEntriesPerUser && (canBuild || teams.some((t) => !holding(entries, contest.id).some((e) => e.teamId === t.id)));

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4">
      <ConnectionNote />
      <section className="surface-panel space-y-2 p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs text-muted-foreground">
            {sportName(fixture.sport)} · {fixture.competition}
          </span>
          {fixture.inPlay ? (
            <Badge variant="destructive" className="gap-1.5">
              <span className="size-1.5 animate-pulse rounded-full bg-current" />
              Live
            </Badge>
          ) : (
            <span className="shrink-0 text-xs text-muted-foreground">{open ? startText(fixture.startTime) : "Finished"}</span>
          )}
        </div>
        <h1 className="text-lg font-semibold">
          {fixture.home} <span className="font-normal text-muted-foreground">v</span> {fixture.away}
        </h1>
        <p className="text-sm text-muted-foreground">
          {open
            ? `Pick ${rules.teamSize} players, at most ${rules.maxPerSide} from one team. Teams lock when the match starts.`
            : [scoreText(fixture.scoreboard), fixture.scoreboard?.text].filter(Boolean).join(" · ") || "Teams are locked."}
        </p>
      </section>

      <Tabs defaultValue="contests">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList className="max-w-full overflow-x-auto">
            {[
              ["contests", "Contests", contests.length],
              ["teams", "My teams", teams.length],
              ["entries", "My entries", entries.length],
            ].map(([value, label, n]) => (
              <TabsTrigger key={value} value={value} className="gap-1.5">
                {label} <span className="tabular-nums opacity-70">{n}</span>
              </TabsTrigger>
            ))}
          </TabsList>
          {canBuild && (
            <Button asChild size="sm" className="shrink-0">
              <Link to={`/fantasy/${fixtureId}/team`}>
                <Plus className="size-4" /> Create team
              </Link>
            </Button>
          )}
        </div>

        <TabsContent value="contests" className="mt-4">
          {shown.length === 0 ? (
            <EmptyState icon={Crown} title="No contests for this match" className="surface-panel" />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {shown.map((contest) => (
                <ContestCard key={contest.id} contest={contest} mine={holding(entries, contest.id).length} onJoin={joinable(contest) ? () => join(contest) : undefined} />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="teams" className="mt-4">
          {teams.length === 0 ? (
            <EmptyState icon={Crown} title="No teams yet" description={open ? "Create a team to join a contest." : "You did not build a team for this match."} className="surface-panel" />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {teams.map((team) => (
                <TeamCard key={team.id} team={team} data={data} editable={open} fixtureId={fixtureId} />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="entries" className="mt-4">
          <section className="surface-panel overflow-hidden">
            {entries.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-muted-foreground">The contests you join for this match appear here.</p>
            ) : (
              <ul className="divide-y divide-border">
                {entries.map((entry) => (
                  <EntryRow key={entry.id} entry={entry} showMatch={false} />
                ))}
              </ul>
            )}
          </section>
        </TabsContent>
      </Tabs>

      <JoinDialog contest={joining} data={data} onClose={() => setJoining(null)} />
    </div>
  );
}
