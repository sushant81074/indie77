import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Flame, Plane, Target } from "lucide-react";
import { Navigate, useParams } from "react-router-dom";

import { crashAdminApi } from "@/api/admin";
import { useConfirm } from "@/app/confirm";
import { GameSettings } from "@/features/crash/GameSettings";
import { CRASH_GAMES, crashGameName } from "@/features/crash/games";
import { formatDateTime } from "@/lib/format";
import { usePagedQuery } from "@/lib/hooks/use-paged-query";
import { notifySuccess } from "@/lib/notify";
import { cn, formatINR } from "@/lib/utils";
import { PlayerCell } from "@/shared/cells";
import { DataTable } from "@/shared/data-table";
import { PageHeader, Panel, StatCard } from "@/shared/page";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { Input } from "@/ui/input";
import { GameSwitchBar } from "@/features/switches/game-switch";

const PAGE_SIZE = 15;
const floor2 = (value) => Math.floor(value * 100 + 1e-9) / 100;
// Two-line games (Market Rush): Back crashes at crash_point, Lay at crash_point_b.
const LINES = [
  ["a", "Back", "crash_point", "text-emerald-500"],
  ["b", "Lay", "crash_point_b", "text-rose-500"],
];

// Re-renders every animation frame while `active`.
function useFrame(active) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!active) return undefined;
    let frame;
    const loop = () => {
      setTick((t) => t + 1);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [active]);
}

function LiveControl({ game, data }) {
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [target, setTarget] = useState("");
  const [line, setLine] = useState("a");
  const [busy, setBusy] = useState(null);
  const dual = data.mode === "dual";
  const lineName = dual ? `${line === "a" ? "Back" : "Lay"} line` : "flight";
  const offset = useRef(0);
  offset.current = data.serverTime - Date.now();
  const round = data.round;
  const flying = round?.status === "flying";
  const betting = round?.status === "betting";
  useFrame(flying || betting);

  const now = Date.now() + offset.current;
  const multiplier = flying ? Math.max(1, floor2(Math.exp((data.growth * (now - new Date(round.started_at).getTime())) / 1000))) : null;
  const countdown = betting ? Math.max(0, (new Date(round.betting_ends_at).getTime() - now) / 1000) : null;
  const predict = data.mode === "predict";

  const run = async (key, action) => {
    setBusy(key);
    try {
      const res = await action();
      if (res?.status) {
        notifySuccess(res.message);
        queryClient.invalidateQueries({ queryKey: ["crash-admin"] });
      }
    } catch {
      // Shown by the API client.
    } finally {
      setBusy(null);
    }
  };

  const setPoint = async () => {
    const value = Number(target);
    const ok = await confirm({
      title: `Crash ${dual ? `the ${lineName} ` : ""}at ${value.toFixed(2)}x?`,
      description: betting
        ? `Round ${round.round_no} hasn't taken off yet: its ${lineName} will crash at ${value.toFixed(2)}x.`
        : `The next ${lineName} will crash at this point.`,
      confirmLabel: "Set crash point",
    });
    if (ok) await run("set", () => crashAdminApi.nextCrash(game, value, dual ? line : undefined));
  };
  const clear = (which) => run("clear", () => crashAdminApi.nextCrash(game, null, dual ? which : undefined));
  const crashNow = async (which) => {
    const name = dual ? `the ${which === "a" ? "Back" : "Lay"} line` : "the flight";
    const ok = await confirm({
      title: `Crash ${name} now?`,
      description: predict
        ? "It ends at the current multiplier and the predictions settle on that."
        : `It ends at the current multiplier; anyone who hasn't ${dual ? "collected on that line" : "cashed out"} loses.`,
      confirmLabel: "Crash now",
      tone: "danger",
    });
    if (ok) await run("crash", () => crashAdminApi.crashNow(game, dual ? which : undefined));
  };

  const valid = Number(target) >= 1 && floor2(Number(target)) === Number(target);
  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <Plane className="size-4 text-primary" /> Round {round?.round_no ?? "—"}
          <Badge variant={flying ? "success" : betting ? "default" : "outline"}>
            {flying ? "Flying" : betting ? "Taking bets" : round ? "Crashed" : "Not started"}
          </Badge>
          {!data.enabled && <Badge variant="destructive">Closed</Badge>}
        </span>
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1fr]">
        <dl className="grid grid-cols-2 gap-5">
          <div>
            <dt className="text-xs text-muted-foreground">{betting ? "Take-off in" : "Multiplier now"}</dt>
            <dd className="font-display text-4xl font-semibold tabular-nums">
              {betting ? `${countdown.toFixed(1)}s` : flying ? `${multiplier.toFixed(2)}x` : "—"}
            </dd>
          </div>
          {dual ? (
            <div>
              <dt className="text-xs text-muted-foreground">Back / Lay crash at</dt>
              <dd className="font-display text-2xl font-semibold tabular-nums">
                {LINES.map(([key, name, field, color]) => (
                  <span key={key} className={cn("block", color, round?.[`${key}_crashed`] && "line-through opacity-60")} title={name}>
                    {name} {round ? `${floor2(round[field]).toFixed(2)}x` : "—"}
                  </span>
                ))}
              </dd>
              {round?.set_by_admin && <p className="text-xs text-primary">Set by admin</p>}
            </div>
          ) : (
            <div>
              <dt className="text-xs text-muted-foreground">{round?.status === "crashed" ? "Crashed at" : "Will crash at"}</dt>
              <dd className="font-display text-4xl font-semibold tabular-nums text-primary">{round ? `${floor2(round.crash_point).toFixed(2)}x` : "—"}</dd>
              {round?.set_by_admin && <p className="text-xs text-primary">Set by admin</p>}
            </div>
          )}
          <div>
            <dt className="text-xs text-muted-foreground">Bets this round</dt>
            <dd className="text-lg font-semibold tabular-nums">{data.live.bets}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Staked this round</dt>
            <dd className="text-lg font-semibold tabular-nums">{formatINR(data.live.staked)}</dd>
          </div>
        </dl>
        <div className="space-y-4 rounded-xl border bg-secondary/30 p-4">
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Target className="size-4 text-primary" /> Set the crash point
            </p>
            <p className="text-xs text-muted-foreground">Applies to the round taking bets, or else to the next flight. Players see the result live.</p>
            <div className="flex flex-wrap gap-2">
              {dual && (
                <select value={line} onChange={(e) => setLine(e.target.value)} className="h-9 rounded-md border bg-background px-2 text-sm" aria-label="Line">
                  <option value="a">Back line</option>
                  <option value="b">Lay line</option>
                </select>
              )}
              <Input type="number" step="0.01" min="1" placeholder="e.g. 2.50" className="w-36" value={target} onChange={(e) => setTarget(e.target.value)} />
              <Button onClick={setPoint} disabled={!valid} loading={busy === "set"}>
                Set crash point
              </Button>
              {data.next_crash != null && (
                <Button variant="outline" onClick={() => clear("a")} loading={busy === "clear"}>
                  Clear next {dual ? "Back " : ""}({data.next_crash}x)
                </Button>
              )}
              {dual && data.next_crash_b != null && (
                <Button variant="outline" onClick={() => clear("b")} loading={busy === "clear"}>
                  Clear next Lay ({data.next_crash_b}x)
                </Button>
              )}
            </div>
          </div>
          <div className="space-y-2 border-t pt-4">
            <p className="text-sm font-semibold">Emergency</p>
            {dual ? (
              <div className="flex flex-wrap gap-2">
                {LINES.map(([key, name]) => (
                  <Button key={key} variant="destructive" onClick={() => crashNow(key)} disabled={!flying || round?.[`${key}_crashed`]} loading={busy === "crash"}>
                    <Flame /> Crash {name} now
                  </Button>
                ))}
              </div>
            ) : (
              <Button variant="destructive" onClick={() => crashNow()} disabled={!flying} loading={busy === "crash"}>
                <Flame /> Crash now
              </Button>
            )}
          </div>
        </div>
      </div>
    </Panel>
  );
}

function RoundBets({ game, roundNo, onClose }) {
  const { data = [], isFetching } = useQuery({
    queryKey: ["crash-admin", game, "bets", roundNo],
    queryFn: () => crashAdminApi.roundBets(game, roundNo),
    select: (res) => res.data ?? [],
    enabled: roundNo != null,
  });
  return (
    <Dialog open={roundNo != null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Bets on round {roundNo}</DialogTitle>
          <DialogDescription>Every bet with how it settled.</DialogDescription>
        </DialogHeader>
        <DataTable
          loading={isFetching}
          rows={data}
          empty="No bets on this round"
          columns={[
            { key: "player", header: "Player", cell: (row) => <PlayerCell name={row.player} mobile={row.mobile} /> },
            { key: "amount", header: "Bet", className: "text-right tabular-nums", cell: (row) => formatINR(row.amount) },
            { key: "line", header: "Line", cell: (row) => (row.line ? <span className={row.line === "a" ? "font-semibold text-emerald-500" : "font-semibold text-rose-500"}>{row.line === "a" ? "Back" : "Lay"}</span> : "—") },
            {
              key: "pick",
              header: "Cash out / pick",
              cell: (row) =>
                row.prediction
                  ? `${row.prediction.side} ${row.prediction.target}x`
                  : row.cashout_at
                    ? `${row.cashout_at}x${row.auto_cashout === row.cashout_at ? " (auto)" : ""}`
                    : row.auto_cashout
                      ? `auto ${row.auto_cashout}x`
                      : "—",
            },
            {
              key: "status",
              header: "Result",
              cell: (row) => <Badge variant={row.status === "won" ? "success" : row.status === "lost" ? "outline" : "default"}>{row.status}</Badge>,
            },
            { key: "payout", header: "Paid", className: "text-right tabular-nums", cell: (row) => (row.payout ? formatINR(row.payout) : "—") },
          ]}
        />
      </DialogContent>
    </Dialog>
  );
}

function CrashGame({ game }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(null);
  const { data: overview = [] } = useQuery({
    queryKey: ["crash-admin", "overview"],
    queryFn: crashAdminApi.overview,
    select: (res) => res.data ?? [],
    refetchInterval: 1000,
  });
  const data = overview.find((row) => row.key === game);
  const rounds = usePagedQuery({
    queryKey: ["crash-admin", game, "rounds"],
    fetchPage: (page) => crashAdminApi.rounds(game, { page, limit: PAGE_SIZE }),
    select: (res, page) => ({ rows: res.data, hasNext: page < res.totalPages, hasPrev: page > 1 }),
    refetchInterval: 5000,
  });

  const saveSettings = async (body) => {
    try {
      const res = await crashAdminApi.updateConfig(game, body);
      if (res.status) {
        notifySuccess(res.message);
        queryClient.invalidateQueries({ queryKey: ["crash-admin", "overview"] });
      }
    } catch {
      // Shown by the API client.
    }
  };

  const totals = data?.totals;
  return (
    <div className="space-y-4">
      <PageHeader
        title={crashGameName(game)}
        description={
          data?.mode === "predict"
            ? "Players bet whether each flight passes their target. Watch the live flight, fix where it crashes, and see every round."
            : data?.mode === "dual"
              ? "Two lines, Back and Lay, each with its own crash point; players back either or both and collect each bet on its own. Watch the live round, fix where each line crashes, and see every round."
              : "Players cash out before the crash. Watch the live flight, fix where it crashes, and see every round."
        }
      />
      <GameSwitchBar gameKey={game} />
      {data ? <LiveControl game={game} data={data} /> : <Panel>Loading…</Panel>}
      <div className="grid gap-3 sm:grid-cols-4">
        <StatCard label="Rounds" value={(totals?.rounds ?? 0).toLocaleString("en-IN")} />
        <StatCard label="Staked" value={formatINR(totals?.staked)} />
        <StatCard label="Paid out" value={formatINR(totals?.paid)} />
        <StatCard
          label="Actual return"
          value={totals?.rtp == null ? "—" : `${(totals.rtp * 100).toFixed(2)}%`}
          hint={data ? `Target ${(data.rtp * 100).toFixed(1)}%. Admin-set crash points change it.` : undefined}
        />
      </div>
      <Panel title="Settings" description="The crash point of each flight is random with this return to player, unless you set it.">
        {data && (
          <GameSettings
            key={`${game}-${data.rtp}-${data.min_bet}-${data.max_bet}-${data.max_win}-${data.enabled}-${data.betting_seconds}`}
            config={data}
            onSave={saveSettings}
            extra={[["betting_seconds", "Betting time (seconds)", "How long bets are open before take-off (3-60)."]]}
          />
        )}
      </Panel>
      <Panel title="Rounds" description="Newest first. Open a round to see its bets.">
        <DataTable
          loading={rounds.isFetching}
          rows={rounds.rows}
          pager={rounds}
          onRowClick={(row) => setOpen(row.round_no)}
          empty="No rounds yet"
          columns={[
            { key: "round", header: "Round", className: "font-mono text-xs", cell: (row) => row.round_no },
            {
              key: "time",
              header: "Started",
              className: "whitespace-nowrap text-muted-foreground",
              cell: (row) => formatDateTime(row.started_at ?? row.createdAt),
            },
            {
              key: "crash",
              header: "Crashed at",
              className: "font-semibold tabular-nums",
              cell: (row) => (
                <span className={cn(row.crash_point_b == null && (row.crash_point >= 2 ? "text-success" : row.crash_point <= 1 ? "text-destructive" : ""))}>
                  {row.crash_point_b != null ? (
                    <>
                      <span className="text-emerald-500">Back {floor2(row.crash_point).toFixed(2)}x</span> · <span className="text-rose-500">Lay {floor2(row.crash_point_b).toFixed(2)}x</span>
                    </>
                  ) : (
                    `${floor2(row.crash_point).toFixed(2)}x`
                  )}{" "}
                  {row.set_by_admin && <Badge variant="outline">admin</Badge>}
                </span>
              ),
            },
            { key: "bets", header: "Bets", className: "tabular-nums", cell: (row) => row.bets },
            { key: "staked", header: "Staked", className: "text-right tabular-nums", cell: (row) => formatINR(row.staked) },
            { key: "paid", header: "Paid", className: "text-right tabular-nums", cell: (row) => formatINR(row.paid) },
            {
              key: "house",
              header: "House",
              className: "text-right tabular-nums",
              cell: (row) => <span className={row.staked - row.paid >= 0 ? "text-success" : "text-destructive"}>{formatINR(row.staked - row.paid)}</span>,
            },
          ]}
        />
      </Panel>
      <RoundBets game={game} roundNo={open} onClose={() => setOpen(null)} />
    </div>
  );
}

export default function CrashGamePage() {
  const { game } = useParams();
  if (!CRASH_GAMES.some((entry) => entry.key === game)) return <Navigate to="/" replace />;
  return <CrashGame key={game} game={game} />;
}
