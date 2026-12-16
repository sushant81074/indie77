import { useEffect, useRef, useState } from "react";

import { useArcade } from "@/features/games/arcade/shared";
import { BetConsole, Cabinet, GamePage, Logo, ResultPlate, TopStrip, fx, sleep, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { useInstant } from "@/features/games/art/use-instant";
import { cn, formatINR } from "@/lib/utils";

const TOP = 99;
const chanceOf = (call, n) => ({ less: (n - 1) / TOP, more: (TOP - n) / TOP, equal: 1 / TOP, even: 49 / TOP, odd: 50 / TOP })[call];

// A drum that spins and lands on its number.
function Reel({ value, spinning, tone }) {
  const [strip, setStrip] = useState([value ?? "?"]);
  const [offset, setOffset] = useState(0);
  const [animate, setAnimate] = useState(false);
  const last = useRef(value);
  useEffect(() => {
    if (value == null || value === last.current) {
      if (value == null) {
        setStrip(["?"]);
        setOffset(0);
        setAnimate(false);
      }
      last.current = value;
      return;
    }
    // A run of random numbers ending on the new one.
    const run = [last.current ?? "?", ...Array.from({ length: 14 }, () => 1 + Math.floor(Math.random() * TOP)), value];
    last.current = value;
    setAnimate(false);
    setStrip(run);
    setOffset(0);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        setAnimate(true);
        setOffset(run.length - 1);
      }),
    );
  }, [value]);
  return (
    <div className="relative h-[clamp(78px,min(22vw,14vh),150px)] overflow-hidden rounded-xl border-[3px] border-[#2a2f38] bg-[linear-gradient(90deg,#8d8f93_0%,#f1efe9_18%,#ffffff_50%,#f1efe9_82%,#8d8f93_100%)] shadow-[inset_0_10px_18px_rgba(0,0,0,.55),inset_0_-10px_18px_rgba(0,0,0,.55)]">
      <div
        className="absolute inset-x-0 top-0"
        style={{ transform: `translateY(-${offset * 100}%)`, transition: animate ? "transform 1.05s cubic-bezier(.15,.75,.2,1.04)" : "none", height: "100%" }}
      >
        {strip.map((n, i) => (
          <div key={i} className="flex h-full items-center justify-center">
            <span className={cn("font-['Cinzel'] text-[clamp(44px,min(12vw,10vh),92px)] font-black leading-none tabular-nums", tone === "won" ? "text-emerald-700" : tone === "lost" ? "text-rose-700" : "text-[#2b1810]")}>{n}</span>
          </div>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,.35),transparent_28%,transparent_72%,rgba(0,0,0,.35))]" />
      {spinning && <div className="pointer-events-none absolute inset-0 animate-pulse bg-amber-200/10" />}
    </div>
  );
}

// More or Less: a number from 1 to 99 shows. Call the next one: less,
// equal, more, even or odd. One click places the bet and spins the drum.
export default function MoreOrLessPage() {
  const game = useArcade("moreorless");
  const instant = useInstant(game);
  const [amount, setAmount] = useState(10);
  const [current, setCurrent] = useState(null);
  const [next, setNext] = useState(null);
  const [spinning, setSpinning] = useState(false);
  const [tone, setTone] = useState(null);
  const [history, setHistory] = useState([]);
  const [result, showResult] = useFlash(1800);
  const rtp = game.config?.rtp ?? 0.93;

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);
  useEffect(() => {
    game.api
      .getActive()
      .then((res) => setCurrent(res?.current ?? 1 + Math.floor(Math.random() * TOP)))
      .catch(() => setCurrent(1 + Math.floor(Math.random() * TOP)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pays = (call) => (current != null && chanceOf(call, current) > 0 ? rtp / chanceOf(call, current) : null);

  const call = async (which) => {
    if (spinning || instant.busy || current == null || pays(which) == null) return;
    sfx.click();
    setTone(null);
    setNext(null);
    const data = await instant.play({ amount, call: which, current });
    if (!data) return;
    setSpinning(true);
    setNext(data.draw.next);
    for (let i = 0; i < 9; i += 1) {
      sfx.tick();
      await sleep(70 + i * 12);
    }
    await sleep(350);
    setTone(data.won ? "won" : "lost");
    showResult({ win: data.payout, multiplier: data.payout / data.stake, label: `${data.draw.next} · not ${which}` });
    setHistory((h) => [{ n: data.draw.next, won: data.won }, ...h].slice(0, 16));
    instant.shown();
    await sleep(900);
    // The drawn number becomes the one to call against.
    setCurrent(data.draw.next);
    setNext(null);
    setTone(null);
    setSpinning(false);
  };

  const big = (which, label, symbol) => (
    <button
      type="button"
      onClick={() => call(which)}
      disabled={spinning || instant.busy || pays(which) == null || !game.config?.enabled}
      className={cn(
        "ga-btn-3d group relative flex h-[clamp(54px,min(14vw,9vh),92px)] flex-col items-center justify-center rounded-2xl bg-gradient-to-b from-amber-300 via-orange-500 to-orange-700 text-amber-950",
        which === "less" && "[clip-path:polygon(18%_0,100%_0,100%_100%,18%_100%,0_50%)] pl-4",
        which === "more" && "[clip-path:polygon(0_0,82%_0,100%_50%,82%_100%,0_100%)] pr-4",
      )}
    >
      <span className="pointer-events-none absolute inset-x-3 top-1 h-1/2 rounded-xl bg-gradient-to-b from-white/50 to-transparent" />
      <span className="font-['Cinzel'] text-[clamp(26px,6vw,40px)] font-black leading-none">{symbol}</span>
      <span className="text-[10px] font-black uppercase tracking-widest">{label}</span>
    </button>
  );

  const cabinet = (
    <Cabinet theme="steel">
      <TopStrip />
      <div className="px-3 pb-4 pt-2 sm:px-6 sm:pb-6">
        <Logo finish="silver" className="flex items-center justify-center gap-3 text-[clamp(24px,min(6.5vw,5.5vh),54px)]">
          More
          <svg viewBox="0 0 40 60" className="h-[0.95em] w-auto" aria-hidden="true">
            <path d="M6 6 L34 18 L6 30" fill="none" stroke="#f97316" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M34 30 L6 42 L34 54" fill="none" stroke="#f97316" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Less
        </Logo>

        <div className="relative mx-auto mt-3 max-w-[620px]">
          <div className="ga-plate mx-auto mb-3 w-fit rounded-full px-6 py-1.5 font-['Cinzel'] text-sm font-black tracking-wider text-amber-100 sm:text-base">
            {spinning ? "Spinning…" : "Make your choice"}
          </div>
          <div className="ga-steel relative grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-2xl p-2.5 sm:gap-3 sm:p-4">
            <div>
              <p className="mb-1 text-center text-[10px] font-bold uppercase tracking-[0.2em] text-white/60">Next</p>
              <Reel value={next} spinning={spinning} tone={tone} />
            </div>
            <div className="mt-5 flex h-10 w-8 items-center justify-center rounded-lg border-2 border-amber-600/70 bg-gradient-to-b from-zinc-600 to-zinc-800 font-['Cinzel'] text-lg font-black text-amber-300 sm:w-10">
              {tone === "won" ? "✓" : tone === "lost" ? "✕" : "?"}
            </div>
            <div>
              <p className="mb-1 text-center text-[10px] font-bold uppercase tracking-[0.2em] text-white/60">Showing</p>
              <Reel value={current} />
            </div>
          </div>
          <ResultPlate result={result} />
        </div>

        <div className="mx-auto mt-4 max-w-[620px] space-y-3">
          <BetConsole amount={amount} setAmount={setAmount} config={game.config} disabled={spinning || instant.busy} />
          <div className="grid grid-cols-3 gap-2 text-center text-xs font-bold tabular-nums text-amber-100/90">
            <span>{pays("less") ? fx(pays("less")) : "—"}</span>
            <span>{pays("equal") ? fx(pays("equal")) : "—"}</span>
            <span>{pays("more") ? fx(pays("more")) : "—"}</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {big("less", "Less", "<")}
            {big("equal", "Equal", "=")}
            {big("more", "More", ">")}
          </div>
          <div className="grid grid-cols-[auto_1fr_1fr_auto] items-center gap-2">
            <span className="text-xs font-bold tabular-nums text-amber-100/90">{fx(pays("even") ?? 0)}</span>
            {["even", "odd"].map((which) => (
              <button
                key={which}
                type="button"
                onClick={() => call(which)}
                disabled={spinning || instant.busy || !game.config?.enabled}
                className="ga-btn-3d h-11 rounded-xl bg-gradient-to-b from-[#b8665a] to-[#6d2e26] font-['Cinzel'] text-sm font-black uppercase tracking-wider text-rose-50"
              >
                {which}
              </button>
            ))}
            <span className="text-xs font-bold tabular-nums text-amber-100/90">{fx(pays("odd") ?? 0)}</span>
          </div>
          <div className="flex items-center gap-1 overflow-hidden">
            {history.map((h, i) => (
              <span key={i} className={cn("flex h-6 min-w-7 shrink-0 items-center justify-center rounded px-1 text-[11px] font-black tabular-nums", h.won ? "bg-emerald-400 text-emerald-950" : "bg-white/10 text-white/70")}>
                {h.n}
              </span>
            ))}
          </div>
          <p className="text-center text-[11px] text-white/60">Win on {"<"} {formatINR(amount * (pays("less") ?? 0))} · on {">"} {formatINR(amount * (pays("more") ?? 0))}</p>
        </div>
      </div>
    </Cabinet>
  );

  return (
    <GamePage
      game={game}
      cabinet={cabinet}
      rules={
        <p>
          A number from 1 to 99 is showing. Call the next one: less, equal or more than it, or even or odd. Each button shows what it pays; the less likely the
          call, the more it pays. One click places the bet and spins the drum, and the new number shows for your next call.
        </p>
      }
      describe={(row) => `${row.params?.call ?? "?"} vs ${row.result?.current ?? "?"} → ${row.result?.draw?.next ?? "?"}`}
    />
  );
}
