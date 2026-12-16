import { Activity, Coins, Radio, ShieldAlert } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { formatDateTime } from "@/lib/format";
import { notifyError, notifySuccess } from "@/lib/notify";
import { formatINR } from "@/lib/utils";
import { DataTable } from "@/shared/data-table";
import { Field, PageHeader, Panel, StatCard } from "@/shared/page";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { EmptyState } from "@/ui/empty-state";
import { Input } from "@/ui/input";
import { Switch } from "@/ui/switch";

import { BetsTable, ConnectionNote } from "./parts";
import { SPORTS, sportBySlug, sportName } from "./sports";
import { request, useBetFeed, useLive, useSportsStatus } from "./use-sports-admin";

const LIMIT_FIELDS = [
  ["minStake", "Minimum stake (₹)"],
  ["maxStake", "Maximum stake (₹)"],
  ["maxProfit", "Most one bet can win (₹)"],
  ["maxMarketLiability", "Most a player can risk on one market (₹)"],
  ["delayPrematchMs", "Hold before accepting, before the start (ms)"],
  ["delayInplayMs", "Hold before accepting, in play (ms)"],
];

/** "1 : 0" for a single score; a score in parts (tennis sets "6 0" and "1 0") reads set by set: "6-1, 0-0". */
const scoreText = ({ home, away }) => {
  const h = String(home || "–").split(" ");
  const a = String(away || "–").split(" ");
  return h.length > 1 && h.length === a.length ? h.map((part, i) => `${part}-${a[i]}`).join(", ") : `${home || "–"} : ${away || "–"}`;
};

/** What the hint under a limit says: the standard for the stake range, the provider's ceiling for the rest. */
const limitHint = (key, provider) => {
  if (!provider) return undefined;
  if (key === "minStake") return `Standard: ${formatINR(provider.minStake)}`;
  if (key === "maxStake") return `Standard: ${formatINR(provider.maxStake)} · up to ${formatINR(provider.maxMarketLiability)}`;
  if (key.startsWith("delay")) return `Provider's limit: ${provider[key]} · markets below have their own`;
  return `Provider's limit: ${formatINR(provider[key])}`;
};

function Limits() {
  const load = useCallback(() => request("limits:list"), []);
  const { data, reload } = useLive(load);
  // The provider's general row is the standard; this panel's own general row (if any) is what applies here.
  const general = (rows, own) => rows?.find((l) => Boolean(l.tenantId) === own && !l.sport && !l.marketType);
  const ceiling = general(data?.limits, false);
  const mine = general(data?.limits, true);
  const [form, setForm] = useState(null);
  useEffect(() => {
    if (!data) return;
    const from = mine ?? ceiling;
    setForm(Object.fromEntries(LIMIT_FIELDS.map(([key]) => [key, from ? String(from[key]) : ""])));
  }, [data, mine, ceiling]);
  if (!form) return null;

  const save = async () => {
    const values = Object.fromEntries(LIMIT_FIELDS.map(([key]) => [key, Number(form[key])]));
    const reply = await request("limits:save", values);
    if (!reply.ok) return notifyError(reply.message ?? "Check the values and try again.");
    const clamped = reply.clamped ?? [];
    notifySuccess(clamped.length ? `Stake limits saved. Kept within the provider's limits: ${clamped.map((key) => LIMIT_FIELDS.find(([k]) => k === key)?.[1] ?? key).join(", ")}.` : "Stake limits saved.");
    reload();
  };
  const reset = async () => {
    const reply = await request("limits:reset");
    if (!reply.ok) return notifyError(reply.message ?? "Try again.");
    notifySuccess("Back to the standard limits.");
    reload();
  };
  return (
    <Panel title="Stake limits" description="Your panel's own limits, for every sport and market without a rule of its own. The minimum and maximum stake are yours to set and show above each market's odds; the rest can be stricter than the provider's, never looser.">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {LIMIT_FIELDS.map(([key, label]) => (
          <Field key={key} label={label} hint={limitHint(key, ceiling)}>
            <Input type="number" min="0" value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} />
          </Field>
        ))}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        {mine && (
          <Button variant="outline" onClick={reset}>
            Use the standard
          </Button>
        )}
        <Button onClick={save}>Save limits</Button>
      </div>
    </Panel>
  );
}

const STAKE_KEYS = ["minStake", "maxStake", "maxProfit", "maxMarketLiability"];

/** Kinds of market with their own bet delay, and the market types each covers (the odds feed's types). */
const DELAY_GROUPS = [
  { id: "odds", label: "Match odds", hint: "Match odds, who will win, tied match", feed: "6 s", types: ["MATCH_ODDS", "WHO_WILL_WIN", "TIED_MATCH", "EXCHANGE"] },
  { id: "bookmaker", label: "Bookmaker", hint: "Bookmaker and toss", feed: "1–2 s (toss 0 s)", types: ["BOOKMAKER"] },
  {
    id: "fancy",
    label: "Fancy",
    hint: "Every fancy: session, over by over, ball by ball, wickets, line, premium…",
    feed: "0–3 s (line markets 7 s)",
    types: ["FANCY_SESSION", "FANCY_OVER", "FANCY_BALL", "FANCY_FOW", "FANCY_LINE", "FANCY_TOTAL", "FANCY_ODD_EVEN", "FANCY_METER", "FANCY_KHADO", "FANCY_OTHER", "FANCY_MULTI", "PREMIUM"],
  },
];
const seconds = (ms) => String(Math.round(Number(ms ?? 0) / 100) / 10);

/**
 * The stakes each kind of market takes, and how long a bet on it is held (and its price checked again)
 * before it is accepted.
 * In play every market waits the odds feed's own delay for it (the exchange standard); this site can
 * set a longer one. Before the start only the limits apply.
 */
function MarketRules() {
  const load = useCallback(() => request("limits:list"), []);
  const { data, reload } = useLive(load);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(null);
  // The longest delay in a group, from the provider's rules (the floor) or this site's own. A type without a
  // provider row of its own (match odds) is under the general rule, so that one counts for it.
  const delayOf = useCallback((group, own, key) => {
    const limits = (data?.limits ?? []).filter((l) => Boolean(l.tenantId) === own && !l.sport);
    const rows = group.types.map((type) => limits.find((l) => l.marketType === type) ?? (own ? null : limits.find((l) => !l.marketType))).filter(Boolean);
    return rows.length ? Math.max(...rows.map((l) => Number(l[key]))) : null;
  }, [data]);
  // The stakes a group takes here: this site's rule for it, else a range the provider set for it, else this site's general rule.
  const stakesOf = useCallback((group) => {
    const limits = (data?.limits ?? []).filter((l) => !l.sport);
    const of = (own, type) => limits.find((l) => Boolean(l.tenantId) === own && l.marketType === type);
    const standard = of(false, null);
    const [type] = group.types;
    const theirs = of(false, type);
    const chosen = theirs && STAKE_KEYS.some((key) => Number(theirs[key]) !== Number(standard?.[key])) ? theirs : null;
    return of(true, type) ?? chosen ?? of(true, null) ?? standard;
  }, [data]);
  useEffect(() => {
    if (!data) return;
    setForm(
      Object.fromEntries(
        DELAY_GROUPS.map((g) => [
          g.id,
          {
            minStake: String(stakesOf(g)?.minStake ?? ""),
            maxStake: String(stakesOf(g)?.maxStake ?? ""),
            delayPrematchMs: seconds(delayOf(g, true, "delayPrematchMs") ?? delayOf(g, false, "delayPrematchMs")),
            delayInplayMs: seconds(delayOf(g, true, "delayInplayMs") ?? delayOf(g, false, "delayInplayMs")),
          },
        ]),
      ),
    );
  }, [data, delayOf, stakesOf]);
  if (!form) return null;

  const save = async (group) => {
    const wanted = { delayPrematchMs: Math.round(Number(form[group.id].delayPrematchMs) * 1000), delayInplayMs: Math.round(Number(form[group.id].delayInplayMs) * 1000) };
    if (![wanted.delayPrematchMs, wanted.delayInplayMs].every((v) => Number.isFinite(v) && v >= 0 && v <= 30_000)) return notifyError("A delay is between 0 and 30 seconds.");
    const stakes = { ...Object.fromEntries(STAKE_KEYS.map((key) => [key, Number(stakesOf(group)?.[key])])), minStake: Number(form[group.id].minStake), maxStake: Number(form[group.id].maxStake) };
    if (!(stakes.minStake > 0 && stakes.maxStake >= stakes.minStake)) return notifyError("The minimum stake must be above zero and no more than the maximum.");
    setSaving(group.id);
    let held = false;
    for (const marketType of group.types) {
      const reply = await request("limits:save", { ...stakes, ...wanted, marketType });
      if (!reply.ok) {
        setSaving(null);
        return notifyError(reply.message ?? "Check the values and try again.");
      }
      if ((reply.clamped ?? []).length) held = true;
    }
    setSaving(null);
    notifySuccess(held ? `${group.label} saved, kept within the provider's limits.` : `${group.label} saved.`);
    reload();
  };

  return (
    <Panel title="By kind of market" description="The stakes each kind of market takes, and how long a bet on it is held, and its price checked again, before it is accepted. In play each market waits the feed's own delay for it, as on the exchanges; set a longer one here if you want. A shorter value than the feed's has no effect.">
      <div className="grid gap-4 lg:grid-cols-3">
        {DELAY_GROUPS.map((g) => {
          const floorPre = delayOf(g, false, "delayPrematchMs");
          const floorIn = delayOf(g, false, "delayInplayMs");
          return (
            <div key={g.id} className="space-y-3 rounded-lg border border-border p-3">
              <div>
                <p className="text-sm font-semibold">{g.label}</p>
                <p className="text-xs text-muted-foreground">{g.hint}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {[
                  ["minStake", "Min stake (₹)"],
                  ["maxStake", "Max stake (₹)"],
                ].map(([key, label]) => (
                  <Field key={key} label={label}>
                    <Input type="number" min="1" value={form[g.id][key]} onChange={(event) => setForm({ ...form, [g.id]: { ...form[g.id], [key]: event.target.value } })} />
                  </Field>
                ))}
              </div>
              <Field label="Hold in play (seconds)" hint={`The feed's own: ${g.feed}${floorIn ? ` · at least ${seconds(floorIn)} s on matches from other feeds` : ""}`}>
                <Input type="number" min="0" max="30" step="0.5" value={form[g.id].delayInplayMs} onChange={(event) => setForm({ ...form, [g.id]: { ...form[g.id], delayInplayMs: event.target.value } })} />
              </Field>
              <Field label="Hold before the start (seconds)" hint={floorPre ? `Provider's minimum: ${seconds(floorPre)} s` : undefined}>
                <Input type="number" min="0" max="30" step="0.5" value={form[g.id].delayPrematchMs} onChange={(event) => setForm({ ...form, [g.id]: { ...form[g.id], delayPrematchMs: event.target.value } })} />
              </Field>
              <div className="flex justify-end">
                <Button size="sm" disabled={saving === g.id} onClick={() => save(g)}>
                  {saving === g.id ? "Saving…" : "Save"}
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

/** Live and upcoming matches of every sport at a glance, each linking to its sport's page. */
function BySport({ fixtures }) {
  const rows = SPORTS.map((sport) => {
    const mine = (fixtures ?? []).filter((f) => f.sport === sport.code);
    return {
      ...sport,
      live: mine.filter((f) => f.status === "LIVE").length,
      upcoming: mine.filter((f) => f.status === "SCHEDULED").length,
      open: mine.reduce((sum, f) => sum + (f.openBets ?? 0), 0),
      risk: mine.reduce((sum, f) => sum + (f.openLiability ?? 0), 0),
    };
  });
  return (
    <Panel title="By sport" description="Open a sport for its matches, bets and totals.">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((s) => (
          <Link key={s.code} to={`/sports/sport/${s.slug}`} className="rounded-lg border p-3 transition-colors hover:border-primary/50 hover:bg-accent/40">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold">{s.name}</p>
              {s.live > 0 && <Badge variant="destructive">{s.live} live</Badge>}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {s.upcoming} upcoming · {s.open} open {s.open === 1 ? "bet" : "bets"} · {formatINR(s.risk)} at risk
            </p>
          </Link>
        ))}
      </div>
    </Panel>
  );
}

/**
 * One view of the sportsbook: every sport (the overview), one sport, or in-play only.
 * `sport` is a sport code; `inPlay` keeps live matches and in-play bets only.
 */
function SportsBoard({ sport = null, inPlay = false, title, description, overview: isOverview = false }) {
  const navigate = useNavigate();
  const scope = JSON.stringify({ ...(sport && { sport }), ...(inPlay && { inPlay: true }) });
  const loadOverview = useCallback(() => request("overview", JSON.parse(scope)), [scope]);
  const loadFixtures = useCallback(() => request("fixtures:list"), []);
  // A bet, a market change or the feed going up/down is the cue to read the totals again.
  const { data: overview } = useLive(loadOverview, ["bet", "provider"]);
  // "fixture" is a match starting, scoring, ending or being switched; the row counts change with bets.
  const { data: fixtures, reload: reloadFixtures } = useLive(loadFixtures, ["bet", "provider", "fixture"]);
  const bets = useBetFeed(JSON.parse(scope));
  const status = useSportsStatus();

  const feed = overview?.providers ?? [];
  const feedUp = feed.length > 0 && feed.every((p) => p.isUp);
  const shown = (fixtures?.fixtures ?? []).filter((f) => (!sport || f.sport === sport) && (!inPlay || f.status === "LIVE"));
  // This panel's players only: switching a match off for every client is the provider's.
  const toggle = async (fixture, on) => {
    const reply = await request("fixture:hide", { fixtureId: fixture.id, hidden: !on });
    if (!reply.ok) return notifyError(reply.message);
    notifySuccess(on ? "Your players see this match again." : "Hidden from your players.");
    reloadFixtures();
  };

  const columns = [
    {
      key: "match",
      header: "Match",
      cell: (f) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{f.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {sport ? f.competition : `${sportName(f.sport)} · ${f.competition}`}
          </p>
        </div>
      ),
    },
    { key: "start", header: "Start", cell: (f) => <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(f.startTime)}</span> },
    {
      key: "status",
      header: "Status",
      cell: (f) => (
        <span className="flex flex-wrap items-center gap-1.5">
          <Badge variant={f.status === "LIVE" ? "destructive" : f.status === "SCHEDULED" ? "default" : "outline"}>{f.status === "LIVE" ? "Live" : f.status === "SCHEDULED" ? "Upcoming" : f.status === "ENDED" ? "Ended" : "Cancelled"}</Badge>
          {f.isWithdrawn && <Badge variant="outline">Withdrawn by provider</Badge>}
          {!f.isEnabled && <Badge variant="outline">Off (provider)</Badge>}
        </span>
      ),
    },
    { key: "score", header: "Score", cell: (f) => <span className="whitespace-nowrap text-sm text-muted-foreground">{f.scoreboard ? scoreText(f.scoreboard) : "—"}</span> },
    { key: "open", header: "Open bets", className: "text-right", cell: (f) => <span className="tabular-nums">{f.openBets}</span> },
    { key: "risk", header: "Players at risk", className: "text-right", cell: (f) => <span className="tabular-nums">{formatINR(f.openLiability)}</span> },
    {
      key: "on",
      header: "Shown",
      cell: (f) => (
        <span onClick={(event) => event.stopPropagation()}>
          <Switch checked={!f.hidden} onCheckedChange={(checked) => toggle(f, checked)} aria-label={`${f.name} shown to your players`} />
        </span>
      ),
    },
  ];

  if (status === "off") {
    return (
      <div>
        <PageHeader title={title} description="Sports betting runs on the sportsbook service." />
        <EmptyState icon={Radio} title="Sports betting is not set up on this server" description="The API has no sportsbook configured (SPORTSBOOK_URL, SPORTSBOOK_API_KEY and SPORTS_TOKEN_SECRET)." />
      </div>
    );
  }

  const live = shown.filter((f) => f.status === "LIVE").length;
  return (
    <div>
      <PageHeader
        title={title}
        description={description}
        actions={
          <Button variant="outline" size="sm" onClick={() => navigate(`/sports/history${sport ? `?sport=${sport}` : inPlay ? "?inPlay=1" : ""}`)}>
            Bet history
          </Button>
        }
      />
      <ConnectionNote />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isOverview ? (
          <StatCard label="Odds feed" value={feed.length === 0 ? "—" : feedUp ? "Live" : "Down"} tone={feedUp ? "success" : "danger"} hint={feed.map((p) => p.name).join(", ") || "No provider yet"} icon={Radio} />
        ) : (
          <StatCard label={inPlay ? "Live now" : "Matches"} value={fixtures ? (inPlay ? live : shown.length) : "—"} hint={inPlay ? "Matches being played" : `${live} live · ${shown.filter((f) => f.status === "SCHEDULED").length} upcoming`} icon={Radio} />
        )}
        <StatCard label="Open bets" value={overview?.open.bets ?? "—"} hint={`Stakes ${formatINR(overview?.open.staked)}`} icon={Activity} />
        <StatCard label="Players at risk" value={formatINR(overview?.open.liability)} hint="Held from wallets on open bets" icon={ShieldAlert} />
        <StatCard label="Today" value={formatINR(overview?.today.staked)} hint={`${overview?.today.bets ?? 0} ${overview?.today.bets === 1 ? "bet" : "bets"} · returned ${formatINR(overview?.today.paid)}`} icon={Coins} />
      </div>

      <div className="space-y-6">
        {isOverview && <BySport fixtures={fixtures?.fixtures} />}
        <Panel title={inPlay ? "Live matches" : "Matches"} description="Click a match for its markets and the book's position." bodyClassName="p-0">
          <DataTable columns={columns} rows={shown} loading={!fixtures} empty={inPlay ? "No match is being played right now" : "No matches from the feed yet"} rowKey={(f) => f.id} onRowClick={(f) => navigate(`/sports/${f.id}`)} />
        </Panel>
        <Panel title={inPlay ? "In-play bets" : "Bets"} description="Newest first. New bets and results appear as they happen." bodyClassName="p-0">
          <BetsTable bets={bets} />
        </Panel>
        {isOverview && (
          <>
            <Limits />
            <MarketRules />
          </>
        )}
      </div>
    </div>
  );
}

export default function SportsPage() {
  return <SportsBoard overview title="Sports" description="Every sport at once: live matches from the odds feed, every bet as it is placed, and the switches that control betting." />;
}

export function InPlayPage() {
  return <SportsBoard inPlay title="In-play" description="Matches being played right now, across every sport, and the bets taken on them while in play." />;
}

export function SportPage() {
  const { slug } = useParams();
  const sport = sportBySlug(slug);
  if (!sport) return <EmptyState icon={Radio} title="No such sport" description="Pick a sport from the menu." />;
  const description =
    sport.code === "VCRICKET"
      ? "Virtual cricket: our own simulated matches, played ball by ball. Its matches, its bets and its totals."
      : `${sport.name}: its matches, its bets and its totals.`;
  return <SportsBoard key={sport.code} sport={sport.code} title={sport.name} description={description} />;
}
