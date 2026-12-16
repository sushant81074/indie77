import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Flame, Plane, Target } from "lucide-react";

import { aviatorApi } from "@/api/admin";
import { useConfirm } from "@/app/confirm";
import { FlyingWindows } from "@/features/aviator/FlyingWindows";
import { FairRtpPanel } from "@/features/rounds/FairRtpPanel";
import { formatDateTime } from "@/lib/format";
import { usePagedQuery } from "@/lib/hooks/use-paged-query";
import { notifySuccess } from "@/lib/notify";
import { formatINR } from "@/lib/utils";
import { PlayerCell } from "@/shared/cells";
import { DataTable } from "@/shared/data-table";
import { Field, PageHeader, Panel } from "@/shared/page";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { Input } from "@/ui/input";
import { GameSwitchBar } from "@/features/switches/game-switch";

const PAGE_SIZE = 15;
const sum = (values = []) => values.reduce((total, value) => total + Number(value || 0), 0);

function LiveControl() {
  const confirm = useConfirm();
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(null);
  const { data: live } = useQuery({
    queryKey: ["aviator", "live"],
    queryFn: aviatorApi.live,
    select: (res) => res.data,
    refetchInterval: 1000,
  });
  const { data: round } = useQuery({
    queryKey: ["aviator", "round"],
    queryFn: aviatorApi.currentRound,
    select: (res) => res.data,
    refetchInterval: 2000,
  });

  const flying = live?.gameCurrentStage === "play";
  const run = async (key, action, message) => {
    setBusy(key);
    try {
      const res = await action();
      if (res.status) notifySuccess(message);
    } catch {
      // Shown by the API client.
    } finally {
      setBusy(null);
    }
  };

  const crashNow = async () => {
    const ok = await confirm({
      title: "Crash the plane now?",
      description: "The current flight ends immediately; anyone who hasn't cashed out loses their bet.",
      confirmLabel: "Crash now",
      tone: "danger",
    });
    if (ok) run("crash", aviatorApi.crashNow, "Plane crashed");
  };

  const setCrashPoint = async () => {
    const value = Number(target);
    const ok = await confirm({
      title: `Crash at ${value}×?`,
      description: flying ? `This flight crashes when it reaches ${value}× (straight away if it's already past it).` : `The next flight crashes at ${value}×.`,
      confirmLabel: "Set crash point",
    });
    if (ok) run("target", () => aviatorApi.setCrashPoint(value), `Crash point set to ${value}×`);
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[2fr_3fr]">
      <Panel
        title={
          <span className="flex items-center gap-3">
            <Plane className="size-4 text-primary" /> Round {live?.currentGameId ?? "—"}
            <Badge variant={flying ? "success" : "default"}>{flying ? "Flying" : "Taking bets"}</Badge>
          </span>
        }
      >
        <dl className="grid grid-cols-2 gap-5">
          <div>
            <dt className="text-xs text-muted-foreground">Multiplier now</dt>
            <dd className="font-display text-4xl font-semibold tabular-nums">{flying ? `${Number(live?.startSequense ?? 1).toFixed(2)}×` : "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Will crash at</dt>
            <dd className="font-display text-4xl font-semibold tabular-nums text-primary">
              {Number(live?.endRange) > 0 ? `${Number(live.endRange).toFixed(2)}×` : "—"}
            </dd>
            {live?.manualEndRange && <p className="text-xs text-primary">Set by admin</p>}
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Bets this round</dt>
            <dd className="text-lg font-semibold tabular-nums">{round?.totalBets ?? 0}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Staked / cashed out</dt>
            <dd className="text-lg font-semibold tabular-nums">
              {formatINR(sum(round?.betSequence))} <span className="text-muted-foreground">/ {formatINR(round?.totalWinningsAmount)}</span>
            </dd>
          </div>
        </dl>
      </Panel>

      <Panel title="Control the flight" description="Use sparingly: players see the result live.">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-3">
            <Field label="Crash point (×)" hint="Applies to this flight, or the next one if bets are open.">
              <Input type="number" step="0.01" min="1.01" value={target} onChange={(event) => setTarget(event.target.value)} placeholder="e.g. 2.50" />
            </Field>
            <Button onClick={setCrashPoint} disabled={!(Number(target) > 1)} loading={busy === "target"}>
              <Target /> Set crash point
            </Button>
          </div>
          <div className="space-y-3">
            <p className="text-sm font-medium">Emergency</p>
            <p className="text-xs text-muted-foreground">Ends the current flight now. Players who haven’t cashed out lose.</p>
            <Button variant="destructive" onClick={crashNow} disabled={!flying} loading={busy === "crash"}>
              <Flame /> Crash now
            </Button>
          </div>
        </div>
      </Panel>
    </div>
  );
}

function RoundBets({ gameId, onClose }) {
  const list = usePagedQuery({
    queryKey: ["aviator", "round-bets", gameId],
    fetchPage: (page) => aviatorApi.roundBets({ gameId, page, limit: PAGE_SIZE }),
    select: (res, page) => ({
      rows: res.bettingDetails,
      hasNext: page < res.totalPages,
      hasPrev: page > 1,
    }),
    enabled: Boolean(gameId),
    resetKey: gameId,
  });
  return (
    <Dialog open={Boolean(gameId)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Bets on round {gameId}</DialogTitle>
          <DialogDescription>Real players only.</DialogDescription>
        </DialogHeader>
        <DataTable
          loading={list.isFetching}
          rows={list.rows}
          pager={list}
          empty="No bets on this round"
          columns={[
            {
              key: "player",
              header: "Player",
              cell: (row) => <PlayerCell name={row.name} mobile={row.mobile} />,
            },
            {
              key: "stake",
              header: "Stake",
              className: "text-right tabular-nums",
              cell: (row) => formatINR(row.bettingAmount),
            },
            {
              key: "at",
              header: "Cashed out",
              cell: (row) => (row.cahsoutBeforeFlewAway ? `${row.multiplyNumber}×` : <span className="text-muted-foreground">Flew away</span>),
            },
            {
              key: "won",
              header: "Won",
              className: "text-right tabular-nums",
              cell: (row) => (row.cahsoutBeforeFlewAway ? <span className="text-success">+{formatINR(row.winingAmount)}</span> : "—"),
            },
          ]}
        />
      </DialogContent>
    </Dialog>
  );
}

export default function AviatorPage() {
  const [open, setOpen] = useState(null);
  // Shares the live control's polling; a round still flying has no crash point yet.
  const { data: flyingId } = useQuery({
    queryKey: ["aviator", "live"],
    queryFn: aviatorApi.live,
    select: (res) => (res.data?.gameCurrentStage === "play" ? Number(res.data.currentGameId) : null),
  });
  const rounds = usePagedQuery({
    queryKey: ["aviator", "rounds"],
    fetchPage: (page) => aviatorApi.rounds({ page, limit: PAGE_SIZE }),
    select: (res) => ({
      rows: res.data,
      hasNext: Boolean(res.pagination?.nextPage),
      hasPrev: Boolean(res.pagination?.prevPage),
    }),
    refetchInterval: 10_000,
  });

  return (
    <div className="space-y-4">
      <PageHeader title="Aviator" description="The live flight, crash controls, past rounds and scheduled flying windows." />
      <GameSwitchBar gameKey="aviator" />
      <FairRtpPanel gameId="aviator" />
      <LiveControl />
      <Panel title="Rounds" description="Newest first. Open a round to see who bet and cashed out.">
        <DataTable
          loading={rounds.isFetching}
          rows={rounds.rows}
          pager={rounds}
          onRowClick={(row) => setOpen(row.gameId)}
          empty="No rounds yet"
          columns={[
            {
              key: "id",
              header: "Round",
              className: "font-mono text-xs",
              cell: (row) => row.gameId,
            },
            {
              key: "time",
              header: "Started",
              className: "whitespace-nowrap text-muted-foreground",
              cell: (row) => formatDateTime(row.createdAt),
            },
            {
              key: "bets",
              header: "Bets",
              className: "tabular-nums",
              cell: (row) => row.totalBets,
            },
            {
              key: "staked",
              header: "Staked",
              className: "text-right tabular-nums",
              cell: (row) => formatINR(sum(row.betSequence)),
            },
            {
              key: "paid",
              header: "Cashed out",
              className: "text-right tabular-nums",
              cell: (row) => formatINR(row.totalWinningsAmount),
            },
            {
              key: "crash",
              header: "Crashed at",
              className: "text-right tabular-nums font-semibold",
              cell: (row) =>
                row.gameId === flyingId ? <span className="font-normal text-muted-foreground">In flight</span> : `${Number(row.flyRange ?? 0).toFixed(2)}×`,
            },
          ]}
        />
      </Panel>
      <FlyingWindows />
      <RoundBets gameId={open} onClose={() => setOpen(null)} />
    </div>
  );
}
