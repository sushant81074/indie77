import { Crown, Layers, PiggyBank, Radio } from "lucide-react";
import { useCallback, useState } from "react";

import { ConnectionNote } from "@/features/sports/parts";
import { request, useLive, useSportsStatus } from "@/features/sports/use-sports-admin";
import { notifyError, notifySuccess } from "@/lib/notify";
import { formatINR } from "@/lib/utils";
import { DataTable } from "@/shared/data-table";
import { Field, PageHeader, Panel, StatCard } from "@/shared/page";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { EmptyState } from "@/ui/empty-state";
import { Switch } from "@/ui/switch";
import { Textarea } from "@/ui/textarea";

import { TemplateDialog } from "./TemplateDialog";

const STATE = { OPEN: ["Open", "success"], LIVE: ["Live", "destructive"], SETTLED: ["Settled", "secondary"], CANCELLED: ["Cancelled", "outline"] };
const SPORTS = { CRICKET: "Cricket", FOOTBALL: "Football", HOCKEY: "Hockey", BASKETBALL: "Basketball" };
const ordinal = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const prizesText = (table) => table.map((b) => `${b.from === b.to ? ordinal(b.from) : `${ordinal(b.from)}–${ordinal(b.to)}`} ${b.percent}%`).join(" · ");

function CancelDialog({ contest, onClose }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    const reply = await request("fantasy:contest:cancel", { contestId: contest.id, reason });
    setBusy(false);
    if (!reply.ok) return notifyError(reply.message);
    notifySuccess("Contest cancelled — every entry fee was returned.");
    setReason("");
    onClose();
  };
  return (
    <Dialog open={Boolean(contest)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel this contest</DialogTitle>
          <DialogDescription>
            {contest?.name} · {contest?.fixtureName}. Every team that joined gets its {formatINR(contest?.entryFee)} back ({formatINR(contest?.collected)} in all).
          </DialogDescription>
        </DialogHeader>
        <Field label="Reason (shown to the players)">
          <Textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder="e.g. Squads changed after the contest opened" />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Keep it
          </Button>
          <Button variant="destructive" disabled={busy || reason.trim().length < 3} onClick={submit}>
            Cancel contest
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** A contest's standings and every entry, for the operator. */
function ContestDialog({ contestId, onClose }) {
  const load = useCallback(() => (contestId ? request("fantasy:contest:get", { contestId }) : Promise.resolve(null)), [contestId]);
  const { data } = useLive(load, ["fantasy"]);
  if (!contestId) return null;
  const columns = [
    { key: "rank", header: "#", cell: (r) => <span className="tabular-nums text-muted-foreground">{r.rank}</span> },
    { key: "team", header: "Team", cell: (r) => <span className="font-medium">{r.teamName}</span> },
    { key: "player", header: "Player", cell: (r) => r.userName },
    { key: "points", header: "Points", className: "text-right", cell: (r) => <span className="tabular-nums">{r.points}</span> },
    { key: "prize", header: "Prize", className: "text-right", cell: (r) => <span className="tabular-nums">{r.prize == null ? "—" : formatINR(r.prize)}</span> },
  ];
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{data?.contest.name ?? "Contest"}</DialogTitle>
          <DialogDescription>
            {data ? `${data.contest.fixtureName} · took in ${formatINR(data.contest.collected)} · pays ${formatINR(data.contest.prizePool)} · keeps ${formatINR(data.contest.profit)}` : "Loading…"}
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto">
          <DataTable columns={columns} rows={data?.leaderboard ?? []} loading={!data} empty="No team has joined yet" rowKey={(r) => r.entryId} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Templates() {
  const load = useCallback(() => request("fantasy:templates:list"), []);
  const { data, reload } = useLive(load);
  const [editing, setEditing] = useState(null);

  const toggle = async (template, isEnabled) => {
    const { id, name, sport, entryFee, maxEntries, maxEntriesPerUser, minEntries, feePercent, prizeTable, isGuaranteed, sortOrder } = template;
    const reply = await request("fantasy:template:save", { id, name, sport, entryFee, maxEntries, maxEntriesPerUser, minEntries, feePercent, prizeTable, isGuaranteed, sortOrder, isEnabled });
    if (!reply.ok) return notifyError(reply.message);
    notifySuccess(isEnabled ? "New matches will get this contest." : "New matches will no longer get this contest.");
    reload();
  };

  const columns = [
    {
      key: "name",
      header: "Contest",
      cell: (t) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{t.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {t.sport ? SPORTS[t.sport] ?? t.sport : "Every sport"}
            {!t.tenantId && " · from the provider"}
          </p>
        </div>
      ),
    },
    { key: "fee", header: "Entry", className: "text-right", cell: (t) => <span className="tabular-nums">{formatINR(t.entryFee)}</span> },
    { key: "spots", header: "Spots", className: "text-right", cell: (t) => <span className="tabular-nums">{t.maxEntries}</span> },
    { key: "each", header: "Per player", className: "text-right", cell: (t) => <span className="tabular-nums">{t.maxEntriesPerUser}</span> },
    { key: "min", header: "Needs", className: "text-right", cell: (t) => <span className="tabular-nums">{t.isGuaranteed ? "Guaranteed" : `${t.minEntries} teams`}</span> },
    { key: "cut", header: "Your share", className: "text-right", cell: (t) => <span className="tabular-nums">{t.feePercent}%</span> },
    { key: "prizes", header: "Prizes", cell: (t) => <span className="text-xs text-muted-foreground">{prizesText(t.prizeTable)}</span> },
    {
      key: "on",
      header: "On",
      cell: (t) => (
        <span onClick={(event) => event.stopPropagation()}>
          <Switch checked={t.isEnabled} disabled={!t.tenantId} onCheckedChange={(checked) => toggle(t, checked)} aria-label={`Create ${t.name} for new matches`} />
        </span>
      ),
    },
  ];
  return (
    <Panel
      title="Contest templates"
      description="Every new match gets one contest from each template that is on. Changing a template does not change contests that are already open."
      bodyClassName="p-0"
      actions={
        <Button size="sm" onClick={() => setEditing({})}>
          Add template
        </Button>
      }
    >
      <DataTable columns={columns} rows={data?.templates ?? []} loading={!data} empty="No templates yet" rowKey={(t) => t.id} onRowClick={(t) => t.tenantId && setEditing(t)} />
      <TemplateDialog template={editing} onClose={() => setEditing(null)} onSaved={reload} />
    </Panel>
  );
}

// Fantasy contests: what is open, what each contest took in and kept, and the
// templates new matches get their contests from.
export default function FantasyPage() {
  const loadOverview = useCallback(() => request("fantasy:overview"), []);
  const loadContests = useCallback(() => request("fantasy:contests:list", {}), []);
  // "fantasy": a contest opened, filled, started, was settled or cancelled, or an entry changed.
  const { data: overview } = useLive(loadOverview, ["fantasy"]);
  const { data: list } = useLive(loadContests, ["fantasy"]);
  const status = useSportsStatus();
  const [cancelling, setCancelling] = useState(null);
  const [viewing, setViewing] = useState(null);

  if (status === "off") {
    return (
      <div>
        <PageHeader title="Fantasy" description="Fantasy contests run on the sportsbook service." />
        <EmptyState icon={Radio} title="Fantasy is not set up on this server" description="The API has no sportsbook configured (SPORTSBOOK_URL, SPORTSBOOK_API_KEY and SPORTS_TOKEN_SECRET)." />
      </div>
    );
  }

  const columns = [
    {
      key: "contest",
      header: "Contest",
      cell: (c) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{c.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {c.fixtureName} · {SPORTS[c.sport] ?? c.sport}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (c) => (
        <span title={c.cancelReason ?? undefined}>
          <Badge variant={STATE[c.status][1]}>{STATE[c.status][0]}</Badge>
        </span>
      ),
    },
    { key: "fee", header: "Entry", className: "text-right", cell: (c) => <span className="tabular-nums">{formatINR(c.entryFee)}</span> },
    { key: "teams", header: "Teams", className: "text-right", cell: (c) => <span className="tabular-nums">{`${c.entries}/${c.maxEntries}`}</span> },
    { key: "collected", header: "Took in", className: "text-right", cell: (c) => <span className="tabular-nums">{formatINR(c.collected)}</span> },
    { key: "pool", header: "Prizes", className: "text-right", cell: (c) => <span className="tabular-nums">{formatINR(c.prizePool)}</span> },
    { key: "profit", header: "Keeps", className: "text-right", cell: (c) => <span className={`tabular-nums ${c.profit < 0 ? "text-destructive" : ""}`}>{formatINR(c.profit)}</span> },
    {
      key: "actions",
      header: "",
      cell: (c) =>
        (c.status === "OPEN" || c.status === "LIVE") && (
          <span onClick={(event) => event.stopPropagation()}>
            <Button size="sm" variant="outline" onClick={() => setCancelling(c)}>
              Cancel
            </Button>
          </span>
        ),
    },
  ];
  const today = overview?.today;

  return (
    <div>
      <PageHeader title="Fantasy" description="Paid contests on each match: players build a team, pay an entry fee and win a share of the prize pool." />
      <ConnectionNote />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Open contests" value={overview?.open ?? "—"} hint="Can still be joined" icon={Crown} />
        <StatCard label="Being played" value={overview?.live ?? "—"} hint="Locked until the result is official" icon={Radio} />
        <StatCard label="Entry fees held" value={formatINR(overview?.feesHeld)} hint={`${overview?.teamsIn ?? 0} ${overview?.teamsIn === 1 ? "team" : "teams"} in open and live contests`} icon={Layers} />
        <StatCard label="Kept today" value={formatINR((today?.collected ?? 0) - (today?.paid ?? 0))} hint={`Took in ${formatINR(today?.collected)} · paid ${formatINR(today?.paid)}`} tone="success" icon={PiggyBank} />
      </div>

      <div className="space-y-6">
        <Panel title="Contests" description="Open and live first. Click one for its standings." bodyClassName="p-0">
          <DataTable columns={columns} rows={list?.contests ?? []} loading={!list} empty="No contests yet — they open when a match's squads arrive" rowKey={(c) => c.id} onRowClick={(c) => setViewing(c.id)} />
        </Panel>
        <Templates />
      </div>

      <CancelDialog contest={cancelling} onClose={() => setCancelling(null)} />
      <ContestDialog contestId={viewing} onClose={() => setViewing(null)} />
    </div>
  );
}
