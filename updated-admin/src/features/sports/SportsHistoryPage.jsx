import { Coins, History, RotateCcw, Trophy } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { formatINR } from "@/lib/utils";
import { PageHeader, Panel, StatCard } from "@/shared/page";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/ui/tabs";

import { BetsTable, ConnectionNote } from "./parts";
import { SPORTS } from "./sports";
import { isOnline, on, openConnection, request } from "./sports-client";

const PAGE = 50;
const ALL = "all";
// What each "Result" choice asks the sportsbook for.
const RESULT = {
  all: {},
  open: { status: "ACCEPTED" },
  won: { outcome: "WON" },
  lost: { outcome: "LOST" },
  void: { outcome: "VOID" },
  rejected: { status: "REJECTED" },
};

// A date box's day, as the start (or the end) of that day in the admin's own time.
const dayStart = (value) => (value ? new Date(`${value}T00:00:00`).toISOString() : undefined);
const dayEnd = (value) => (value ? new Date(new Date(`${value}T00:00:00`).getTime() + 86_400_000).toISOString() : undefined);
const isoDay = (date) => new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

/** A link's own filters (?sport=, ?inPlay=1, from a sport's page) start the page afresh. */
export default function SportsHistoryPage() {
  const [params] = useSearchParams();
  return <BetHistory key={params.toString()} params={params} />;
}

/** Every sports bet this panel's players placed: find bets by sport, in-play, result, player and dates. */
function BetHistory({ params }) {
  const [sport, setSport] = useState(params.get("sport") ?? ALL);
  const [when, setWhen] = useState(params.get("inPlay") ? "inplay" : ALL);
  const [result, setResult] = useState(ALL);
  const [player, setPlayer] = useState("");
  const [from, setFrom] = useState(() => isoDay(new Date(Date.now() - 6 * 86_400_000)));
  const [to, setTo] = useState(() => isoDay(new Date()));
  const [bets, setBets] = useState(null);
  const [next, setNext] = useState(null);
  const [totals, setTotals] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const filter = JSON.stringify({
    ...(sport !== ALL && { sport }),
    ...(when !== ALL && { inPlay: when === "inplay" }),
    ...RESULT[result],
    ...(player.trim() && { userId: player.trim() }),
    ...(from && { from: dayStart(from) }),
    ...(to && { to: dayEnd(to) }),
  });

  const load = useCallback(
    async (before) => {
      const wanted = JSON.parse(filter);
      setBusy(true);
      const reply = await request("bets:list", { ...wanted, limit: PAGE, ...(before && { before }) });
      setBusy(false);
      if (!reply.ok) return setError(reply.message ?? "Could not read the bets.");
      setError(null);
      setBets((list) => (before ? [...(list ?? []), ...reply.bets] : reply.bets));
      setNext(reply.next);
      if (!before) {
        // The range's totals: bets that were taken (open or settled), not the ones refused.
        const { userId, status, ...scope } = wanted;
        const sums = userId || status === "REJECTED" ? null : await request("overview", { ...scope, from: scope.from ?? new Date(0).toISOString() });
        setTotals(sums?.ok ? sums.period : null);
      }
    },
    [filter],
  );

  useEffect(() => openConnection(), []);
  useEffect(() => {
    setBets(null);
    if (isOnline()) load();
    return on("connect", () => load());
  }, [load]);

  // What the wallets gave up (a lay gives up its liability, not its stake) less what came back.
  const house = totals ? totals.held - totals.paid : null;
  return (
    <div>
      <PageHeader
        title="Sports bet history"
        description="Every sports bet your players placed, settled or not. Narrow it by sport, in-play, result, player or dates."
        actions={
          <Button variant="outline" size="sm" onClick={() => load()} disabled={busy}>
            <RotateCcw className="size-4" /> Refresh
          </Button>
        }
      />
      <ConnectionNote />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Bets taken" value={totals ? totals.bets : "—"} hint={totals ? `${totals.open} still open` : "For the filters below"} icon={History} />
        <StatCard label="Taken from wallets" value={totals ? formatINR(totals.held) : "—"} hint={totals ? `Stakes ${formatINR(totals.staked)} (a lay takes its liability)` : "Stakes on bets taken"} icon={Coins} />
        <StatCard label="Returned to players" value={totals ? formatINR(totals.paid) : "—"} hint="Wins and refunds" icon={Trophy} />
        <StatCard
          label="Kept by the house"
          value={house === null ? "—" : formatINR(house)}
          tone={house === null ? "default" : house >= 0 ? "success" : "danger"}
          hint={totals?.open ? "Open bets count as taken until they settle" : "Taken less returned"}
          icon={Coins}
        />
      </div>
      <Panel
        title={bets ? `${bets.length}${next ? "+" : ""} bet${bets.length === 1 ? "" : "s"}` : "Bets"}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select value={sport} onValueChange={setSport}>
              <SelectTrigger className="h-9 w-full sm:w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All sports</SelectItem>
                {SPORTS.map((s) => (
                  <SelectItem key={s.code} value={s.code}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Tabs value={when} onValueChange={setWhen}>
              <TabsList>
                <TabsTrigger value={ALL}>All</TabsTrigger>
                <TabsTrigger value="prematch">Pre-match</TabsTrigger>
                <TabsTrigger value="inplay">In-play</TabsTrigger>
              </TabsList>
            </Tabs>
            <Select value={result} onValueChange={setResult}>
              <SelectTrigger className="h-9 w-full sm:w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any result</SelectItem>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="won">Won</SelectItem>
                <SelectItem value="lost">Lost</SelectItem>
                <SelectItem value="void">Void</SelectItem>
                <SelectItem value="rejected">Not placed</SelectItem>
              </SelectContent>
            </Select>
            <Input value={player} onChange={(e) => setPlayer(e.target.value)} placeholder="Player id" className="h-9 w-full font-mono text-xs sm:w-52" />
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 w-[9.5rem]" aria-label="From" />
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 w-[9.5rem]" aria-label="To" />
          </div>
        }
        bodyClassName="p-0"
      >
        {error ? <p className="p-4 text-sm text-destructive">{error}</p> : <BetsTable bets={bets} />}
        {next && (
          <div className="flex justify-center border-t p-3">
            <Button variant="outline" size="sm" disabled={busy} onClick={() => load(next)}>
              Show older bets
            </Button>
          </div>
        )}
      </Panel>
    </div>
  );
}
