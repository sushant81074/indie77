import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Briefcase, Eraser, Handshake, Play, Users, X } from "lucide-react";

import { dealApi } from "@/api/games";
import { sfx } from "@/features/games/art/sfx";
import { useRoundCalls } from "@/features/games/art/use-round-calls";
import { voice } from "@/features/games/art/voice";
import { AmountInput } from "@/features/games/crash/AmountInput";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { useDealGame } from "@/features/games/deal/use-deal-game";
import { useServerClock } from "@/features/games/tables/use-table-game";
import { notifySuccess } from "@/lib/notify";
import { cn, formatINR } from "@/lib/utils";
import { Button } from "@/ui/button";

const floor2 = (value) => Math.floor(value * 100 + 1e-9) / 100;
const fx = (value) => `${floor2(value).toFixed(2)}x`;
// Value colours: cool for the small amounts, warm for the big ones.
const tone = (value, rtp) => (value >= rtp * 1 ? "from-amber-300 to-orange-500 text-amber-950" : "from-sky-300 to-blue-600 text-white");

/** A briefcase that flips open to show its value. */
function Case({ number, value, open, featured, big, rtp, fresh }) {
  return (
    <div className={cn("relative [perspective:700px]", big ? "h-32 w-40 sm:h-36 sm:w-48" : "h-16 w-full sm:h-20")}>
      <div
        className={cn(
          "relative h-full w-full transition-transform duration-700 [transform-style:preserve-3d]",
          open && "[transform:rotateX(180deg)]",
          fresh && "animate-pop-in",
        )}
      >
        {/* Closed: a metal case with a handle and number plate. */}
        <div
          className={cn(
            "absolute inset-0 flex items-center justify-center rounded-xl border-2 shadow-[0_8px_20px_rgba(0,0,0,0.5)] [backface-visibility:hidden]",
            featured
              ? "border-amber-200 bg-[linear-gradient(160deg,#fef3c7_0%,#f59e0b_35%,#b45309_70%,#78350f_100%)]"
              : "border-slate-300/70 bg-[linear-gradient(160deg,#f8fafc_0%,#cbd5e1_35%,#64748b_75%,#334155_100%)]",
          )}
        >
          <span className="absolute -top-2 left-1/2 h-3 w-1/3 -translate-x-1/2 rounded-t-lg border-2 border-b-0 border-slate-700/70 bg-transparent" />
          <span className="absolute inset-x-2 top-1/2 h-px bg-black/25" />
          <span
            className={cn(
              "relative rounded-md px-2 py-0.5 font-display font-black shadow-inner",
              big ? "text-4xl" : "text-lg sm:text-xl",
              featured ? "bg-amber-950/80 text-amber-200" : "bg-slate-900/80 text-white",
            )}
          >
            {number}
          </span>
        </div>
        {/* Open: the value inside. */}
        <div
          className={cn(
            "absolute inset-0 flex flex-col items-center justify-center rounded-xl border-2 border-white/40 bg-gradient-to-b shadow-[0_8px_20px_rgba(0,0,0,0.5)] [backface-visibility:hidden] [transform:rotateX(180deg)]",
            value != null ? tone(value, rtp) : "from-slate-700 to-slate-900",
          )}
        >
          <span className={cn("font-semibold opacity-80", big ? "text-sm" : "text-[10px]")}>Case {number}</span>
          <span className={cn("font-display font-black tabular-nums", big ? "text-4xl" : "text-base sm:text-lg")}>{value != null ? fx(value) : ""}</span>
        </div>
      </div>
    </div>
  );
}

/** The values still in play, struck through once revealed. */
function ValueBoard({ values, revealed, rtp }) {
  return (
    <div className="flex flex-col gap-1.5">
      {values.map((value) => {
        const gone = revealed.has(value);
        return (
          <div
            key={value}
            className={cn(
              "relative overflow-hidden rounded-lg bg-gradient-to-r px-2 py-1 text-center font-display text-sm font-black tabular-nums transition-all duration-500",
              tone(value, rtp),
              gone && "scale-95 opacity-25 grayscale",
            )}
          >
            {fx(value)}
            {gone && <span className="absolute inset-x-1 top-1/2 h-0.5 bg-black/60" />}
          </div>
        );
      })}
    </div>
  );
}

function Ring({ fraction, children }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-20">
      <svg viewBox="0 0 80 80" className="size-20 -rotate-90">
        <circle cx="40" cy="40" r={r} fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="6" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke="#fbbf24"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - fraction)}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center font-display text-2xl font-black tabular-nums text-white">{children}</div>
    </div>
  );
}

function MyBets() {
  const { data: rows = [] } = useQuery({ queryKey: ["deal", "my-bets"], queryFn: () => dealApi.getMyBets({ limit: 15 }), select: (res) => res?.data ?? [] });
  return (
    <section className="surface-panel p-5">
      <p className="mb-3 text-sm font-semibold">My rounds</p>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground">No rounds yet.</p>
      ) : (
        <div className="space-y-1 text-xs">
          {rows.map((row) => (
            <div key={row._id} className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-2 rounded-md bg-secondary/40 px-2.5 py-1.5">
              <span className="text-muted-foreground">#{row.round_no}</span>
              <span className="truncate">
                {row.status === "dealt" ? `Deal at offer ${row.deal_stage + 1} (${fx(row.deal_offer)})` : `Kept · case ${fx(row.featured_value ?? 0)}`}
              </span>
              <span className="tabular-nums">{formatINR(row.amount)}</span>
              <span className={cn("w-20 text-right font-semibold tabular-nums", row.payout > row.amount ? "text-success" : "text-muted-foreground")}>
                {formatINR(row.payout)}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default function BankersDealPage() {
  const game = useDealGame();
  const { data: profile } = useBalancePolling();
  const { config, round } = game;
  const [amount, setAmount] = useState(100);
  const [busy, setBusy] = useState(null);
  const [declined, setDeclined] = useState(null);
  const live = Boolean(round) && round.status !== "settled";
  const now = useServerClock(live || Boolean(round?.next_at), game.serverNow);

  useEffect(() => {
    if (config) setAmount((value) => Math.max(value, config.min_bet));
  }, [config]);

  const rtp = config?.rtp ?? 0.93;
  const roundNo = round?.round_no;
  const myBet = game.mine.find((b) => b.round_no === roundNo);
  const opened = useMemo(() => new Map((round?.opened ?? []).map((o) => [o.case, o.value])), [round]);
  const revealedValues = useMemo(() => {
    const set = new Set(round?.opened?.map((o) => o.value) ?? []);
    if (round?.featured_value != null) set.add(round.featured_value);
    return set;
  }, [round]);
  const sortedCases = useMemo(() => [...(config?.cases ?? [])].sort((a, b) => a - b), [config]);
  const half = Math.ceil(sortedCases.length / 2);

  // The newest case opened, for its pop.
  const lastOpened = round?.opened?.[round.opened.length - 1]?.case;
  const offer = round?.status === "playing" ? round.offer : null;
  const offerLeft = offer ? Math.max(0, (new Date(offer.ends_at).getTime() - now) / 1000) : 0;
  const showOffer = offer && offerLeft > 0 && myBet?.status === "active" && declined !== `${roundNo}:${offer.stage}`;
  const bettingLeft = round?.status === "betting" ? Math.max(0, (new Date(round.betting_ends_at).getTime() - now) / 1000) : 0;
  const nextIn = round?.status === "settled" && round.next_at ? Math.max(0, (new Date(round.next_at).getTime() - now) / 1000) : 0;

  useRoundCalls({ open: bettingLeft > 0, left: bettingLeft });
  // The banker calls with each new offer.
  const offered = useRef(null);
  useEffect(() => {
    const id = showOffer ? `${roundNo}:${offer.stage}` : null;
    if (!id || offered.current === id) return;
    offered.current = id;
    sfx.swell();
    voice.call("The banker has an offer");
  }, [showOffer, roundNo, offer]);

  // Announce the end of the round once.
  const announced = useRef(null);
  useEffect(() => {
    if (round?.status !== "settled" || announced.current === roundNo || !myBet || myBet.status === "active") return;
    announced.current = roundNo;
    if (myBet.status === "settled") {
      if (myBet.payout > myBet.amount) {
        sfx.win();
        voice.result({ win: myBet.payout, multiplier: myBet.payout / myBet.amount });
      } else sfx.lose();
    }
    if (myBet.status === "settled") notifySuccess(`The case held ${fx(round.featured_value)}: ${formatINR(myBet.payout)}`);
  }, [round, roundNo, myBet]);

  const run = async (key, action) => {
    setBusy(key);
    try {
      return await action();
    } catch {
      return null;
    } finally {
      setBusy(null);
    }
  };
  const bet = () => run("bet", () => game.placeBet(amount));
  const clear = () => run("clear", () => game.clearBet());
  const takeDeal = () =>
    run("deal", async () => {
      const res = await game.acceptDeal();
      if (res?.status) {
        sfx.register();
        voice.call("Deal!");
        notifySuccess(`Deal! ${formatINR(res.data.payout)} paid`);
      }
    });

  const status =
    round?.status === "betting"
      ? "Place your bets"
      : round?.status === "playing"
        ? offer
          ? `Banker's offer ${offer.stage + 1} of 3`
          : (round.opened?.length ?? 0) >= 9
            ? "Opening the last cases"
            : "Opening cases"
        : round?.status === "settled"
          ? `The table case held ${fx(round.featured_value ?? 0)}`
          : "Waiting for the next round";

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
            {game.history.map((h, i) => (
              <span
                key={h.round_no}
                className={cn(
                  "shrink-0 rounded-full bg-gradient-to-r px-2.5 py-1 text-xs font-black tabular-nums",
                  tone(h.value ?? 0, rtp),
                  i === 0 && "ring-2 ring-white/70",
                )}
              >
                {fx(h.value ?? 0)}
              </span>
            ))}
          </div>
          {/* The header shows the balance on phones. */}
          <p className="text-gold-gradient hidden shrink-0 font-display text-lg font-bold sm:block">{formatINR(profile?.user?.wallet_balance)}</p>
        </div>

        <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-[radial-gradient(120%_80%_at_50%_0%,#3b0764_0%,#1e1035_45%,#07040f_100%)] p-3 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)] sm:p-6">
          {/* Studio lights. */}
          <div className="pointer-events-none absolute -left-20 -top-24 size-72 rounded-full bg-fuchsia-500/20 blur-3xl" />
          <div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-amber-400/15 blur-3xl" />

          <div className="relative mb-2 flex items-center justify-between gap-3 sm:mb-4">
            <div>
              <p className="font-display text-xl font-black tracking-tight text-white drop-shadow sm:text-2xl">{"Banker's Deal"}</p>
              <p className="text-xs text-white/60">
                Round {roundNo ?? "—"} · <Users className="inline size-3" /> {game.table.players} playing
                {game.table.dealt ? ` · ${game.table.dealt} dealt` : ""}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm font-bold uppercase tracking-widest text-amber-200">{status}</p>
              {round?.status === "betting" && (
                <p className="font-display text-3xl font-black tabular-nums text-white">
                  {Math.ceil(bettingLeft)}
                  <span className="text-base">s</span>
                </p>
              )}
              {round?.status === "settled" && <p className="text-xs text-white/70">Next round in {Math.ceil(nextIn)}s</p>}
            </div>
          </div>
          {round?.status === "betting" && (
            <div className="relative mb-2 h-1.5 overflow-hidden rounded-full bg-white/15 sm:mb-4">
              <div className="h-full rounded-full bg-amber-400" style={{ width: `${Math.min(100, (bettingLeft / (config?.betting_seconds ?? 15)) * 100)}%` }} />
            </div>
          )}

          <div className="relative grid grid-cols-[64px_minmax(0,1fr)_64px] gap-3 sm:grid-cols-[84px_minmax(0,1fr)_84px] sm:gap-4">
            <ValueBoard values={sortedCases.slice(0, half)} revealed={revealedValues} rtp={rtp} />
            <div className="flex flex-col items-center gap-2 sm:gap-4">
              {/* The table case on its podium. */}
              <div className="flex flex-col items-center">
                <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.3em] text-amber-200/80">Table case</p>
                <Case
                  big
                  featured
                  rtp={rtp}
                  number={round?.featured_case ?? "?"}
                  value={round?.featured_value}
                  open={round?.status === "settled" && round?.featured_value != null}
                />
                <div className="mt-1 h-3 w-44 rounded-[50%] bg-gradient-to-b from-amber-200/40 to-transparent blur-[2px] sm:w-52" />
              </div>
              <div className="grid w-full grid-cols-4 gap-2 sm:grid-cols-6 sm:gap-3">
                {Array.from({ length: 12 }, (_, i) => i + 1)
                  .filter((n) => n !== round?.featured_case)
                  .slice(0, round?.featured_case ? 11 : 12)
                  .map((n) => (
                    <Case key={n} number={n} rtp={rtp} value={opened.get(n)} open={opened.has(n)} fresh={n === lastOpened} />
                  ))}
              </div>
            </div>
            <ValueBoard values={sortedCases.slice(half)} revealed={revealedValues} rtp={rtp} />
          </div>

          {/* The banker's offer. */}
          {showOffer && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[3px]">
              <div className="w-full max-w-sm animate-stage-in rounded-3xl border-2 border-amber-300/70 bg-[linear-gradient(160deg,#1f2937,#0b0f19)] p-6 text-center shadow-[0_0_60px_rgba(251,191,36,0.35)]">
                <p className="flex items-center justify-center gap-2 text-xs font-black uppercase tracking-[0.35em] text-amber-200">
                  <Briefcase className="size-4" /> The banker offers
                </p>
                <p className="mt-2 font-display text-5xl font-black tabular-nums text-white">{fx(offer.value)}</p>
                <p className="text-lg font-bold text-amber-300">{formatINR(myBet.amount * offer.value)}</p>
                <div className="my-4 flex justify-center">
                  <Ring fraction={offerLeft / ((config?.plan?.offer_ms ?? 9000) / 1000)}>{Math.ceil(offerLeft)}</Ring>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Button
                    size="lg"
                    className="h-14 bg-none bg-gradient-to-b from-emerald-400 to-green-700 text-base font-black text-white"
                    loading={busy === "deal"}
                    onClick={takeDeal}
                  >
                    <Handshake /> DEAL
                  </Button>
                  <Button
                    size="lg"
                    className="h-14 bg-none bg-gradient-to-b from-rose-500 to-red-800 text-base font-black text-white"
                    onClick={() => setDeclined(`${roundNo}:${offer.stage}`)}
                  >
                    <X /> NO DEAL
                  </Button>
                </div>
                <p className="mt-3 text-[11px] text-white/60">Keeping is worth exactly the same on average; it&apos;s your call.</p>
              </div>
            </div>
          )}
        </section>

        {/* The bet bar stays reachable: pinned to the bottom of the screen when the board is taller than it. */}
        <section className="sticky bottom-2 z-20 grid grid-cols-1 gap-3 rounded-2xl border border-white/10 bg-[#120a1f]/95 p-3 shadow-[0_-8px_24px_rgba(0,0,0,.45)] backdrop-blur sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:gap-4 sm:p-4">
          <AmountInput
            value={amount}
            onChange={setAmount}
            min={config?.min_bet}
            max={config?.max_bet}
            disabled={round?.status !== "betting" || Boolean(busy)}
            presets={[50, 100, 500, 1000]}
          />
          <div className="flex flex-col justify-center gap-2">
            {myBet ? (
              <div className="rounded-xl border border-white/10 bg-black/30 p-3 text-sm">
                <p className="text-xs text-muted-foreground">Your stake this round</p>
                <p className="font-display text-xl font-black">{formatINR(myBet.amount)}</p>
                <p
                  className={cn(
                    "text-xs font-semibold",
                    myBet.status === "dealt" ? "text-emerald-300" : myBet.status === "settled" ? "text-amber-200" : "text-muted-foreground",
                  )}
                >
                  {myBet.status === "dealt"
                    ? `Deal taken at ${fx(myBet.deal_offer)}: ${formatINR(myBet.payout)} paid`
                    : myBet.status === "settled"
                      ? `Kept to the end: ${formatINR(myBet.payout)}`
                      : round?.status === "betting"
                        ? "Add more or clear it before the cases open"
                        : offer && declined === `${roundNo}:${offer.stage}`
                          ? "No deal: playing on"
                          : "In play: wait for the banker"}
                </p>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                {round?.status === "betting" ? "Bet now to play this round." : "Bets open again when the next round starts."}
              </p>
            )}
            <div className="flex gap-2">
              <Button
                size="lg"
                className="h-12 flex-1 bg-none bg-gradient-to-b from-amber-300 to-orange-600 font-black text-amber-950"
                disabled={round?.status !== "betting" || !config?.enabled}
                loading={busy === "bet"}
                onClick={bet}
              >
                <Play /> Bet {formatINR(amount)}
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="h-12"
                disabled={round?.status !== "betting" || !myBet || Boolean(busy)}
                loading={busy === "clear"}
                onClick={clear}
              >
                <Eraser />
              </Button>
            </div>
          </div>
        </section>
      </div>

      <aside className="space-y-4">
        <section className="surface-panel space-y-2 p-5 text-xs text-muted-foreground">
          <p className="font-semibold text-foreground">How it plays</p>
          <p>
            Twelve cases hold the values on the boards. One of them is the table case everyone plays. Bet before the round starts; then the other cases open in
            three stages, and after each one the banker offers a price for the table case.
          </p>
          <p>Take the deal to be paid that offer at once, or play on. Whoever keeps to the end is paid what the table case holds.</p>
          <p>
            The offer is always the average of the cases still closed, so dealing or playing on are worth the same on average: {Math.round(rtp * 100)}% of the
            stake.
          </p>
        </section>
        <MyBets />
      </aside>
    </div>
  );
}
