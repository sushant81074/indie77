import { useEffect, useRef, useState } from "react";

import { sleep } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { shortINR } from "@/features/games/slots/themes";
import { cn, formatINR } from "@/lib/utils";

/**
 * Hold & Win, played out over the reels: the triggering coins stay, every
 * respin shows which empty cells land a coin, and the total is paid at the
 * end. Everything shown comes from the spin the server already settled.
 */
export function HoldAndWin({ info, theme, art, data, amount, turbo, onDone, onStatus }) {
  const feature = data.feature;
  const N = info.reels.length;
  const ROWS = info.rows;
  const mode = info.coin.modes.find((m) => m.key === feature.mode);
  // A mix of boosters (keys joined by "+") shows the first one's colour and every one's note.
  const lit = theme.boosters ? theme.boosters.filter((b) => feature.mode.split("+").includes(b.key)) : [];
  const look = theme.modes?.[feature.mode] ?? (lit.length ? { color: lit[0].color, note: lit.map((b) => b.note).join(" · ") } : { color: theme.accent, note: `${feature.respins} respins` });
  const Coin = art[info.coin.id];
  const Collector = art.collector;
  const [coins, setCoins] = useState(() => Object.fromEntries(feature.start.map((c) => [c.cell, { value: c.value, tag: c.tag, fresh: false }])));
  const [paying, setPaying] = useState(false); // the collectors are paying out
  const [left, setLeft] = useState(feature.respins);
  const [stage, setStage] = useState("intro"); // intro | play | total
  const [seeking, setSeeking] = useState(false);
  const [flash, setFlash] = useState(0);
  // The machine's win bar shows the respins left and what is collected so far.
  const collected = Object.values(coins).reduce((sum, coin) => sum + (coin.collector && !paying ? 0 : coin.value), 0);
  const report = useRef(onStatus);
  report.current = onStatus;
  useEffect(() => {
    report.current?.(stage === "intro" ? null : { left, of: feature.respins, collected, color: look.color, flash });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, left, collected, flash]);
  useEffect(() => () => report.current?.(null), []);
  const speed = useRef(turbo);
  speed.current = turbo;
  const finish = useRef(onDone);
  finish.current = onDone;

  useEffect(() => {
    let alive = true;
    const wait = (ms) => sleep(speed.current ? ms * 0.4 : ms);
    const add = (coin, kind) => setCoins((all) => ({ ...all, [coin.cell]: { value: coin.value, tag: coin.tag, collector: coin.collector, fresh: true, kind } }));
    (async () => {
      sfx.swell();
      await wait(1900);
      if (!alive) return;
      setStage("play");
      for (const coin of feature.extra) {
        await wait(420);
        if (!alive) return;
        add(coin, "extra");
        sfx.gem();
      }
      if (feature.extra.length) await wait(500);
      let respins = feature.respins;
      for (const round of feature.rounds) {
        setSeeking(true);
        sfx.whoosh();
        await wait(820);
        if (!alive) return;
        setSeeking(false);
        if (round.length) {
          for (const coin of round) {
            add(coin);
            if (coin.collector) sfx.pump();
            else sfx.coin();
            await wait(240);
            if (!alive) return;
          }
          respins = feature.respins;
          setFlash((f) => f + 1);
        } else {
          respins -= 1;
          sfx.tick();
        }
        setLeft(respins);
        await wait(520);
        if (!alive) return;
      }
      // Each collector pulls in the total of all the coins.
      if (feature.collectors > 0) {
        await wait(350);
        if (!alive) return;
        setPaying(true);
        sfx.gem();
        await wait(1500);
        if (!alive) return;
      }
      setStage("total");
      if (feature.full || feature.multiplier > 1) sfx.bigWin();
      else sfx.win();
      await wait(2600);
      if (alive) finish.current();
    })();
    return () => {
      alive = false;
    };
    // Plays once for the spin it was opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="relative" style={{ width: `calc(var(--cell) * ${N})`, height: `calc(var(--cell) * ${ROWS})` }}>
      <div className="grid h-full grid-flow-col" style={{ gridTemplateRows: `repeat(${ROWS}, var(--cell))`, gridAutoColumns: "var(--cell)" }}>
        {Array.from({ length: N * ROWS }, (_, cell) => {
          const coin = coins[cell];
          return (
            <div key={cell} className="relative p-[5%]">
              <div className={cn("absolute inset-[5%] rounded-xl border border-white/10 bg-black/45 shadow-[inset_0_4px_12px_rgba(0,0,0,.7)]", !coin && seeking && "slot-seek")} />
              {coin && (
                <div className={cn("relative size-full p-[4%]", coin.fresh ? "slot-coin-in" : "slot-coin-shine", coin.collector && paying && "slot-win")}>
                  {coin.collector ? <Collector label={paying ? `+${shortINR(coin.value * amount)}` : undefined} /> : <Coin label={shortINR(coin.value * amount)} tag={coin.tag} />}
                  {coin.kind === "extra" && <span className="absolute -right-0.5 -top-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-black text-black" style={{ background: look.color }}>+</span>}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {stage === "intro" && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-black/70 backdrop-blur-[2px]">
          <p className="slot-banner ga-gold-text px-2 text-center font-['Cinzel'] text-[clamp(24px,7vw,46px)] font-black uppercase leading-none">Hold &amp; Win</p>
          <div className="slot-banner rounded-full border-2 bg-black/70 px-4 py-1.5 text-center [animation-delay:.35s]" style={{ borderColor: look.color, boxShadow: `0 0 24px ${look.color}` }}>
            {info.coin.boosters && (
              <p className="text-xs font-black uppercase tracking-wider sm:text-sm" style={{ color: look.color }}>
                {mode.name}
              </p>
            )}
            <p className="text-[11px] font-semibold text-white/85">{info.coin.boosters ? look.note : info.coin.collector ? theme.collector?.note ?? "Collectors pay every coin again" : `${feature.respins} respins · jackpots in play`}</p>
          </div>
        </div>
      )}

      {stage === "total" && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/60">
          <div className="ga-plate ga-pop-in rounded-2xl px-6 py-3 text-center">
            {feature.full && <p className="ga-gold-text font-['Cinzel'] text-lg font-black uppercase sm:text-xl">Grand prize!</p>}
            <p className="text-[11px] font-black uppercase tracking-[0.25em] text-amber-200/80">
              {feature.coins - feature.collectors} coins{feature.collectors > 0 ? ` · ${feature.collectors} ${(theme.collector?.name ?? "collector").toLowerCase()}${feature.collectors > 1 ? "s" : ""}` : ""}{feature.grand > 0 ? ` + ${formatINR(feature.grand * amount)}` : ""}
              {feature.multiplier > 1 ? ` · x${feature.multiplier}` : ""}
            </p>
            <p className="font-display text-3xl font-black tabular-nums text-white sm:text-4xl">{formatINR(Math.floor(feature.total * amount * 100 + 1e-6) / 100)}</p>
          </div>
        </div>
      )}
    </div>
  );
}
