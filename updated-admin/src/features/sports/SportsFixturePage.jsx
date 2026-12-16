import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { notifyError } from "@/lib/notify";
import { cn, formatINR } from "@/lib/utils";
import { PageHeader, Panel } from "@/shared/page";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { EmptyState } from "@/ui/empty-state";
import { Switch } from "@/ui/switch";

import { reasonText, resultText } from "./labels";
import { BetsTable, ConnectionNote, Notices, VoidWindowDialog } from "./parts";
import { MarketPrices } from "./prices";
import { on, request, useBetFeed, useLive } from "./use-sports-admin";

const STATUS = { OPEN: ["Open", "success"], SUSPENDED: ["Suspended", "outline"], CLOSED: ["Closed", "secondary"], SETTLED: ["Settled", "default"], VOID: ["Void", "destructive"] };

/** The book's result if each selection wins: green = the book keeps money, red = it pays out. */
function Position({ exposure, market }) {
  if (!exposure || exposure.openBets === 0) return <p className="text-xs text-muted-foreground">No open bets.</p>;
  if (market.kind === "LINE") {
    return (
      <p className="text-xs text-muted-foreground">
        Yes: {exposure.line.yes.bets} bets, stakes {formatINR(exposure.line.yes.staked)} · No: {exposure.line.no.bets} bets, stakes {formatINR(exposure.line.no.staked)}
      </p>
    );
  }
  return (
    <ul className="space-y-1 text-sm">
      {exposure.selections.map((s) => (
        <li key={s.id} className="flex items-center justify-between gap-3">
          <span className="truncate text-muted-foreground">If {s.name} wins</span>
          <span className={cn("font-semibold tabular-nums", s.bookResult >= 0 ? "text-success" : "text-destructive")}>
            {s.bookResult >= 0 ? "+" : "−"}
            {formatINR(Math.abs(s.bookResult))}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function SportsFixturePage() {
  const { fixtureId } = useParams();
  const load = useCallback(() => request("fixture:get", { fixtureId }), [fixtureId]);
  // Re-read when a bet lands, the book's position moves, or the feed changes state.
  const { data, reload, patch } = useLive(load, ["bet", "exposure", "provider"]);
  const bets = useBetFeed({ fixtureId });
  const [cancelling, setCancelling] = useState(null);
  const [notices, setNotices] = useState([]);
  // Read again whenever a market's note changes (and after bets were cancelled).
  const noted = (data?.markets ?? []).map((m) => m.notice ?? "").join("|");
  useEffect(() => {
    if (!data) return;
    request("notices:list", { fixtureId }).then((reply) => reply.ok && setNotices(reply.notices));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fixtureId, noted, cancelling, Boolean(data)]);

  // The score and each market's state arrive as pushes that already hold the new values.
  useEffect(() => {
    const offFixture = on("fixture", (fixture) => fixture.id === fixtureId && patch((d) => d && { ...d, fixture }));
    const offMarkets = on("markets", (update) => {
      if (update.fixtureId !== fixtureId) return;
      patch((d) => {
        if (!d) return d;
        const changed = new Map(update.markets.map((m) => [m.id, m]));
        const known = new Set(d.markets.map((m) => m.id));
        return { ...d, markets: [...d.markets.map((m) => changed.get(m.id) ?? m), ...update.markets.filter((m) => !known.has(m.id))].sort((a, b) => a.sortOrder - b.sortOrder) };
      });
    });
    return () => {
      offFixture();
      offMarkets();
      request("fixture:leave", { fixtureId });
    };
  }, [fixtureId, patch]);

  if (!data) {
    return (
      <div>
        <ConnectionNote />
        <EmptyState title="Loading the match…" />
      </div>
    );
  }
  const { fixture, markets, switches, exposure } = data;
  // Hides a market from this panel's players only (switching it off for everyone is the provider's).
  const toggle = async (market, shown) => {
    const reply = await request("market:hide", { marketId: market.id, hidden: !shown });
    if (!reply.ok) notifyError(reply.message);
    reload();
  };

  return (
    <div>
      <Link to="/sports" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> All matches
      </Link>
      <PageHeader title={fixture.name} description={`${fixture.sport} · ${fixture.competition} · ${fixture.scoreboard?.text ?? (fixture.status === "SCHEDULED" ? "Not started" : fixture.status)}`} />
      <ConnectionNote />

      <div className="space-y-6">
        {notices.length > 0 && (
          <Panel title="Notes from the odds source" description="When it showed a wrong rate it cancels its own bets from those seconds. Cancel yours for the same times, or they stand." bodyClassName="p-0">
            <Notices notices={notices} onCancel={setCancelling} />
          </Panel>
        )}
        <Panel title="Markets" description="The live prices players see. Hide a market to take it off your players’ screens; bets already placed stay until the result.">
          {markets.length === 0 && <p className="text-sm text-muted-foreground">No markets from the feed yet.</p>}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {markets.map((market) => {
              const [label, variant] = STATUS[market.status] ?? STATUS.SUSPENDED;
              const row = switches.find((s) => s.id === market.id);
              const shown = !row?.hidden;
              const result = resultText(market);
              const reason = market.status === "SUSPENDED" ? reasonText(market.reason) : null;
              return (
                <div key={market.id} className="min-w-0 space-y-3 rounded-xl border p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{market.name}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge variant={variant}>{label}</Badge>
                        {row && !row.isEnabled && <Badge variant="outline">Off (provider)</Badge>}
                        {(result || reason) && <span className="text-xs text-muted-foreground">{result ?? reason}</span>}
                      </p>
                    </div>
                    <Switch checked={shown} onCheckedChange={(checked) => toggle(market, checked)} aria-label={`${market.name} shown to your players`} />
                  </div>
                  {market.notice && <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs">{market.notice}</p>}
                  <MarketPrices market={market} />
                  <Position exposure={exposure.find((e) => e.marketId === market.id)} market={market} />
                  <Button size="sm" variant="outline" onClick={() => setCancelling(market)}>
                    Cancel bets by time
                  </Button>
                </div>
              );
            })}
          </div>
        </Panel>
        <Panel title="Bets on this match" bodyClassName="p-0">
          <BetsTable bets={bets} showMatch={false} />
        </Panel>
      </div>
      <VoidWindowDialog market={cancelling} onClose={() => setCancelling(null)} />
    </div>
  );
}
