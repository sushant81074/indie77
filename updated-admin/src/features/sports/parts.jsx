import { useState } from "react";

import { formatDateTime } from "@/lib/format";
import { notifyError, notifySuccess } from "@/lib/notify";
import { formatINR } from "@/lib/utils";
import { DataTable } from "@/shared/data-table";
import { Field } from "@/shared/page";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { Input } from "@/ui/input";
import { Textarea } from "@/ui/textarea";

import { request, useSportsStatus } from "./use-sports-admin";

const SIDE = { BACK: "Back", LAY: "Lay", YES: "Yes", NO: "No" };
const STATE = {
  PENDING: ["Placing", "secondary"],
  ACCEPTED: ["Open", "default"],
  REJECTED: ["Not placed", "outline"],
  WON: ["Won", "success"],
  LOST: ["Lost", "destructive"],
  VOID: ["Void", "outline"],
};

export function ConnectionNote() {
  const status = useSportsStatus();
  if (status === "online" || status === "idle") return null;
  const text = status === "off" ? "The sportsbook is not configured on this server." : status === "connecting" ? "Connecting to the sportsbook…" : "Reconnecting to the sportsbook…";
  return <p className="mb-4 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-primary">{text}</p>;
}

function VoidDialog({ bet, onClose }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    const reply = await request("bet:void", { betId: bet.id, reason });
    setBusy(false);
    if (!reply.ok) return notifyError(reply.message);
    notifySuccess("Bet voided — the stake was returned to the player.");
    setReason("");
    onClose();
  };
  return (
    <Dialog open={Boolean(bet)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Void this bet</DialogTitle>
          <DialogDescription>
            {bet?.userName ?? "The player"} gets back {formatINR(bet?.liability)}
            {bet?.status === "SETTLED" ? ", and any payout already made is taken back." : "."}
          </DialogDescription>
        </DialogHeader>
        <Field label="Reason (kept in the audit log)">
          <Textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder="e.g. Price published in error" />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="destructive" disabled={busy || reason.trim().length < 3} onClick={submit}>
            Void bet
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const pad = (n) => String(n).padStart(2, "0");
const localInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

/**
 * Cancels a market's bets from a stretch of time. The odds source does this to its own bets when it
 * showed a wrong rate, and says so in a note on the market with the times.
 */
export function VoidWindowDialog({ market, onClose }) {
  return (
    <Dialog open={Boolean(market)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel bets by time</DialogTitle>
          <DialogDescription>{market?.name}: every bet placed or accepted between the two times gets its money back.</DialogDescription>
        </DialogHeader>
        {market && <VoidWindowForm key={market.id} market={market} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function VoidWindowForm({ market, onClose }) {
  const [from, setFrom] = useState(() => localInput(market.from ? new Date(market.from) : new Date((market.at ? Date.parse(market.at) : Date.now()) - 5 * 60_000)));
  const [to, setTo] = useState(() => localInput(market.to || market.at ? new Date(market.to ?? market.at) : new Date()));
  const [reason, setReason] = useState(market.notice ?? "");
  const [found, setFound] = useState(null);
  const [busy, setBusy] = useState(false);
  const change = (set) => (event) => {
    set(event.target.value);
    setFound(null);
  };
  const send = async (confirm) => {
    setBusy(true);
    const reply = await request("bets:void-window", { marketId: market.id, from: new Date(from).toISOString(), to: new Date(to).toISOString(), reason: reason.trim().slice(0, 200) || undefined, confirm });
    setBusy(false);
    if (!reply.ok) return notifyError(reply.message);
    if (!confirm) return setFound(reply.bets);
    notifySuccess(`${reply.voided} bet${reply.voided === 1 ? "" : "s"} cancelled — the stakes were returned.`);
    onClose();
  };
  const ready = Boolean(from && to) && !busy;
  return (
    <div className="space-y-3">
      {market.notice && <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm">{market.notice}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="From">
          <Input type="datetime-local" step="1" value={from} onChange={change(setFrom)} />
        </Field>
        <Field label="To">
          <Input type="datetime-local" step="1" value={to} onChange={change(setTo)} />
        </Field>
      </div>
      <Field label="Reason (kept in the audit log)">
        <Textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder="e.g. Wrong rate at the source" />
      </Field>
      {found && (
        <div className="max-h-48 overflow-y-auto rounded-lg border p-2 text-sm">
          {found.length === 0 && <p className="text-muted-foreground">No bets in that time.</p>}
          {found.map((b) => (
            <p key={b.id} className="flex justify-between gap-3">
              <span className="truncate">
                {b.userName ?? b.userId} · {SIDE[b.side]} {b.kind === "RUNNERS" ? `${b.selectionName} @ ${Number(b.price).toFixed(2)}` : `${b.line} @ ${b.rate}`}
              </span>
              <span className="tabular-nums">{formatINR(b.stake)}</span>
            </p>
          ))}
        </div>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="outline" disabled={!ready} onClick={() => send(false)}>
          Find bets
        </Button>
        <Button variant="destructive" disabled={!ready || !found?.length || reason.trim().length < 3} onClick={() => send(true)}>
          Cancel {found?.length || ""} bets
        </Button>
      </div>
    </div>
  );
}

/** What the odds source wrote on this match's markets. It takes its notes down again, so they are kept here. */
export function Notices({ notices, onCancel }) {
  if (!notices?.length) return null;
  return (
    <ul className="divide-y">
      {notices.map((n) => (
        <li key={n.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm">{n.notice}</p>
            <p className="text-xs text-muted-foreground">
              {n.marketName} · {formatDateTime(n.at)} · {n.bets} bet{n.bets === 1 ? "" : "s"} on it
            </p>
          </div>
          <Button size="sm" variant="outline" disabled={!n.bets} onClick={() => onCancel({ id: n.marketId, name: n.marketName, notice: n.notice, at: n.at, from: n.from, to: n.to })}>
            Cancel bets by time
          </Button>
        </li>
      ))}
    </ul>
  );
}

/** Bets as they happen. `showMatch` adds the match column (off on a single match's page). */
export function BetsTable({ bets, showMatch = true }) {
  const [voiding, setVoiding] = useState(null);
  const columns = [
    { key: "time", header: "Placed", cell: (b) => <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(b.placedAt)}</span> },
    { key: "player", header: "Player", cell: (b) => <span className="font-medium">{b.userName ?? b.userId}</span> },
    ...(showMatch ? [{ key: "match", header: "Match", cell: (b) => <span className="text-sm">{b.fixtureName}</span> }] : []),
    {
      key: "bet",
      header: "Bet",
      cell: (b) => (
        <span className="text-sm">
          <span className="text-muted-foreground">{b.marketName} · </span>
          <b>{SIDE[b.side]}</b> {b.kind === "RUNNERS" ? `${b.selectionName} @ ${Number(b.price).toFixed(2)}` : `${b.line} @ ${b.rate}`}
          {b.inPlay && <span className="ml-1.5 text-xs text-destructive">in-play</span>}
        </span>
      ),
    },
    { key: "stake", header: "Stake", className: "text-right", cell: (b) => <span className="tabular-nums">{formatINR(b.stake)}</span> },
    { key: "risk", header: "At risk", className: "text-right", cell: (b) => <span className="tabular-nums">{formatINR(b.liability)}</span> },
    { key: "returned", header: "Returned", className: "text-right", cell: (b) => <span className="tabular-nums">{b.status === "SETTLED" ? formatINR(b.payout) : "—"}</span> },
    {
      key: "status",
      header: "Status",
      cell: (b) => {
        const [label, variant] = STATE[b.status === "SETTLED" ? b.outcome : b.status] ?? STATE.PENDING;
        return (
          <span title={b.rejectReason ?? undefined}>
            <Badge variant={variant}>{label}</Badge>
          </span>
        );
      },
    },
    {
      key: "actions",
      header: "",
      cell: (b) =>
        (b.status === "ACCEPTED" || (b.status === "SETTLED" && b.outcome !== "VOID")) && (
          <Button size="sm" variant="outline" onClick={() => setVoiding(b)}>
            Void
          </Button>
        ),
    },
  ];
  return (
    <>
      <DataTable columns={columns} rows={bets ?? []} loading={!bets} empty="No sports bets yet" rowKey={(b) => b.id} />
      <VoidDialog bet={voiding} onClose={() => setVoiding(null)} />
    </>
  );
}
