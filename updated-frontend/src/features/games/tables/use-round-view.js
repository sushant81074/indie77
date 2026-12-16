import { useEffect, useRef } from "react";

import { useRoundCalls } from "@/features/games/art/use-round-calls";
import { useServerClock, useTableGame } from "@/features/games/tables/use-table-game";

/**
 * A timed table's live view: the countdown while it takes bets, how far
 * into the reveal it is once settled, the player's chips on each bet, and
 * a callback once per settled round (to show the result).
 */
export function useRoundView(key, { onSettled } = {}) {
  const t = useTableGame(key);
  const round = t.round;
  const betting = round?.status === "betting";
  const settledAt = round?.settled_at ? new Date(round.settled_at).getTime() : 0;
  const now = useServerClock(Boolean(round), t.serverNow);
  const left = betting ? Math.max(0, (new Date(round.betting_ends_at).getTime() - now) / 1000) : 0;
  const sinceSettle = round?.status === "settled" ? now - settledAt : null;
  const revealing = sinceSettle != null && sinceSettle < (round.reveal_ms ?? 3000);
  // After the deal: how far it is to the next round (for the timer bar).
  const nextAt = round?.status === "settled" && round.next_at ? new Date(round.next_at).getTime() : 0;
  const next = nextAt && settledAt ? { left: Math.max(0, (nextAt - now) / 1000), total: Math.max(0.1, (nextAt - settledAt) / 1000) } : null;
  const mineNow = t.mine.filter((b) => b.round_no === round?.round_no);
  const myOn = (bet) => mineNow.filter((b) => b.key === bet).reduce((s, b) => s + b.amount, 0);
  const staked = mineNow.reduce((s, b) => s + b.amount, 0);
  const players = Object.values(t.stakes ?? {}).reduce((s, x) => s + (x.players ?? 0), 0);
  const odds = Object.fromEntries((t.config?.bets ?? []).map((b) => [b.key, b.odds]));
  useRoundCalls({ open: betting && left > 0, left });
  const shown = useRef(null);
  const onSettledRef = useRef(onSettled);
  onSettledRef.current = onSettled;

  useEffect(() => {
    if (round?.status !== "settled" || revealing || shown.current === round.round_no) return;
    shown.current = round.round_no;
    const mine = t.mine.filter((b) => b.round_no === round.round_no);
    const paid = mine.reduce((s, b) => s + (b.payout ?? 0), 0);
    const stake = mine.reduce((s, b) => s + b.amount, 0);
    onSettledRef.current?.({ round, paid, stake, mine });
  }, [round, revealing, t.mine]);

  return { t, round, betting, open: betting && left > 0, left, next, sinceSettle, revealing, myOn, staked, players, odds };
}
