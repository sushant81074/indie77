import { useCallback, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, FastForward, HandCoins, Play } from "lucide-react";

import { hiloApi } from "@/api/games";
import { applyWallet } from "@/features/account/profile-query";
import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";
import { AmountInput } from "@/features/games/crash/AmountInput";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { notifySuccess } from "@/lib/notify";
import { cn, formatINR } from "@/lib/utils";
import { Button } from "@/ui/button";
import { requireOk } from "@/lib/query-ok";

const RANKS = { 1: "A", 11: "J", 12: "Q", 13: "K" };
const SUITS = { spades: "♠", clubs: "♣", hearts: "♥", diamonds: "♦" };
const isRed = (card) => card?.suit === "hearts" || card?.suit === "diamonds";
const floor2 = (value) => Math.floor(value * 100 + 1e-9) / 100;
// Near 1x the cents hide the gain (1.0075x would read 1.00x), so show 3 places there.
const formatX = (value) => (value < 1.1 ? (Math.floor(value * 1000 + 1e-9) / 1000).toFixed(3) : floor2(value).toFixed(2));

function Card({ card, size = "lg", dim }) {
  if (!card) return null;
  const rank = RANKS[card.rank] ?? card.rank;
  const big = size === "lg";
  return (
    <div
      className={cn(
        "relative flex flex-col justify-between rounded-2xl border-2 border-white/70 bg-gradient-to-br from-white to-slate-200 shadow-[0_12px_40px_rgba(0,0,0,0.45)] transition-transform",
        big ? "h-40 w-28 p-3 sm:h-48 sm:w-32 xl:h-64 xl:w-44 xl:p-4" : "h-16 w-11 rounded-lg p-1",
        isRed(card) ? "text-rose-600" : "text-slate-900",
        dim && "opacity-50",
      )}
    >
      <span className={cn("font-display font-black leading-none", big ? "text-2xl sm:text-3xl xl:text-4xl" : "text-sm")}>{rank}</span>
      <span className={cn("self-center leading-none", big ? "text-5xl sm:text-6xl xl:text-8xl" : "text-xl")}>{SUITS[card.suit]}</span>
      {big && <span className="rotate-180 self-end font-display text-2xl font-black leading-none sm:text-3xl xl:text-4xl">{rank}</span>}
    </div>
  );
}

function Option({ label, icon: Icon, offer, onClick, disabled, tone }) {
  const available = offer?.available;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || !available}
      className={cn(
        "flex w-full min-w-0 flex-col items-center gap-1 overflow-hidden rounded-xl border-2 border-white/10 px-2 py-2.5 text-white transition-all enabled:hover:-translate-y-0.5 enabled:hover:border-white/40 disabled:opacity-40 sm:py-3",
        tone,
      )}
    >
      <span className="max-w-full text-balance break-words text-center text-[11px] font-bold uppercase leading-tight tracking-wide sm:tracking-wider">{label}</span>
      {Icon && <Icon className="size-5 sm:size-6" />}
      <span className="max-w-full truncate font-display text-base font-bold tabular-nums sm:text-lg">{available ? `${formatX(offer.multiplier)}x` : "—"}</span>
      <span className="text-[11px] opacity-80">{offer ? `${(offer.chance * 100).toFixed(1)}%` : ""}</span>
    </button>
  );
}

export default function HiloPage() {
  const queryClient = useQueryClient();
  const { data: config } = useQuery({ queryKey: ["hilo", "config"], queryFn: requireOk(hiloApi.getConfig, "The game's settings"), select: (res) => res?.data });
  const { data: profile } = useBalancePolling();
  const [amount, setAmount] = useState(100);
  const [preview, setPreview] = useState(null);
  const [game, setGame] = useState(null);
  const [last, setLast] = useState(null);
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    if (config) setAmount((value) => Math.max(value, config.min_bet));
  }, [config]);

  const deal = useCallback(async () => {
    const res = await hiloApi.deal();
    if (res?.status) setPreview(res.data);
  }, []);

  // Resume a game left open, else deal a starting card.
  useEffect(() => {
    (async () => {
      try {
        const res = await hiloApi.getActive();
        if (res?.data) setGame(res.data);
        else await deal();
      } catch {
        // Shown by the API client.
      }
    })();
  }, [deal]);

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

  const playing = game?.status === "active";
  const card = playing || game ? game.card : preview?.card;
  const offers = playing ? game.offers : preview?.offers;

  const start = () =>
    run("start", async () => {
      const res = await hiloApi.start({ amount, card: preview.card });
      if (res?.status) {
        sfx.chip();
        setGame(res.data);
        setLast(null);
        applyWallet(res);
      }
    });
  const guess = (choice) =>
    run(choice, async () => {
      const res = await hiloApi.guess(choice);
      if (!res?.status) return;
      sfx.flip();
      if (res.data.status === "lost") setTimeout(sfx.lose, 250);
      else if (res.data.status === "active") setTimeout(sfx.coin, 200);
      setGame(res.data);
      setLast(res.data.last);
      if (res.data.status !== "active") {
        applyWallet(res);
        queryClient.invalidateQueries({ queryKey: ["hilo", "history"] });
        if (res.data.status === "collected") notifySuccess(`Collected ${formatINR(res.data.payout)}`);
      }
    });
  const skip = () =>
    run("skip", async () => {
      if (!playing) return deal();
      const res = await hiloApi.skip();
      if (res?.status) {
        sfx.flip();
        setGame(res.data);
      }
    });
  const collect = () =>
    run("collect", async () => {
      const res = await hiloApi.collect();
      if (res?.status) {
        sfx.register();
        voice.cashOut();
        setGame(res.data);
        applyWallet(res);
        queryClient.invalidateQueries({ queryKey: ["hilo", "history"] });
        notifySuccess(`Collected ${formatINR(res.data.payout)}`);
      }
    });
  const newGame = () =>
    run("new", async () => {
      setGame(null);
      setLast(null);
      await deal();
    });

  const { data: history = [] } = useQuery({
    queryKey: ["hilo", "history"],
    queryFn: () => hiloApi.getHistory({ limit: 12 }),
    select: (res) => res?.data ?? [],
  });
  const optionsDisabled = !playing || Boolean(busy);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="relative overflow-hidden rounded-2xl border bg-[radial-gradient(120%_80%_at_50%_0%,#2b3a87_0%,#141c4a_55%,#0a0f2b_100%)] p-4 shadow-card sm:p-6">
          <h1 className="text-center font-display text-3xl font-black tracking-tight text-white drop-shadow sm:text-4xl">
            HI<span className="text-rose-400">·</span>LO
          </h1>
          <div className="mt-4 grid grid-cols-2 items-center gap-3 sm:mt-6 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] xl:gap-5">
            <div className="space-y-3">
              <Option
                label="Black"
                offer={offers?.black}
                disabled={optionsDisabled}
                onClick={() => guess("black")}
                tone="bg-slate-800"
                icon={() => <span className="text-xl sm:text-2xl">♠ ♣</span>}
              />
              <Option
                label={offers?.lower?.strict ? "Lower" : "Lower or same"}
                icon={ArrowDown}
                offer={offers?.lower}
                disabled={optionsDisabled}
                onClick={() => guess("lower")}
                tone="bg-indigo-700"
              />
            </div>
            <div className="order-first col-span-2 flex flex-col items-center gap-3 sm:order-none sm:col-span-1">
              <Card card={card} dim={game?.status === "lost"} />
              {game?.status === "lost" && <p className="font-bold text-rose-300">Wrong guess: game over</p>}
              {game?.status === "collected" && <p className="font-bold text-success">Collected {formatINR(game.payout)}</p>}
              {playing && game.guesses > 0 && (
                <p className="text-sm text-white/80">
                  Win so far <span className="font-bold text-white">{formatINR(game.win)}</span> ({formatX(game.multiplier)}x)
                </p>
              )}
            </div>
            <div className="space-y-3">
              <Option
                label="Red"
                offer={offers?.red}
                disabled={optionsDisabled}
                onClick={() => guess("red")}
                tone="bg-rose-700"
                icon={() => <span className="text-xl sm:text-2xl">♥ ♦</span>}
              />
              <Option
                label={offers?.higher?.strict ? "Higher" : "Higher or same"}
                icon={ArrowUp}
                offer={offers?.higher}
                disabled={optionsDisabled}
                onClick={() => guess("higher")}
                tone="bg-emerald-700"
              />
            </div>
          </div>
          {(game?.steps?.length ?? 0) > 0 && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-1.5">
              {game.steps.map((step, i) => (
                <div
                  key={i}
                  className={cn("rounded-lg p-0.5", step.won ? "bg-emerald-400/60" : "bg-rose-500/70")}
                  title={`${step.choice} · ${step.won ? "right" : "wrong"}`}
                >
                  <Card card={step.card} size="sm" />
                </div>
              ))}
            </div>
          )}
          {last && playing && <p className="mt-3 text-center text-sm text-success">Correct! Next guess or collect.</p>}
        </section>

        <aside className="space-y-4">
          <section className="surface-panel space-y-4 p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">Wallet</p>
              <p className="text-gold-gradient font-display text-lg font-bold">{formatINR(profile?.user?.wallet_balance)}</p>
            </div>
            <AmountInput
              value={amount}
              onChange={setAmount}
              min={config?.min_bet}
              max={config?.max_bet}
              disabled={playing || Boolean(busy)}
              presets={[100, 500, 1000, 5000]}
            />
            {playing ? (
              <>
                <Button
                  size="lg"
                  className="w-full bg-none bg-emerald-500 text-white hover:bg-emerald-500/90"
                  disabled={game.guesses === 0 || Boolean(busy)}
                  loading={busy === "collect"}
                  onClick={collect}
                >
                  <HandCoins /> Collect {game.guesses > 0 ? formatINR(game.win) : ""}
                </Button>
                <Button variant="outline" className="w-full" disabled={game.skips_left <= 0 || Boolean(busy)} loading={busy === "skip"} onClick={skip}>
                  <FastForward /> Skip card ({game.skips_left} left)
                </Button>
              </>
            ) : game ? (
              <Button size="lg" className="w-full" loading={busy === "new"} onClick={newGame}>
                <Play /> New game
              </Button>
            ) : (
              <>
                <Button size="lg" className="w-full" disabled={!preview || !config?.enabled || Boolean(busy)} loading={busy === "start"} onClick={start}>
                  <Play /> Bet {formatINR(amount)}
                </Button>
                <Button variant="outline" className="w-full" disabled={Boolean(busy)} loading={busy === "skip"} onClick={skip}>
                  <FastForward /> Different card
                </Button>
              </>
            )}
          </section>
          <section className="surface-panel space-y-2 p-5 text-xs text-muted-foreground">
            <p className="font-semibold text-foreground">How it works</p>
            <p>
              Pick a starting card (change it as often as you like), bet, then guess the next card: red, black, higher or same, or lower or same (Ace low, King
              high). On an Ace you guess strictly higher, on a King strictly lower. Every card comes from a fresh deck.
            </p>
            <p>
              Each right guess raises your win by the odds shown; collect any time, or lose it all on a wrong guess. You can skip up to 5 cards between guesses.
              Return to player {Math.round((config?.rtp ?? 0.93) * 100)}%, up to 5000x.
            </p>
          </section>
          <section className="surface-panel p-5">
            <p className="mb-2 text-sm font-semibold">My games</p>
            {history.length === 0 ? (
              <p className="text-xs text-muted-foreground">No games yet.</p>
            ) : (
              <div className="space-y-1 text-xs">
                {history.map((row) => (
                  <div key={row._id} className="flex justify-between rounded-md bg-secondary/40 px-3 py-1.5">
                    <span className="text-muted-foreground">{row.guesses} guesses</span>
                    <span className="tabular-nums">{formatINR(row.amount)}</span>
                    <span className={cn("font-semibold tabular-nums", row.payout > 0 ? "text-success" : "text-muted-foreground")}>
                      {row.payout > 0 ? `+${formatINR(row.payout)}` : "Lost"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
