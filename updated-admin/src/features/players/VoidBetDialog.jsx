import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { playersApi } from "@/api/admin";
import { notifySuccess } from "@/lib/notify";
import { formatDateTime } from "@/lib/format";
import { formatINR } from "@/lib/utils";
import { Field } from "@/shared/page";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { Skeleton } from "@/ui/skeleton";
import { Textarea } from "@/ui/textarea";

const REASONS = ["Game malfunction", "Wrong odds or result shown", "Duplicate bet", "Bet placed after close", "Suspected collusion", "Player request (approved)"];

// The two ways to void a bet.
const VOID_MODES = {
  refund: {
    title: "Void and refund",
    blurb: "The wallet goes back to as if the bet was never placed: the stake comes back, any win is taken back.",
  },
  forfeit: {
    title: "Void and take everything",
    blurb: "Everything the bet paid (stake back plus winnings) is taken back and the stake is not refunded.",
  },
};

// What the void will move, in plain words.
function Effect({ adjustment, mode }) {
  const lines = [];
  const taken = mode === "forfeit" ? "(stake and winnings) is taken back" : "win is taken back";
  if (adjustment.main > 0) lines.push(["text-success", `${formatINR(adjustment.main)} goes back to the main wallet`]);
  if (adjustment.main < 0) lines.push(["text-destructive", `${formatINR(-adjustment.main)} ${taken} from the main wallet`]);
  if (adjustment.bonus > 0) lines.push(["text-success", `${formatINR(adjustment.bonus)} goes back to the bonus wallet`]);
  if (!lines.length)
    lines.push(["text-muted-foreground", mode === "forfeit" ? "Nothing to take: the bet paid nothing. The stake stays lost." : "Nothing to move: the bet already nets to zero."]);
  return (
    <ul className="space-y-0.5 text-xs font-medium">
      {lines.map(([tone, text]) => (
        <li key={text} className={tone}>
          {text}
        </li>
      ))}
    </ul>
  );
}

/**
 * Voids the bet behind a statement row (`row.bet`): the admin picks refund
 * (wallet as if the bet was never placed) or forfeit (everything the bet paid
 * is taken back, stake not refunded), sees what each will move, gives a
 * reason, then voids it. An open bet is stopped from settling either way.
 */
export function VoidBetDialog({ playerId, row, onOpenChange, onDone }) {
  const open = Boolean(row);
  const [reason, setReason] = useState("");
  const [mode, setMode] = useState("refund");
  const [saving, setSaving] = useState(false);
  const preview = useQuery({
    queryKey: ["void-preview", row?.bet],
    queryFn: () => playersApi.voidPreview(row.bet),
    enabled: open,
    select: (res) => (res?.status ? res.data : null),
  });
  const data = preview.data;
  const trimmed = reason.trim();

  const close = (next) => {
    if (!next) {
      setReason("");
      setMode("refund");
    }
    onOpenChange(next);
  };

  const submit = async () => {
    setSaving(true);
    try {
      const res = await playersApi.voidBet({ bet: row.bet, reason: trimmed, mode, userId: playerId });
      if (res.status) {
        notifySuccess(res.message);
        close(false);
        onDone();
      }
    } catch {
      // Shown by the API client.
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Void this bet?</DialogTitle>
          <DialogDescription>If it is still in play, it is stopped and can&apos;t win. This can&apos;t be undone.</DialogDescription>
        </DialogHeader>
        {preview.isPending ? (
          <Skeleton className="h-24 rounded-lg" />
        ) : !data ? (
          <p className="text-sm text-destructive">This bet can&apos;t be voided.</p>
        ) : (
          <div className="space-y-3 rounded-lg border border-border/60 bg-muted/30 p-3 text-sm">
            <div className="flex flex-wrap justify-between gap-2">
              <span className="font-semibold">{data.game_name || "Game"}</span>
              <span className="font-mono text-xs text-muted-foreground">ref {row.reference ?? String(row.bet).split(":").pop()}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 tabular-nums">
              <div>
                <p className="text-xs text-muted-foreground">Staked</p>
                <p className="font-semibold">{formatINR(data.staked)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Paid back so far</p>
                <p className="font-semibold">{formatINR(data.returned)}</p>
              </div>
            </div>
            {data.voided && (
              <p className="font-medium text-destructive">
                Already voided ({VOID_MODES[data.voided.mode]?.title.toLowerCase() ?? "refund"}) {formatDateTime(data.voided.at)}
                {data.voided.by ? ` by ${data.voided.by}` : ""}: {data.voided.reason}
              </p>
            )}
          </div>
        )}
        {data && !data.voided && (
          <div role="radiogroup" aria-label="How to void" className="grid gap-2 sm:grid-cols-2">
            {Object.entries(VOID_MODES).map(([key, info]) => {
              const chosen = mode === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={chosen}
                  onClick={() => setMode(key)}
                  className={`space-y-1.5 rounded-lg border p-3 text-left transition-colors ${
                    chosen ? "border-destructive bg-destructive/5 ring-1 ring-destructive" : "border-border hover:border-foreground/40"
                  }`}
                >
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <span className={`grid size-4 shrink-0 place-items-center rounded-full border ${chosen ? "border-destructive" : "border-muted-foreground/50"}`}>
                      {chosen && <span className="size-2 rounded-full bg-destructive" />}
                    </span>
                    {info.title}
                  </span>
                  <span className="block text-xs text-muted-foreground">{info.blurb}</span>
                  <Effect adjustment={data.modes?.[key] ?? data.adjustment} mode={key} />
                </button>
              );
            })}
          </div>
        )}
        <Field label="Reason (the player sees this on their statement)" error={trimmed.length > 300 ? "Keep it under 300 characters." : undefined}>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={320} placeholder="Why is this bet voided?" />
        </Field>
        <div className="flex flex-wrap gap-1.5">
          {REASONS.map((text) => (
            <button
              key={text}
              type="button"
              onClick={() => setReason(text)}
              className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
            >
              {text}
            </button>
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => close(false)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={submit} loading={saving} disabled={!data || data.voided || trimmed.length < 3 || trimmed.length > 300}>
            {mode === "forfeit" ? "Void and take everything" : "Void and refund"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
