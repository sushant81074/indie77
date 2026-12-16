import { useEffect, useRef } from "react";

import { Cube } from "@/features/games/art/DieCube";
import { SHOW } from "@/features/games/art/die-faces";
import { floor2, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";
import { useChipBets } from "@/features/games/tables/round-kit";
import { useRoundView } from "@/features/games/tables/use-round-view";
import { RoundShell } from "@/features/games/tables/wheel-kit";
import { cn, formatINR } from "@/lib/utils";

const CHIPS = [10, 50, 100, 500, 1000];
const TUMBLE_MS = 2300;
const SPOTS = {
  down: { name: "7 DOWN", range: "2 - 6", tone: "from-sky-500 to-blue-800", ring: "ring-sky-300", dot: "bg-sky-500", text: "text-sky-300" },
  seven: { name: "7", range: "Lucky Seven", tone: "from-amber-300 to-amber-600", ring: "ring-amber-200", dot: "bg-amber-400", text: "text-amber-300" },
  up: { name: "7 UP", range: "8 - 12", tone: "from-rose-500 to-red-800", ring: "ring-rose-300", dot: "bg-rose-500", text: "text-rose-300" },
};

/** One die under the dome: tumbles from a high toss onto face `value`. */
function useDie(value, roundNo, since, index) {
  const wrap = useRef(null);
  const cube = useRef(null);
  const done = useRef(null);
  useEffect(() => {
    if (!value || done.current === roundNo) return;
    done.current = roundNo;
    const [bx, by] = SHOW[value];
    const left = TUMBLE_MS - (since ?? TUMBLE_MS);
    const final = `rotateX(${bx}deg) rotateY(${by}deg)`;
    if (left < 200) {
      cube.current?.getAnimations().forEach((a) => a.cancel());
      if (cube.current) cube.current.style.transform = final;
      return;
    }
    const dir = index ? 1 : -1;
    const turns = 3 + index;
    cube.current?.animate(
      [
        { transform: `rotateX(${120 * dir}deg) rotateY(${60 * dir}deg)` },
        { transform: `rotateX(${bx + 360 * turns}deg) rotateY(${by + 360 * turns * dir}deg)` },
      ],
      { duration: left, easing: "cubic-bezier(.15,.55,.25,1)", fill: "forwards" },
    );
    wrap.current?.animate(
      [
        { transform: `translate(${dir * 30}px, -70px) rotate(${dir * 40}deg)` },
        { transform: `translate(${-dir * 26}px, 6px) rotate(${-dir * 20}deg)`, offset: 0.3 },
        { transform: `translate(${dir * 18}px, -36px) rotate(${dir * 10}deg)`, offset: 0.48 },
        { transform: `translate(${-dir * 8}px, 6px) rotate(${-dir * 6}deg)`, offset: 0.66 },
        { transform: `translate(${dir * 4}px, -12px) rotate(0deg)`, offset: 0.8 },
        { transform: `translate(0, 0) rotate(${dir * 6}deg)` },
      ],
      { duration: left, easing: "ease-in-out", fill: "forwards" },
    );
  }, [value, roundNo, since, index]);
  return { wrap, cube };
}

// 7 Up 7 Down: two dice every round. 7 Down wins on 2-6, 7 Up on 8-12 and
// Seven on exactly 7.
export default function SevenUpDownPage() {
  const [result, showResult] = useFlash(2600);
  const v = useRoundView("sevenupdown", {
    onSettled: ({ paid, stake }) => stake > 0 && showResult({ win: paid > stake ? paid : 0, multiplier: paid / stake, label: paid > 0 ? `${formatINR(paid)} back` : "Not this time" }),
  });
  const { t, open, sinceSettle } = v;
  const bets = useChipBets(v, CHIPS);
  const res = v.round?.status === "settled" ? v.round.result : null;
  const tumbling = res && sinceSettle < TUMBLE_MS;
  const landed = res && sinceSettle >= TUMBLE_MS ? res : null;
  const d1 = useDie(res?.dice?.[0], v.round?.round_no, sinceSettle, 0);
  const d2 = useDie(res?.dice?.[1], v.round?.round_no, sinceSettle, 1);
  const called = useRef(null);
  useEffect(() => {
    const no = v.round?.round_no;
    if (tumbling && called.current !== `t${no}`) {
      called.current = `t${no}`;
      sfx.shuffle();
    }
    if (landed && called.current !== `l${no}` && sinceSettle < TUMBLE_MS + 2000) {
      called.current = `l${no}`;
      sfx.thud();
      voice.call(`${landed.total}. ${landed.winner === "seven" ? "Lucky seven!" : landed.winner === "up" ? "Seven up" : "Seven down"}`, { interrupt: false });
    }
  }, [tumbling, landed, sinceSettle, v.round?.round_no]);

  // The last 20 results: how often each side came up.
  const recent = t.history.slice(0, 20);
  const share = (k) => (recent.length ? Math.round((recent.filter((h) => h.winner === k).length / recent.length) * 100) : 0);
  const status = open ? "Place your bets" : tumbling ? "Rolling the dice…" : landed ? `${landed.total} · ${landed.winner === "seven" ? "Lucky seven" : SPOTS[landed.winner].name}` : "No more bets";

  const spot = (key, className) => {
    const s = SPOTS[key];
    const win = landed?.winner === key;
    return (
      <button
        key={key}
        type="button"
        disabled={!open || !t.config?.enabled}
        onClick={() => bets.place(key)}
        className={cn(
          "ga-btn-3d relative flex flex-col items-center justify-center rounded-[22px] border-2 border-amber-200/60 bg-gradient-to-b px-2 text-white transition disabled:cursor-default",
          s.tone,
          win && `ring-4 ${s.ring} shadow-[0_0_30px_rgba(255,255,255,.45)]`,
          landed && !win && "opacity-55",
          className,
        )}
      >
        <span className={cn("font-['Lilita_One'] leading-none [text-shadow:0_2px_0_rgba(0,0,0,.35)]", key === "seven" ? "text-4xl text-amber-950 [text-shadow:none]" : "text-2xl")}>{s.name}</span>
        <span className={cn("text-[11px] font-bold", key === "seven" ? "text-amber-900" : "text-white/80")}>{s.range}</span>
        <span className={cn("mt-0.5 rounded-full px-2 text-sm font-black", key === "seven" ? "bg-amber-950/80 text-amber-200" : "bg-black/35 text-amber-200")}>x{floor2(v.odds[key] ?? 0).toFixed(2)}</span>
        <span className={cn("text-[10px] font-bold", key === "seven" ? "text-amber-900" : "text-white/70")}>
          👤 {t.stakes[key]?.players ?? 0}
        </span>
        {v.myOn(key) > 0 && <span className="ga-pop-in absolute -right-1.5 -top-2 z-10 rounded-full border-2 border-white bg-amber-500 px-2 text-[11px] font-black leading-5 text-white shadow-lg">{formatINR(v.myOn(key)).replace(".00", "")}</span>}
      </button>
    );
  };

  return (
    <RoundShell
      v={v}
      bets={bets}
      chips={CHIPS}
      result={result}
      status={status}
      theme="bg-[radial-gradient(120%_80%_at_50%_0%,#7f1d3a_0%,#4a0d24_45%,#1a0510_100%)]"
      title={
        <span className="font-['Lilita_One'] text-[clamp(20px,4.6vw,32px)] leading-none [text-shadow:0_3px_0_#3b0712]">
          <span className="text-sky-300">7 UP</span> <span className="bg-gradient-to-b from-amber-100 to-amber-500 bg-clip-text text-transparent">·</span> <span className="text-rose-300">7 DOWN</span>
        </span>
      }
      history={recent.map((h, i) => (
        <span key={h.round_no} className={cn("flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full px-1 text-[11px] font-black text-white", SPOTS[h.winner]?.dot, h.winner === "seven" && "text-amber-950", i === 0 && "ring-2 ring-white")}>
          {h.winner === "seven" ? 7 : h.winner === "up" ? "U" : "D"}
        </span>
      ))}
      stage={
        <div className="px-3 pb-3 pt-2">
          {/* Trend: share of each result over the last 20 rounds */}
          <div className="mb-2 flex h-2 overflow-hidden rounded-full bg-black/40">
            <span className="bg-sky-500" style={{ width: `${share("down")}%` }} />
            <span className="bg-amber-400" style={{ width: `${share("seven")}%` }} />
            <span className="bg-rose-500" style={{ width: `${share("up")}%` }} />
          </div>
          <div className="mb-2 flex justify-between text-[10px] font-bold text-white/60">
            <span className="text-sky-300">Down {share("down")}%</span>
            <span className="text-amber-300">Seven {share("seven")}%</span>
            <span className="text-rose-300">Up {share("up")}%</span>
          </div>
          {/* The felt with the dice dome */}
          <div className="relative mx-auto h-[clamp(170px,30dvh,250px)] max-w-[620px] overflow-hidden rounded-[50%/40%] border-[6px] border-[#b8862b] bg-[radial-gradient(80%_70%_at_50%_45%,#1f8a52_0%,#0f5c34_60%,#073a20_100%)] shadow-[inset_0_0_40px_rgba(0,0,0,.6),0_14px_30px_rgba(0,0,0,.6)]">
            <div className="absolute inset-3 rounded-[50%/40%] border-2 border-amber-200/30" />
            <span className="absolute left-[9%] top-1/2 -translate-y-1/2 font-['Lilita_One'] text-[clamp(14px,3vw,22px)] text-sky-200/40">7 DOWN</span>
            <span className="absolute right-[9%] top-1/2 -translate-y-1/2 font-['Lilita_One'] text-[clamp(14px,3vw,22px)] text-rose-200/40">7 UP</span>
            {/* Dome */}
            <div className="absolute left-1/2 top-1/2 size-[min(62%,190px)] -translate-x-1/2 -translate-y-1/2">
              <div className={cn("h-full w-full rounded-full border-2 border-white/30 bg-[radial-gradient(circle_at_35%_30%,rgba(255,255,255,.28),rgba(255,255,255,.04)_55%,rgba(0,0,0,.15))] shadow-[inset_0_-10px_20px_rgba(0,0,0,.35)]", tumbling && "sud-shake")} />
            </div>
            <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 gap-4">
              {[d1, d2].map((d, i) => (
                <div key={i} ref={d.wrap}>
                  <div className="drop-shadow-[0_10px_8px_rgba(0,0,0,.55)]">
                    <Cube size={52} cubeRef={d.cube} />
                  </div>
                </div>
              ))}
            </div>
            {landed && (
              <span className={cn("ga-pop-in absolute bottom-[10%] left-1/2 -translate-x-1/2 rounded-full bg-black/70 px-4 py-0.5 font-['Lilita_One'] text-2xl", SPOTS[landed.winner].text)}>
                {landed.total} · {landed.winner === "seven" ? "LUCKY SEVEN" : SPOTS[landed.winner].name}
              </span>
            )}
          </div>
          <style>{`@keyframes sud-shake-kf{0%,100%{transform:none}25%{transform:translate(-5px,-6px) rotate(-6deg)}75%{transform:translate(5px,4px) rotate(6deg)}} .sud-shake{animation:sud-shake-kf .22s linear infinite}`}</style>
        </div>
      }
      rules={
        <p>
          Two dice are rolled every round. Before the countdown ends, bet on 7 DOWN (a total of 2 to 6) at x{floor2(v.odds.down ?? 0).toFixed(2)}, 7 UP (8 to 12) at x
          {floor2(v.odds.up ?? 0).toFixed(2)}, or exactly 7 at x{floor2(v.odds.seven ?? 0).toFixed(2)}. A 7 loses both Up and Down. You can bet on more than one, as
          often as you like while the timer runs; the bar shows how often each came up in the last 20 rounds.
        </p>
      }
    >
      <div className="grid grid-cols-[1fr_.82fr_1fr] gap-2">
        {spot("down", "min-h-[104px]")}
        {spot("seven", "min-h-[104px] rounded-full")}
        {spot("up", "min-h-[104px]")}
      </div>
    </RoundShell>
  );
}
