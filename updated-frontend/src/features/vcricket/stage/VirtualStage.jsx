import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { BallChip } from "../parts";
import { teamColors, shortName } from "../teams";
import { BallTracker, CallWipe, Scorebug } from "./BroadcastHud";
import { batCrack, roar, soundOff, soundOn, stumps } from "./sound";

// ---------------------------------------------------------------------------
// The live picture of a virtual match: the 3D stage, a TV-style score bar,
// the big call after each ball (FOUR, SIX, WICKET…), and sound.
//
// Timing comes only from the sportsbook's clock for the match (`fixture.clock`)
// and the score itself (`fixture.live`): the run-up starts at `ballStartAt`,
// the ball lands at `ballRevealAt`, and the outcome is whatever the score says
// once it lands. The server's clock is lined up with this device's from the
// `now` stamped on every update.
// ---------------------------------------------------------------------------

const SOUND_KEY = "vcricket.sound";
const readSound = () => {
  try {
    return localStorage.getItem(SOUND_KEY) === "on";
  } catch {
    return false;
  }
};
const writeSound = (on) => {
  try {
    localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {
    /* private mode: the choice just isn't remembered */
  }
};

/** What the scene needs to know about a delivery that has landed. */
export function outcomeOf(lastBall) {
  if (!lastBall) return null;
  const { chip, dismissal } = lastBall;
  const kind = chip.kind === "wicket" ? "wicket" : chip.label.includes("wd") ? "wide" : chip.kind === "four" || chip.kind === "six" ? "run" : chip.kind;
  return { kind, runs: chip.runs, label: chip.label, dismissal: dismissal ?? null };
}

const DISMISSAL = { BOWLED: "Bowled", CAUGHT: "Caught", LBW: "LBW", RUN_OUT: "Run out", STUMPED: "Stumped", HIT_WICKET: "Hit wicket" };

/** The big call shown as the ball lands, or null for an ordinary ball. */
export function callFor(outcome) {
  if (!outcome) return null;
  if (outcome.kind === "wicket") return { text: "WICKET", sub: DISMISSAL[outcome.dismissal] ?? "Out", tone: "wicket" };
  if (outcome.kind === "wide") return { text: "WIDE", sub: null, tone: "extra" };
  if (outcome.label.startsWith("nb")) return { text: "NO BALL", sub: "Free hit next", tone: "extra" };
  if (outcome.label === "6") return { text: "SIX", sub: null, tone: "six" };
  if (outcome.label === "4") return { text: "FOUR", sub: null, tone: "four" };
  return null;
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
};

function countdown(ms) {
  if (ms <= 0) return "Starting";
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function VirtualStage({ fixture, className }) {
  const canvasRef = useRef(null);
  const boxRef = useRef(null);
  const stageRef = useRef(null);
  const offsets = useRef([]);
  const seen = useRef({ deliveries: null, startAt: null, innings: null });
  const sounded = useRef(new Set());
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [sound, setSound] = useState(readSound);
  const [call, setCall] = useState(null);
  const [tick, setTick] = useState(0);
  const live = fixture.live;
  const clock = fixture.clock;
  const colors = useMemo(() => teamColors(fixture.home, fixture.away), [fixture.home, fixture.away]);

  // Server clock → this device's clock.
  useEffect(() => {
    if (typeof fixture.now !== "number") return;
    offsets.current = [...offsets.current.slice(-6), Date.now() - fixture.now];
  }, [fixture]);
  const toLocal = (serverMs) => serverMs + median(offsets.current);

  // Build the 3D stage once (three.js is loaded only when a virtual match is opened).
  useEffect(() => {
    let alive = true;
    let raf = 0;
    let visible = true;
    let stage = null;
    let io = null;
    let ro = null;
    import("./scene")
      .then(({ Stage }) => {
        if (!alive || !canvasRef.current) return;
        try {
          const lowPower = (navigator.hardwareConcurrency ?? 8) <= 4 || window.matchMedia?.("(max-width: 640px)").matches;
          stage = new Stage(canvasRef.current, { home: fixture.home, away: fixture.away, homeColor: colors.home, awayColor: colors.away, lowPower });
        } catch (e) {
          console.warn("[vcricket] 3D view unavailable:", e);
          setFailed(true);
          return;
        }
        stageRef.current = stage;
        const fit = () => {
          const el = boxRef.current;
          if (el) stage.resize(el.clientWidth, el.clientHeight);
        };
        fit();
        ro = new ResizeObserver(fit);
        ro.observe(boxRef.current);
        io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.01 });
        io.observe(boxRef.current);
        const loop = () => {
          raf = requestAnimationFrame(loop);
          if (!visible || document.hidden) return;
          stage.render(Date.now());
        };
        loop();
        setReady(true);
      })
      .catch((e) => {
        console.warn("[vcricket] 3D view failed to load:", e);
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      io?.disconnect();
      ro?.disconnect();
      stage?.dispose();
      stageRef.current = null;
    };
    // The stage is built once per match.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fixture.id]);

  // Follow the match: a new run-up, an outcome, the side batting.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !live) return;
    if (live.batting) stage.setSides(live.batting);
    const inningsNo = live.innings.length;
    const s = seen.current;
    const first = s.deliveries === null;
    if (s.innings !== inningsNo) {
      s.innings = inningsNo;
      s.deliveries = first ? live.deliveries : 0;
    }
    const seedFor = (n) => (hash(`${fixture.id}:${inningsNo}:${n}`) % 2147483647) + 1;

    // A run-up has started.
    if (clock?.ballStartAt && clock.ballStartAt !== s.startAt) {
      s.startAt = clock.ballStartAt;
      stage.play({ startAt: toLocal(clock.ballStartAt), revealAt: toLocal(clock.ballRevealAt ?? clock.ballStartAt + clock.revealMs), seed: seedFor(live.deliveries + 1), delivery: live.deliveries + 1, outcome: null });
    }
    // A ball has landed.
    if (live.deliveries > (s.deliveries ?? 0) && live.lastBall) {
      const outcome = outcomeOf(live.lastBall);
      const tl = stage.timeline;
      if (!first) {
        // Arriving late (a slow network), the shot still plays from its start.
        if (tl && tl.delivery === live.deliveries) stage.play({ ...tl, outcome, landAt: Math.max(tl.revealAt, Date.now() - 150) });
        else {
          // The run-up was missed (a reconnect): bowl it quickly so the result is still seen.
          const revealAt = Date.now() + 1200;
          stage.play({ startAt: revealAt - (clock?.revealMs ?? 4000), revealAt, seed: seedFor(live.deliveries), delivery: live.deliveries, outcome });
        }
      }
      s.deliveries = live.deliveries;
    }
    if (first) s.deliveries = live.deliveries;
  }, [ready, live, clock, fixture.id]);

  // The call and the sound, on the moment the ball lands.
  useEffect(() => {
    if (!ready) return undefined;
    const timer = setInterval(() => {
      const tl = stageRef.current?.timeline;
      setTick((n) => n + 1);
      const landAt = Math.max(tl?.revealAt ?? 0, tl?.landAt ?? 0);
      if (!tl?.outcome || Date.now() < landAt) return;
      const key = `${tl.seed}:${tl.delivery}`;
      if (sounded.current.has(key)) return;
      sounded.current.add(key);
      if (Date.now() - landAt > 2500) return; // landed long ago: no fanfare
      const c = callFor(tl.outcome);
      if (c) {
        setCall({ ...c, key });
        setTimeout(() => setCall((cur) => (cur?.key === key ? null : cur)), 2600);
      }
      const o = tl.outcome;
      if (o.kind === "wicket") {
        if (o.dismissal === "BOWLED") stumps();
        else batCrack(0.6);
        roar(0.9);
      } else if (o.kind === "run" || o.kind === "extra") {
        batCrack(o.label === "6" ? 1.2 : o.label === "4" ? 1 : 0.6);
        if (o.label === "6") roar(1);
        else if (o.label === "4") roar(0.7);
      } else if (o.kind === "dot") batCrack(0.3);
    }, 100);
    return () => clearInterval(timer);
  }, [ready]);

  const toggleSound = () => {
    const next = !sound;
    if (next && !soundOn()) return;
    if (!next) soundOff();
    setSound(next);
    writeSound(next);
  };
  useEffect(() => () => soundOff(), []);

  const inn = live?.innings?.[live.innings.length - 1];
  const teamName = (side) => (side === "home" ? fixture.home : fixture.away);
  const startsIn = new Date(fixture.startTime).getTime() - (Date.now() - median(offsets.current));
  void tick;

  let overlay = null;
  if (fixture.status === "SCHEDULED" || live?.phase === "PRE_MATCH") overlay = { title: "Match starts in", big: countdown(startsIn), sub: live?.toss ?? `${fixture.home} v ${fixture.away}` };
  else if (live?.phase === "INNINGS_BREAK") {
    const first = live.innings[0];
    overlay = { title: "Innings break", big: first ? `${shortName(teamName(first.side))} ${first.runs}/${first.wickets}` : "", sub: first ? `Target ${first.runs + 1}` : null };
  } else if (live?.phase === "FINISHED" || fixture.status === "ENDED") overlay = { title: "Match over", big: null, sub: live?.result ?? "Result to follow" };

  const need = inn?.target != null && !inn.closed ? Math.max(inn.target - inn.runs, 0) : null;
  const ballsLeft = inn?.target != null ? remainingBalls(inn, clock?.format) : null;

  return (
    <div ref={boxRef} className={cn("relative aspect-[16/10] w-full overflow-hidden bg-[#05070d] sm:aspect-[16/8]", className)}>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {failed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-b from-[#0b1220] to-[#05070d] text-white">
          <p className="text-xs uppercase tracking-[0.3em] text-white/50">Last ball</p>
          {live?.lastBall ? <BallChip chip={live.lastBall.chip} size="lg" /> : <span className="text-white/60">—</span>}
        </div>
      )}

      <button
        type="button"
        onClick={toggleSound}
        aria-label={sound ? "Turn sound off" : "Turn sound on"}
        className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full border border-white/25 bg-black/50 text-white backdrop-blur hover:bg-black/70"
      >
        {sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
      </button>

      {/* The ball tracker (pitch map, speed, wagon wheel) and the call. */}
      {!overlay && <BallTracker info={stageRef.current?.info} calling={Boolean(call)} />}
      <CallWipe call={call} />

      {overlay && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/45 text-center text-white backdrop-blur-[1px]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-white/70">{overlay.title}</p>
          {overlay.big && <p className="mt-1 text-4xl font-black tabular-nums sm:text-5xl">{overlay.big}</p>}
          {overlay.sub && <p className="mt-2 max-w-[90%] text-sm text-white/80">{overlay.sub}</p>}
        </div>
      )}

      {/* The broadcast scorebug */}
      {inn && (
        <Scorebug
          inn={inn}
          live={live}
          team={shortName(teamName(inn.side))}
          color={colors[inn.side]}
          opponent={shortName(teamName(inn.side === "home" ? "away" : "home"))}
          opponentColor={colors[inn.side === "home" ? "away" : "home"]}
          need={need}
          ballsLeft={ballsLeft}
        />
      )}
    </div>
  );
}

const OVERS = { T10: 10, T20: 20, ODI: 50 };
function remainingBalls(inn, format) {
  const total = (OVERS[format] ?? 20) * 6;
  const [o, b] = inn.overs.split(".").map(Number);
  return Math.max(total - (o * 6 + (b || 0)), 0);
}

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
