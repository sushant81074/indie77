import { ChevronRight, Crown } from "lucide-react";
import { Link } from "react-router-dom";

import { ConnectionNote } from "@/features/sports/SportsPage";
import { scoreText, sportName, startText } from "@/features/sports/labels";
import { useSportsStatus } from "@/features/sports/use-sports";
import { formatINR } from "@/lib/utils";
import { Badge } from "@/ui/badge";
import { EmptyState } from "@/ui/empty-state";
import { Skeleton } from "@/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/tabs";

import { EntryRow } from "./parts";
import { useFantasyLobby, useMyEntries } from "./use-fantasy";

/** A match with contests: who plays, when, and what there is to win. */
function MatchCard({ row }) {
  const { fixture } = row;
  return (
    <Link to={`/fantasy/${fixture.id}`} className="surface-panel block space-y-3 p-4 transition-colors hover:border-primary/40">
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
          <span className="shrink-0 text-xs text-muted-foreground">{startText(fixture.startTime)}</span>
        )}
      </div>
      <p className="truncate font-semibold">
        {fixture.home} <span className="font-normal text-muted-foreground">v</span> {fixture.away}
      </p>
      {fixture.inPlay && <p className="truncate text-xs text-muted-foreground">{[scoreText(fixture.scoreboard), fixture.scoreboard?.text].filter(Boolean).join(" · ")}</p>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <span className="font-semibold text-primary">Win up to {formatINR(row.topPrizePool)}</span>
        <span className="text-muted-foreground">
          {row.contests} contest{row.contests === 1 ? "" : "s"} · from {formatINR(row.lowestEntryFee)}
        </span>
        <span className="ml-auto inline-flex items-center gap-1 font-medium">
          {row.mine > 0 ? `You're in ${row.mine}` : fixture.inPlay ? "Follow" : "Build a team"} <ChevronRight className="size-3.5" />
        </span>
      </div>
    </Link>
  );
}

function Matches() {
  const rows = useFantasyLobby();
  if (!rows) {
    return (
      <div className="grid gap-3 md:grid-cols-2">
        {[0, 1].map((i) => (
          <Skeleton key={i} className="h-32 rounded-xl" />
        ))}
      </div>
    );
  }
  if (rows.length === 0) return <EmptyState icon={Crown} title="No fantasy contests right now" description="Contests open as soon as a match's squads are announced." className="surface-panel" />;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {rows.map((row) => (
        <MatchCard key={row.fixture.id} row={row} />
      ))}
    </div>
  );
}

function MyContests() {
  const entries = useMyEntries();
  if (!entries) return <Skeleton className="h-24 rounded-xl" />;
  if (entries.length === 0) return <p className="px-4 py-6 text-center text-sm text-muted-foreground">The contests you join appear here.</p>;
  return (
    <ul className="divide-y divide-border">
      {entries.map((entry) => (
        <EntryRow key={entry.id} entry={entry} />
      ))}
    </ul>
  );
}

// Fantasy: pick a team from a match's two squads, enter it in a contest, and
// win a share of the prize pool on how its players do.
export default function FantasyPage() {
  if (useSportsStatus() === "off") return <EmptyState className="m-6" icon={Crown} title="Fantasy is not available right now" description="Please check back later." />;
  return (
    <div className="mx-auto w-full max-w-5xl space-y-4">
      <ConnectionNote />
      <Tabs defaultValue="matches">
        <TabsList>
          <TabsTrigger value="matches">Matches</TabsTrigger>
          <TabsTrigger value="mine">My contests</TabsTrigger>
        </TabsList>
        <TabsContent value="matches" className="mt-4">
          <Matches />
        </TabsContent>
        <TabsContent value="mine" className="mt-4">
          <section className="surface-panel overflow-hidden">
            <MyContests />
          </section>
        </TabsContent>
      </Tabs>
    </div>
  );
}
