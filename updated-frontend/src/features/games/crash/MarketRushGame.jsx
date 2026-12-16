import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Minus, Plus, Users } from "lucide-react";

import { sfx } from "@/features/games/art/sfx";
import { ActionButton, PanelTabs, panelClass } from "@/features/games/crash/ActionButton";
import { MIN_AUTO_CASHOUT, floor2, multiplierDown, multiplierUp } from "@/features/games/crash/crash-math";
import { LINE_COLOR, LINE_NAME } from "@/features/games/crash/market-rush";
import { BalancePlate, InfoSoundButtons } from "@/features/games/crash/InfoSoundButtons";
import { MarketRushChart } from "@/features/games/crash/MarketRushChart";
import { CRASH_THEMES } from "@/features/games/crash/themes";
import { useCrashGame, useFlightClock } from "@/features/games/crash/use-crash-game";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { notifySuccess } from "@/lib/notify";
import { cn, formatINR } from "@/lib/utils";
import { Switch } from "@/ui/switch";

// Market Rush: two lines, Back and Lay, rise from 1.00x together, each
// crashing at its own point (Back at the top edge, Lay at the bottom). Back
// either line or both, from each of two bet panels (four bets a round), and
// collect each bet on its own before its line crashes.
const LINES = ["a", "b"];
const ROUNDS = [10, 25, 50, 100, Infinity];

/** A line right now: its multiplier (frozen once it crashed) and whether it is down. */
const lineNow = (round, clock, line) => {
  const point = line === "b" ? round?.crash_point_b : round?.crash_point;
  const down = Boolean(round && (round.status === "crashed" || round[`${line}_crashed`]));
  if (down && point != null) return { multiplier: point, down: true };
  return { multiplier: clock.phase === "flying" ? clock.multiplier : 1, down: false };
};

/** The last rounds: each line's result, side by side. */
function History({ history }) {
  return (
    <div className="flex gap-1 overflow-x-auto pb-1 [scrollbar-width:none]">
      {history.map((h) => (
        <span key={h.round_no} className="flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-black/40 px-2 py-1 font-display text-xs font-black tabular-nums">
          <span style={{ color: LINE_COLOR.a }}>{floor2(h.crash_point).toFixed(2)}x</span>
          <span className="text-white/25">|</span>
          <span style={{ color: LINE_COLOR.b }}>{h.crash_point_b != null ? `${floor2(h.crash_point_b).toFixed(2)}x` : "—"}</span>
        </span>
      ))}
    </div>
  );
}

/** Market Rush's rules, shown from the (i) button. */
function MarketRushRules({ config }) {
  return (
    <>
                <p>
                  Two lines, <b style={{ color: LINE_COLOR.a }}>Back</b> and <b style={{ color: LINE_COLOR.b }}>Lay</b>, start each round at 1.00x and rise together, faster and faster. Each crashes on its own: Back when it hits the top edge, Lay when it hits the bottom. When one crashes its multiplier stops; the other carries on until it crashes too.
                </p>
                <p>
                  Bet on Back, Lay or both, from up to two panels: four bets a round. Collect each bet on its own before its line crashes and win the bet times that line&apos;s multiplier; if its line crashes first, the bet is lost. Bets placed during a round go into the next one, and can be cancelled until it starts. Quick amounts add to your stake. Auto collect pays as soon as the line reaches your multiplier; Autoplay bets every round until its rounds are played or a stop condition is met.
                </p>
                <p>
                  Each line&apos;s crash point is drawn on its own when the round opens and kept on the server until it crashes; both can crash at 1.00x. Wins up to 1000x. Return to player {Math.round(config.rtp * 100)}%. Bets ₹{config.min_bet} to ₹{config.max_bet.toLocaleString("en-IN")}, up to {formatINR(config.max_win)} per bet.
                </p>
    </>
  );
}

/** Who is backing which line this round. */
function Sides({ bets, roundNo }) {
  const now = bets.filter((b) => b.round_no === roundNo && b.line);
  const count = (line) => new Set(now.filter((b) => b.line === line).map((b) => b.player)).size;
  const stake = (line) => now.filter((b) => b.line === line).reduce((s, b) => s + b.amount, 0);
  const total = stake("a") + stake("b");
  const share = total ? stake("a") / total : 0.5;
  return (
    <div className="rounded-xl border border-white/10 bg-black/40 px-3 py-2">
      <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider">
        <span style={{ color: LINE_COLOR.a }}>
          {LINE_NAME.a} <Users className="-mt-0.5 inline size-3" /> {count("a")}
        </span>
        <span className="text-white/60">
          <Users className="-mt-0.5 inline size-3" /> {new Set(now.map((b) => b.player)).size}
        </span>
        <span style={{ color: LINE_COLOR.b }}>
          {LINE_NAME.b} <Users className="-mt-0.5 inline size-3" /> {count("b")}
        </span>
      </div>
      <div className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="transition-all duration-500" style={{ width: `${share * 100}%`, background: LINE_COLOR.a }} />
        <div className="flex-1 transition-all duration-500" style={{ background: LINE_COLOR.b }} />
      </div>
    </div>
  );
}

/**
 * One line's settings on a panel: auto collect, and autoplay (a bet every
 * round) with its stop conditions.
 */
function LineAuto({ line, auto, setAuto, minAuto, locked }) {
  const set = (patch) => setAuto((a) => ({ ...a, ...patch }));
  const num = (value) => value.replace(/[^\d.]/g, "");
  const stepBtn = "flex size-7 shrink-0 items-center justify-center rounded-lg border bg-background/60 hover:bg-white/10 disabled:opacity-40";
  // − and + step the multiplier (0.10 under 3x, 0.50 under 10x, then 1 and 10).
  const nudge = (move) => setAuto((a) => ({ ...a, collectAt: Math.max(minAuto, move(Math.max(minAuto, Number(a.collectAt) || minAuto), minAuto)).toFixed(2) }));
  const input = "h-8 w-16 rounded-lg border bg-background/60 px-2 text-center text-xs font-bold tabular-nums outline-none disabled:opacity-50";
  return (
    <div className="space-y-2 rounded-xl border border-white/5 bg-black/30 p-3 text-xs">
      <p className="font-black uppercase tracking-wider" style={{ color: LINE_COLOR[line] }}>
        {LINE_NAME[line]}
      </p>
      <label className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 font-semibold">
          <Switch checked={auto.collectOn} onCheckedChange={(on) => set({ collectOn: on })} disabled={locked} aria-label={`Auto collect ${LINE_NAME[line]}`} /> Auto collect at
        </span>
        <span className="flex items-center gap-1">
          <button type="button" className={stepBtn} disabled={!auto.collectOn || locked || Number(auto.collectAt) <= minAuto} onClick={() => nudge(multiplierDown)} aria-label={`Lower ${LINE_NAME[line]} auto collect`}>
            <Minus className="size-3" strokeWidth={3} />
          </button>
          <input
            value={auto.collectAt}
            disabled={!auto.collectOn || locked}
            inputMode="decimal"
            onChange={(e) => set({ collectAt: num(e.target.value) })}
            onBlur={() => set({ collectAt: Math.max(minAuto, floor2(Number(auto.collectAt) || minAuto)).toFixed(2) })}
            className={input}
            aria-label={`${LINE_NAME[line]} auto collect multiplier`}
          />
          x
          <button type="button" className={stepBtn} disabled={!auto.collectOn || locked} onClick={() => nudge(multiplierUp)} aria-label={`Raise ${LINE_NAME[line]} auto collect`}>
            <Plus className="size-3" strokeWidth={3} />
          </button>
        </span>
      </label>
      <label className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 font-semibold">
          <Switch checked={auto.on} onCheckedChange={(on) => set({ on, left: auto.rounds, ids: [], startedOn: null })} aria-label={`Autoplay ${LINE_NAME[line]}`} /> Autoplay
        </span>
        <select value={String(auto.rounds)} disabled={auto.on} onChange={(e) => set({ rounds: Number(e.target.value) })} className="h-8 rounded-lg border bg-background/60 px-2 font-bold disabled:opacity-50" aria-label="Rounds">
          {ROUNDS.map((n) => (
            <option key={n} value={String(n)}>
              {n === Infinity ? "∞ rounds" : `${n} rounds`}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex items-center justify-between gap-1">
          <span className="text-muted-foreground">Stop if won ₹</span>
          <input value={auto.stopWin} disabled={auto.on} inputMode="decimal" placeholder="—" onChange={(e) => set({ stopWin: num(e.target.value) })} className={input} aria-label="Stop when profit passes" />
        </label>
        <label className="flex items-center justify-between gap-1">
          <span className="text-muted-foreground">Stop if lost ₹</span>
          <input value={auto.stopLoss} disabled={auto.on} inputMode="decimal" placeholder="—" onChange={(e) => set({ stopLoss: num(e.target.value) })} className={input} aria-label="Stop before loss passes" />
        </label>
      </div>
    </div>
  );
}

/** The stake: halve, double, type it, or add a quick amount; × resets to the minimum. */
function Stake({ value, onChange, min = 1, max, disabled }) {
  const clamp = (v) => Math.min(max ?? v, Math.max(min, Math.round(v * 100) / 100));
  const btn = "flex h-8 min-w-8 items-center justify-center rounded-md bg-white/10 px-2 text-xs font-black text-white transition-colors hover:bg-white/20 disabled:opacity-40";
  return (
    <div className="min-w-0 space-y-1.5">
      <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/45 p-1">
        <button type="button" className={btn} disabled={disabled} onClick={() => onChange(clamp(value / 2))} aria-label="Halve the stake">
          ½
        </button>
        <input
          value={value}
          disabled={disabled}
          inputMode="decimal"
          onChange={(e) => onChange(Number(e.target.value.replace(/[^\d.]/g, "")) || 0)}
          onBlur={() => onChange(clamp(value))}
          className="min-w-0 flex-1 bg-transparent text-center font-display text-lg font-black tabular-nums text-white outline-none disabled:opacity-60"
          aria-label="Stake"
        />
        <button type="button" className={btn} disabled={disabled} onClick={() => onChange(clamp(value * 2))} aria-label="Double the stake">
          2×
        </button>
        <button type="button" className={cn(btn, "text-white/60")} disabled={disabled} onClick={() => onChange(clamp(min))} aria-label="Reset the stake">
          ×
        </button>
      </div>
      <div className="grid grid-cols-4 gap-1">
        {[10, 50, 100, 500].map((add) => (
          <button key={add} type="button" disabled={disabled} onClick={() => onChange(clamp(value + add))} className="h-6 rounded-md border border-white/10 text-[11px] font-bold tabular-nums text-white/70 transition-colors hover:border-white/30 hover:text-white disabled:opacity-40">
            +{add}
          </button>
        ))}
      </div>
    </div>
  );
}

const NEW_AUTO = { collectOn: false, collectAt: "2.00", on: false, rounds: Infinity, left: Infinity, stopWin: "", stopLoss: "", ids: [] };

/** A bet panel: one stake, a Back and a Lay button, each bet collected on its own. */
function BetPanel({ game, clock, slot, onRemove, onAdd, wide }) {
  const { config, round, mine } = game;
  const [amount, setAmount] = useState(10);
  const [tab, setTab] = useState("bet");
  const [busy, setBusy] = useState({});
  const [autos, setAutos] = useState({ a: { ...NEW_AUTO }, b: { ...NEW_AUTO } });
  const placedFor = useRef({});
  const minAuto = config?.min_auto_cashout ?? MIN_AUTO_CASHOUT;
  const roundNo = round?.round_no ?? 0;

  useEffect(() => {
    if (config) setAmount((value) => Math.max(value, config.min_bet));
  }, [config]);

  const betOn = (line) => mine.find((b) => b.slot === slot && b.line === line && b.status === "active" && (b.round_no === roundNo || b.round_no === roundNo + 1));
  const resultOn = (line) => mine.find((b) => b.slot === slot && b.line === line && b.round_no === roundNo && (b.status === "won" || b.status === "lost"));
  // Right after a bet settles its button turns back into Bet: held off for a
  // moment so a late tap on Collect doesn't place a bet on the next round.
  const [guard, setGuard] = useState({});
  const seenResult = useRef({});
  const results = LINES.map((line) => resultOn(line)?._id ?? "").join("|");
  useEffect(() => {
    results.split("|").forEach((id, i) => {
      const line = LINES[i];
      if (!id || seenResult.current[line] === id) return;
      seenResult.current[line] = id;
      setGuard((g) => ({ ...g, [line]: Date.now() + 1200 }));
      setTimeout(() => setGuard((g) => ({ ...g, [line]: 0 })), 1250);
    });
  }, [results]);
  const setAutoOf = (line) => (update) => setAutos((all) => ({ ...all, [line]: typeof update === "function" ? update(all[line]) : update }));
  const run = async (line, work) => {
    setBusy((b) => ({ ...b, [line]: true }));
    try {
      return await work();
    } catch {
      // Shown by the API client.
      return null;
    } finally {
      setBusy((b) => ({ ...b, [line]: false }));
    }
  };
  const place = (line, stake = amount) =>
    run(line, async () => {
      const auto = autos[line];
      const res = await game.placeBet({ amount: stake, slot, line, autoCashout: auto.collectOn ? Number(auto.collectAt) : null });
      if (res?.status && res.message !== "Bet placed") notifySuccess(`${LINE_NAME[line]}: ${res.message}`);
      return res;
    });

  // Autoplay: a bet on each line that has it on, as each round opens, until a stop condition.
  useEffect(() => {
    if (!round || round.status !== "betting") return;
    for (const line of LINES) {
      const auto = autos[line];
      if (!auto.on || betOn(line) || placedFor.current[line] === round.round_no) continue;
      const settled = mine.filter((b) => auto.ids.includes(b._id) && (b.status === "won" || b.status === "lost"));
      const profit = settled.reduce((s, b) => s + (b.status === "won" ? b.payout : 0) - b.amount, 0);
      const stop =
        auto.left <= 0
          ? "all rounds played"
          : auto.stopWin && profit > Number(auto.stopWin)
            ? `won ${formatINR(profit)}`
            : auto.stopLoss && -profit + amount > Number(auto.stopLoss)
              ? "the next bet could pass your loss limit"
              : null;
      if (stop) {
        setAutoOf(line)((a) => ({ ...a, on: false }));
        notifySuccess(`${LINE_NAME[line]} autoplay stopped: ${stop}.`);
        continue;
      }
      placedFor.current[line] = round.round_no;
      place(line).then((res) => {
        if (res?.status) setAutoOf(line)((a) => ({ ...a, left: a.left - 1, ids: [...a.ids, res.data._id] }));
        else setAutoOf(line)((a) => ({ ...a, on: false }));
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round?.round_no, round?.status, autos.a.on, autos.b.on]);

  const button = (line) => {
    const bet = betOn(line);
    const now = lineNow(round, clock, line);
    const inFlight = bet && bet.round_no === roundNo && clock.phase === "flying";
    if (inFlight && !now.down) {
      return (
        <ActionButton
          tone="cashout"
          caption={`Collect ${LINE_NAME[line]}`}
          value={formatINR(bet.amount * now.multiplier)}
          note={`${floor2(now.multiplier).toFixed(2)}x`}
          busy={busy[line]}
          className="!min-h-[66px]"
          onClick={() =>
            run(line, async () => {
              const res = await game.cashOut(bet._id);
              if (res?.status) notifySuccess(`${LINE_NAME[line]}: won ${formatINR(res.data.payout)} at ${res.data.cashout_at}x`);
            })
          }
        />
      );
    }
    if (bet) {
      const waiting = bet.round_no !== roundNo;
      return (
        <ActionButton
          tone="idle"
          caption="Cancel"
          value={formatINR(bet.amount)}
          note={waiting ? "Waiting for next round" : clock.phase === "betting" ? `${LINE_NAME[line]} bet placed` : "In this round"}
          busy={busy[line]}
          disabled={!waiting && clock.phase !== "betting"}
          className="!min-h-[66px]"
          onClick={() => run(line, () => game.cancelBet(bet._id))}
        />
      );
    }
    return (
      <ActionButton
        tone={line === "a" ? "over" : "under"}
        caption={`Bet ${LINE_NAME[line]}`}
        value={formatINR(amount)}
        note={clock.phase === "betting" ? (autos[line].collectOn ? `Auto collect ${autos[line].collectAt}x` : null) : "Next round"}
        busy={busy[line]}
        disabled={!config?.enabled || guard[line] > Date.now()}
        className="!min-h-[66px]"
        onClick={() => place(line)}
      />
    );
  };
  const result = (line) => {
    const r = resultOn(line);
    if (!r) return autos[line].on ? <span className="text-[10px] font-bold text-amber-300">Autoplay{autos[line].left !== Infinity ? ` · ${autos[line].left} left` : ""}</span> : <span className="text-[10px] text-white/35">{LINE_NAME[line]} pays its multiplier</span>;
    return r.status === "won" ? (
      <span className="animate-stage-in text-[11px] font-bold text-emerald-300">
        +{formatINR(r.payout)} at {r.cashout_at}x
      </span>
    ) : (
      <span className="text-[11px] font-bold text-rose-300">Lost {formatINR(r.amount)}</span>
    );
  };

  const locked = LINES.some((line) => betOn(line));
  const autoOn = autos.a.on || autos.b.on || autos.a.collectOn || autos.b.collectOn;
  return (
    <section className={cn(panelClass, "!p-2.5")}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[10px] font-black uppercase tracking-[0.25em] text-white/50">Panel {slot}</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab((t) => (t === "auto" ? "bet" : "auto"))}
            className={cn("rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-colors", tab === "auto" ? "border-amber-300/60 bg-amber-300/15 text-amber-200" : autoOn ? "border-amber-300/40 text-amber-200" : "border-white/15 text-white/70 hover:bg-white/10")}
            aria-pressed={tab === "auto"}
          >
            Auto{autoOn ? " · on" : ""}
          </button>
          {onRemove && (
            <button type="button" onClick={onRemove} disabled={locked || autos.a.on || autos.b.on} className="flex size-6 items-center justify-center rounded-full border border-white/15 text-white/70 hover:bg-white/10 disabled:opacity-40" aria-label="Remove this bet panel">
              <Minus className="size-3.5" />
            </button>
          )}
          {onAdd && (
            <button type="button" onClick={onAdd} className="flex items-center gap-0.5 rounded-full border border-white/15 px-2.5 py-0.5 text-[11px] font-bold text-white/70 hover:bg-white/10" aria-label="Add a second bet panel">
              <Plus className="size-3" /> Panel
            </button>
          )}
        </div>
      </div>
      <div className={cn("grid gap-2", wide && "sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)]")}>
        <Stake value={amount} onChange={setAmount} min={config?.min_bet} max={config?.max_bet} disabled={locked} />
        <div className="grid grid-cols-2 gap-2">
          {LINES.map((line) => (
            <div key={line} className="flex min-w-0 flex-col items-stretch gap-0.5 text-center">
              {button(line)}
              {result(line)}
            </div>
          ))}
        </div>
      </div>
      {tab === "auto" && (
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {LINES.map((line) => (
            <LineAuto key={line} line={line} auto={autos[line]} setAuto={setAutoOf(line)} minAuto={minAuto} locked={Boolean(betOn(line))} />
          ))}
        </div>
      )}
    </section>
  );
}

/** Everyone's bets this round (Back and Lay), and the player's own past bets. */
function Feed({ game }) {
  const [tab, setTab] = useState("all");
  const roundNo = game.round?.round_no;
  const { data: myBets = [] } = useQuery({
    queryKey: ["crash", game.game, "my-bets"],
    queryFn: () => game.api.getMyBets({ limit: 30 }),
    select: (res) => res?.data ?? [],
    enabled: tab === "mine",
  });
  const mineIds = new Set(game.mine.map((b) => b._id));
  const rows = tab === "all" ? game.bets.filter((b) => b.round_no === roundNo) : myBets;
  return (
    <aside className="surface-panel flex max-h-[760px] flex-col overflow-hidden p-0">
      <div className="flex items-center justify-between border-b border-white/10 p-3">
        <PanelTabs
          tabs={[
            ["all", "Live bets"],
            ["mine", "My bets"],
          ]}
          value={tab}
          onChange={setTab}
        />
        <span className="text-xs font-semibold text-muted-foreground">{rows.length}</span>
      </div>
      <div className="flex-1 space-y-1 overflow-y-auto p-2 text-xs">
        {rows.length === 0 && <p className="p-4 text-center text-muted-foreground">{tab === "all" ? "No bets on this round yet." : "Your bets will show here."}</p>}
        {rows.map((b) => (
          <div key={b._id} className={cn("grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-2 rounded-lg px-2 py-1.5", mineIds.has(b._id) ? "bg-amber-400/10 ring-1 ring-amber-300/30" : "bg-white/[0.03]")}>
            <span className="truncate font-semibold">{tab === "all" ? b.player : `Round ${b.round_no}`}</span>
            <span className="rounded px-1.5 py-0.5 text-[10px] font-black uppercase" style={{ color: LINE_COLOR[b.line], background: `${LINE_COLOR[b.line]}22` }}>
              {LINE_NAME[b.line] ?? "—"}
            </span>
            <span className="tabular-nums text-white/80">{formatINR(b.amount)}</span>
            <span className={cn("w-20 text-right font-bold tabular-nums", b.status === "won" ? "text-emerald-300" : b.status === "lost" ? "text-rose-300/70" : "text-white/50")}>
              {b.status === "won" ? `${b.cashout_at}x · ${formatINR(b.payout)}` : b.status === "lost" ? (b.crash_point ? `lost at ${b.crash_point}x` : "lost") : "in play"}
            </span>
          </div>
        ))}
      </div>
    </aside>
  );
}

/** A line's multiplier on the chart, with what the player's bets on it are worth now. */
function LineTicker({ line, now, phase, stake, potential, flash }) {
  const color = LINE_COLOR[line];
  const down = now.down && phase !== "betting";
  return (
    <div className={cn("pointer-events-none absolute right-2 flex flex-col items-end sm:right-3", line === "a" ? "top-[26px]" : "bottom-[26px] flex-col-reverse")}>
      <span className="text-[9px] font-black uppercase tracking-[0.25em]" style={{ color }}>
        {LINE_NAME[line]} {down ? "· crashed" : line === "a" ? "▲" : "▼"}
      </span>
      <span
        key={flash}
        className={cn("font-display text-2xl font-black leading-none tabular-nums sm:text-[34px]", down && "opacity-50", flash && down && "mr-shake")}
        style={{ color, textShadow: `0 0 16px ${color}88` }}
      >
        {phase === "betting" ? "1.00" : floor2(now.multiplier).toFixed(2)}x
      </span>
      {stake > 0 && (
        <span className={cn("mt-0.5 rounded-full px-2 py-px text-[10px] font-bold tabular-nums", down ? "bg-white/10 text-white/50" : "bg-amber-300/20 text-amber-100")}>
          {formatINR(stake)} → {down ? "lost" : formatINR(potential)}
        </span>
      )}
    </div>
  );
}

export function MarketRushGame({ gameKey }) {
  const theme = CRASH_THEMES[gameKey];
  const game = useCrashGame(gameKey);
  const growth = game.config?.growth ?? 0.08;
  const clock = useFlightClock(game.round, game.serverNow, growth);
  const { data: profile } = useBalancePolling();
  const [panels, setPanels] = useState(() => (localStorage.getItem("marketrush-panels") === "2" ? 2 : 1));
  const [collecting, setCollecting] = useState(false);
  const round = game.round;
  const roundNo = round?.round_no;
  const lines = useMemo(() => Object.fromEntries(LINES.map((line) => [line, lineNow(round, clock, line)])), [round, clock]);

  useEffect(() => localStorage.setItem("marketrush-panels", String(panels)), [panels]);
  // A thud as each line goes down, and its edge flashes.
  const heard = useRef({});
  const [flash, setFlash] = useState({});
  useEffect(() => {
    for (const line of LINES) {
      const key = `${roundNo}:${line}`;
      if (lines[line].down && round?.status !== "betting" && !heard.current[key]) {
        heard.current[key] = true;
        if (round?.status === "flying" || round?.status === "crashed") {
          sfx.crash();
          setFlash((f) => ({ ...f, [line]: key }));
        }
      }
    }
  }, [lines, roundNo, round?.status]);

  // The player's bets riding on each line this round.
  const riding = game.mine.filter((b) => b.round_no === roundNo && b.line && (b.status === "active" || b.status === "lost"));
  const stakeOn = (line, live) => riding.filter((b) => b.line === line && (!live || b.status === "active")).reduce((s, b) => s + b.amount, 0);
  const myLines = new Set(game.mine.filter((b) => b.round_no === roundNo && b.status === "active" && b.line).map((b) => b.line));
  const collectible = clock.phase === "flying" ? game.mine.filter((b) => b.round_no === roundNo && b.status === "active" && b.line && !lines[b.line].down) : [];
  const collectAll = async () => {
    setCollecting(true);
    try {
      const results = await Promise.all(collectible.map((b) => game.cashOut(b._id).catch(() => null)));
      const won = results.reduce((s, r) => s + (r?.status ? r.data.payout : 0), 0);
      if (won > 0) notifySuccess(`Collected ${formatINR(won)}`);
    } finally {
      setCollecting(false);
    }
  };

  const config = game.config;
  const bettingFor = config?.betting_seconds ?? 10;
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <style>{`@keyframes mr-shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-4px)}40%{transform:translateX(4px)}60%{transform:translateX(-3px)}80%{transform:translateX(2px)}}.mr-shake{animation:mr-shake .45s ease-out}@keyframes mr-edge{0%{opacity:.9}100%{opacity:0}}.mr-edge{animation:mr-edge .9s ease-out forwards}`}</style>
      <div className="min-w-0 rounded-[22px] p-[2px] shadow-[0_24px_50px_-20px_rgba(0,0,0,.85)]" style={{ background: `linear-gradient(135deg, ${LINE_COLOR.a}, rgba(255,255,255,.2) 45%, ${LINE_COLOR.b})` }}>
        <div className="relative space-y-2 overflow-hidden rounded-[20px] bg-[#05090c] p-2 sm:p-3" style={{ backgroundImage: theme.background }}>
          <div className="pointer-events-none absolute inset-0 bg-black/60" />
          {/* Name, the last rounds and the balance on one strip. */}
          <div className="relative flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <h1 className="shrink-0 origin-left scale-90 select-none sm:scale-100">{theme.wordmark}</h1>
            <div className="order-last min-w-0 basis-full sm:order-none sm:basis-0 sm:flex-1">
              <History history={game.history} />
            </div>
            <div className="ml-auto flex items-center gap-2 sm:ml-0">
              <BalancePlate>
                <span className="font-display font-black tabular-nums text-amber-200">{formatINR(profile?.user?.wallet_balance)}</span>
              </BalancePlate>
              <InfoSoundButtons title={theme.name}>{config && <MarketRushRules config={config} />}</InfoSoundButtons>
            </div>
          </div>

          {/* The chart, with each line's multiplier on its own edge. */}
          <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#070d12]">
            <MarketRushChart round={round} serverNow={game.serverNow} growth={growth} bets={game.bets} myLines={myLines} />
            {LINES.map((line) => (
              <LineTicker key={line} line={line} now={lines[line]} phase={clock.phase} stake={stakeOn(line)} potential={stakeOn(line, true) * lines[line].multiplier} flash={flash[line]} />
            ))}
            {LINES.map((line) =>
              flash[line] ? <div key={flash[line]} className={cn("mr-edge pointer-events-none absolute inset-x-0 h-10", line === "a" ? "top-0 bg-gradient-to-b" : "bottom-0 bg-gradient-to-t")} style={{ "--tw-gradient-from": `${LINE_COLOR[line]}99`, "--tw-gradient-to": "transparent", "--tw-gradient-stops": "var(--tw-gradient-from), var(--tw-gradient-to)" }} /> : null,
            )}
            {clock.phase === "betting" && (
              <div className="pointer-events-none absolute left-1/2 top-1/2 w-56 -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-white/15 bg-black/70 px-4 py-2.5 text-center text-white backdrop-blur-sm">
                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/70">Next round in</p>
                <p className="font-display text-3xl font-black tabular-nums">{clock.countdown.toFixed(1)}s</p>
                <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/15">
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, (clock.countdown / bettingFor) * 100)}%`, background: `linear-gradient(90deg, ${LINE_COLOR.a}, ${LINE_COLOR.b})` }} />
                </div>
                <p className="mt-1 text-[10px] font-semibold text-white/70">Place your bets: Back, Lay, or both</p>
              </div>
            )}
          </div>

          <div className="relative grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <Sides bets={game.bets} roundNo={roundNo} />
            {collectible.length > 1 && (
              <button type="button" onClick={collectAll} disabled={collecting} className="h-9 rounded-xl bg-gradient-to-b from-amber-300 to-orange-500 px-4 text-sm font-black text-amber-950 shadow-lg transition hover:brightness-110 disabled:opacity-60">
                Collect all {formatINR(collectible.reduce((s, b) => s + b.amount * lines[b.line].multiplier, 0))}
              </button>
            )}
          </div>
          {config && !config.enabled && <p className="relative rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{theme.name} is closed right now.</p>}

          {/* One panel spans the width (stake beside the buttons); two sit side by side. */}
          <div className={cn("relative grid gap-2", panels === 2 && "lg:grid-cols-2")}>
            <BetPanel game={game} clock={clock} slot={1} wide={panels === 1} onAdd={panels === 1 ? () => setPanels(2) : undefined} />
            {panels === 2 && <BetPanel game={game} clock={clock} slot={2} onRemove={() => setPanels(1)} />}
          </div>

        </div>
      </div>
      <Feed game={game} />
    </div>
  );
}
