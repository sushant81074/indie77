import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";

import { carromApi } from "@/api/games";
import { applyWallet, useProfile } from "@/features/account/profile-query";
import { sfx } from "@/features/games/art/sfx";
import { START_MS, money } from "@/features/games/board/board-utils";
import {
  useBanner,
  useBoardLobby,
  useLiveMatch,
  useNudges,
  useResult,
} from "@/features/games/board/board-hooks";
import {
  Avatar,
  Banner,
  CalledOff,
  LeaveDialog,
  Lobby,
  MatchHeader,
  ResultOverlay,
  StartCountdown,
  WaitingRoom,
} from "@/features/games/board/shared";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";

import "@/features/games/board/board.css";
import { FitScreen } from "@/features/games/shared/FitScreen";

// Carrom for two: the server simulates every shot and this page replays it.
// The board is drawn turned so that your baseline is always at the bottom.
const SIZE = 74;
const COLOUR = {
  white: ["#fffaf0", "#d6c7a6"],
  black: ["#3b2f2f", "#120c0c"],
  queen: ["#f43f5e", "#9f1239"],
  striker: ["#fde68a", "#b45309"],
};
const EVENT_TEXT = {
  foul: "Foul: the striker fell",
  covered: "Queen covered!",
  queen_pending: "Queen in: cover her next shot",
  queen_back: "Queen not covered: back to the centre",
  last_back: "Not before the queen: the last coin comes back",
  penalty_paid: "Penalty coin back to the centre",
};

/** Board coordinates as seen from `seat` (seat 1 sees the board turned round). */
const view = (seat, x, y) => (seat === 1 ? [SIZE - x, SIZE - y] : [x, y]);

function drawBoard(ctx, px, pieces, b, striker, aim) {
  const k = px / SIZE;
  ctx.clearRect(0, 0, px, px);
  // Wood and playing surface.
  ctx.fillStyle = "#f2d49b";
  ctx.fillRect(0, 0, px, px);
  const grad = ctx.createRadialGradient(
    px / 2,
    px / 2,
    px * 0.1,
    px / 2,
    px / 2,
    px * 0.7,
  );
  grad.addColorStop(0, "rgba(255,255,255,0.25)");
  grad.addColorStop(1, "rgba(120,72,20,0.18)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, px, px);
  // Pockets.
  ctx.fillStyle = "#1c1208";
  for (const [x, y] of [
    [b.pocket_r, b.pocket_r],
    [SIZE - b.pocket_r, b.pocket_r],
    [b.pocket_r, SIZE - b.pocket_r],
    [SIZE - b.pocket_r, SIZE - b.pocket_r],
  ]) {
    ctx.beginPath();
    ctx.arc(x * k, y * k, b.pocket_r * k * 1.05, 0, Math.PI * 2);
    ctx.fill();
  }
  // Baselines (all four sides) and the centre circles.
  ctx.strokeStyle = "rgba(120,53,15,0.75)";
  ctx.lineWidth = Math.max(1, k * 0.25);
  const bl = (x1, y1, x2, y2) => {
    ctx.beginPath();
    ctx.moveTo(x1 * k, y1 * k);
    ctx.lineTo(x2 * k, y2 * k);
    ctx.stroke();
  };
  const by = b.base_y;
  const off = SIZE - by;
  for (const d of [by - 1, by + 1]) bl(b.base_min, d, b.base_max, d);
  for (const d of [off - 1, off + 1]) bl(b.base_min, d, b.base_max, d);
  for (const d of [by - 1, by + 1]) bl(d, b.base_min, d, b.base_max);
  for (const d of [off - 1, off + 1]) bl(d, b.base_min, d, b.base_max);
  ctx.strokeStyle = "rgba(185,28,28,0.7)";
  for (const r of [3.2, 8.5]) {
    ctx.beginPath();
    ctx.arc((SIZE / 2) * k, (SIZE / 2) * k, r * k, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Aim line.
  if (aim) {
    ctx.save();
    ctx.setLineDash([k * 1.2, k * 1.2]);
    ctx.strokeStyle = "rgba(15,23,42,0.75)";
    ctx.lineWidth = Math.max(1.5, k * 0.35);
    bl(aim.x, aim.y, aim.x + aim.dx * aim.len, aim.y + aim.dy * aim.len);
    ctx.restore();
  }
  const disc = (x, y, r, kind, ring) => {
    const [a, c] = COLOUR[kind];
    const g = ctx.createRadialGradient(
      (x - r * 0.35) * k,
      (y - r * 0.35) * k,
      r * k * 0.1,
      x * k,
      y * k,
      r * k,
    );
    g.addColorStop(0, a);
    g.addColorStop(1, c);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x * k, y * k, r * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ring ?? "rgba(0,0,0,0.35)";
    ctx.lineWidth = ring ? Math.max(2, k * 0.4) : 1;
    ctx.stroke();
  };
  for (const p of pieces)
    disc(p.x, p.y, p.kind === "striker" ? b.striker_r : b.coin_r, p.kind);
  if (striker)
    disc(
      striker.x,
      striker.y,
      b.striker_r,
      "striker",
      striker.blocked ? "#ef4444" : "#0f172a",
    );
}

function Match({ initial, onExit, onAgain }) {
  const { match, accept, serverNow } = useLiveMatch(initial, carromApi);
  const [sending, setSending] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [banner, say] = useBanner();
  const [pos, setPos] = useState(0.5);
  const [angle, setAngle] = useState(90);
  const [power, setPower] = useState(0.6);
  const [replaying, setReplaying] = useState(false);
  const canvas = useRef(null);
  const wrap = useRef(null);
  const [px, setPx] = useState(360);
  const replay = useRef({ shot: match.last_shot?.no ?? 0, start: 0 });
  const showResult = useResult(match, replaying);
  const me = match.players[match.my_seat];
  const seat = match.my_seat >= 0 ? match.my_seat : 0;
  const b = match.board;
  const playing = match.status === "playing";
  const ended = match.status === "finished" || match.status === "cancelled";
  const myTurn =
    playing &&
    !replaying &&
    match.turn === match.my_seat &&
    me?.state === "active";
  const startIn = match.started_at
    ? new Date(match.started_at).getTime() + START_MS - serverNow
    : 0;
  useNudges(match, myTurn, replaying, startIn);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() =>
      setPx(Math.max(200, Math.floor(el.clientWidth))),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // The striker on your line, and whether it sits on a coin.
  const striker = (() => {
    if (!b) return null;
    const x = b.base_min + pos * (b.base_max - b.base_min);
    const y = b.base_y;
    const [bx, by] = view(seat, x, y);
    const blocked = (match.pieces ?? []).some(
      (p) => Math.hypot(p.x - bx, p.y - by) < b.coin_r + b.striker_r,
    );
    return { x, y, blocked };
  })();

  // Replay a new shot from its frames, then show the board as it is.
  useEffect(() => {
    const shot = match.last_shot;
    if (!shot || shot.no === replay.current.shot) return;
    replay.current = { shot: shot.no, start: performance.now() };
    setReplaying(true);
    sfx.chip();
    const t = setTimeout(
      () => {
        setReplaying(false);
        const fell = shot.fallen ?? [];
        if (fell.length) sfx.win();
        const who =
          shot.seat === match.my_seat ? "You" : match.players[shot.seat]?.name;
        const msg = (shot.events ?? [])
          .map((e) => EVENT_TEXT[e.type])
          .filter(Boolean)[0];
        if (msg)
          say(
            msg,
            shot.events.some(
              (e) =>
                e.type === "foul" ||
                e.type === "queen_back" ||
                e.type === "last_back",
            )
              ? "bad"
              : "good",
          );
        else if (fell.length)
          say(
            `${who} pocketed ${fell.length === 1 ? "a coin" : `${fell.length} coins`}`,
            "good",
          );
      },
      shot.duration * 1000 + 150,
    );
    return () => clearTimeout(t);
    // Once per shot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.last_shot?.no]);

  // Drawing: the replay frame by frame, or the board with your striker and aim.
  useEffect(() => {
    const c = canvas.current;
    if (!c || !b) return undefined;
    const dpr = window.devicePixelRatio || 1;
    c.width = px * dpr;
    c.height = px * dpr;
    const ctx = c.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    let raf = 0;
    const turned = (list) =>
      list.map((p) => {
        const [x, y] = view(seat, p.x, p.y);
        return { ...p, x, y };
      });
    const frame = () => {
      const shot = match.last_shot;
      if (replaying && shot?.frames?.length) {
        const t = (performance.now() - replay.current.start) / 1000;
        const frames = shot.frames;
        let i = frames.findIndex((f) => f[0] >= t);
        if (i < 0) i = frames.length - 1;
        const f = frames[Math.max(0, i)];
        const kinds = new Map((match.pieces ?? []).map((p) => [p.id, p.kind]));
        for (const x of shot.fallen ?? []) kinds.set(x.id, x.kind);
        const list = f[1].map(([id, x, y]) => ({
          id,
          x,
          y,
          kind:
            id === "S"
              ? "striker"
              : (kinds.get(id) ?? (id === "Q" ? "queen" : "white")),
        }));
        drawBoard(ctx, px, turned(list), b, null, null);
        raf = requestAnimationFrame(frame);
        return;
      }
      const rad = (angle * Math.PI) / 180;
      const aim =
        myTurn && striker
          ? {
              x: striker.x,
              y: striker.y,
              dx: Math.cos(rad),
              dy: -Math.sin(rad),
              len: 6 + power * 26,
            }
          : null;
      drawBoard(
        ctx,
        px,
        turned(match.pieces ?? []),
        b,
        myTurn ? striker : null,
        aim,
      );
    };
    frame();
    return () => cancelAnimationFrame(raf);
    // Redrawn when the striker moves or is blocked (its position and flag), not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    px,
    match.pieces,
    match.last_shot,
    replaying,
    myTurn,
    striker?.x,
    striker?.blocked,
    angle,
    power,
    seat,
    b,
  ]);

  // Aim by dragging (or tapping) on the board: the angle from the striker to the pointer.
  const aimAt = useCallback(
    (e) => {
      if (!myTurn || !striker) return;
      const rect = canvas.current.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * SIZE;
      const y = ((e.clientY - rect.top) / rect.height) * SIZE;
      let a = (Math.atan2(striker.y - y, x - striker.x) * 180) / Math.PI;
      if (a < 0) a = x < striker.x ? 180 : 0;
      setAngle(Math.round(Math.max(0, Math.min(180, a)) * 10) / 10);
    },
    [myTurn, striker],
  );

  const strike = async () => {
    if (!myTurn || striker?.blocked) return;
    setSending(true);
    try {
      const res = await carromApi.move(match.id, { pos, angle, power });
      accept(res?.data);
    } catch {
      // The API client says why.
    } finally {
      setSending(false);
    }
  };
  const leave = async () => {
    setLeaving(false);
    try {
      const res = await carromApi.leave(match.id);
      applyWallet(res);
      accept(res?.data);
      if (match.status === "waiting" || res?.data?.status === "playing")
        onExit();
    } catch {
      // Shown by the API client.
    }
  };

  if (match.status === "waiting")
    return (
      <WaitingRoom
        match={match}
        serverNow={serverNow}
        onLeave={leave}
        subtitle={`entry ${money(match.entry)} · prize ${match.prizes.map((p) => money(p)).join(" / ")}`}
        note={(t) => `Closes in ${t} if nobody joins; your entry comes back.`}
      />
    );
  if (match.status === "cancelled")
    return <CalledOff match={match} onExit={onExit} onAgain={onAgain} />;

  const turnLeft = match.turn_ends_at
    ? Math.max(0, new Date(match.turn_ends_at).getTime() - serverNow)
    : 0;
  const other = match.players[1 - seat];
  const current = match.players[match.turn];
  let status;
  if (ended) status = "Game over";
  else if (replaying) status = "…";
  else if (myTurn)
    status = striker?.blocked
      ? "The striker can't sit on a coin: slide it along"
      : `Your shot · ${Math.ceil(turnLeft / 1000)}s`;
  else status = `${current?.name ?? ""} is lining up a shot…`;
  const queenText =
    match.queen?.state === "covered"
      ? `Queen: ${match.queen.by === match.my_seat ? "yours" : other?.name}`
      : match.queen?.state === "pending"
        ? `Queen: ${match.queen.by === match.my_seat ? "cover her!" : `${other?.name} must cover`}`
        : "Queen on the board";

  const PlayerRow = ({ p, s }) => (
    <div className="flex min-w-0 items-center gap-2">
      <Avatar
        player={p}
        turn={!ended && match.turn === s && !replaying}
        left={turnLeft}
        total={match.turn_seconds * 1000}
        size={36}
      />
      <div className="min-w-0 leading-tight text-white">
        <p className="truncate text-sm font-bold">
          {s === match.my_seat ? "You" : p.name}
        </p>
        <p className="flex items-center gap-1 text-[11px] font-semibold text-white/80">
          <span
            className="size-3 rounded-full border border-black/40"
            style={{ background: COLOUR[p.colour]?.[0] }}
          />
          {p.down ?? 0}/9{" "}
          {p.due ? <span className="text-rose-300">· owes {p.due}</span> : null}
        </p>
      </div>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-[620px]">
      <div className="cr-felt relative overflow-hidden rounded-[28px] border-2 border-amber-300/40 shadow-2xl">
        <MatchHeader
          match={match}
          ended={ended}
          matchLeft={
            match.ends_at ? new Date(match.ends_at).getTime() - serverNow : 0
          }
          canLeave={!ended && me?.state === "active"}
          onLeave={() => setLeaving(true)}
          title={`Carrom · ${match.prizes.map((p) => money(p)).join(" / ")}`}
        />
        <div className="flex items-center justify-between gap-2 px-3 pt-2">
          {other && <PlayerRow p={other} s={1 - seat} />}
          <span className="rounded-full bg-black/35 px-2 py-0.5 text-[11px] font-bold text-rose-200">
            {queenText}
          </span>
        </div>
        <div className="relative mx-auto mt-2 w-full max-w-[400px] px-2 sm:max-w-[520px]">
          <div className="rounded-xl border-[10px] border-[#5b3412] shadow-xl">
            <div ref={wrap} className="aspect-square w-full">
              <canvas
                ref={canvas}
                style={{ width: "100%", height: "100%", touchAction: "none" }}
                className={cn("block", myTurn && "cursor-crosshair")}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  aimAt(e);
                }}
                onPointerMove={(e) => e.buttons && aimAt(e)}
              />
            </div>
          </div>
          <Banner banner={banner} />
          <StartCountdown match={match} startIn={startIn} />
        </div>
        <div className="space-y-2 px-3 pb-4 pt-2">
          <div className="flex items-center justify-between gap-2">
            {me && <PlayerRow p={me} s={seat} />}
            <p
              className={cn(
                "text-right font-['Lilita_One'] text-base",
                myTurn ? "text-amber-300" : "text-white/90",
              )}
            >
              {status}
            </p>
          </div>
          {myTurn && (
            <div className="space-y-2 rounded-2xl border border-white/10 bg-black/40 p-2.5 text-xs font-bold text-white">
              <label className="flex items-center gap-2">
                <span className="w-16 shrink-0">Striker</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.005}
                  value={pos}
                  onChange={(e) => setPos(Number(e.target.value))}
                  className="flex-1 accent-amber-400"
                  aria-label="Striker position"
                />
              </label>
              <label className="flex items-center gap-2">
                <span className="w-16 shrink-0">Aim {Math.round(angle)}°</span>
                <input
                  type="range"
                  min={0}
                  max={180}
                  step={0.5}
                  value={180 - angle}
                  onChange={(e) => setAngle(180 - Number(e.target.value))}
                  className="flex-1 accent-amber-400"
                  aria-label="Aim"
                />
              </label>
              <label className="flex items-center gap-2">
                <span className="w-16 shrink-0">
                  Power {Math.round(power * 100)}%
                </span>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.01}
                  value={power}
                  onChange={(e) => setPower(Number(e.target.value))}
                  className="flex-1 accent-rose-400"
                  aria-label="Power"
                />
              </label>
              <Button
                className="h-11 w-full bg-amber-400 font-black text-amber-950 hover:bg-amber-300"
                disabled={sending || striker?.blocked}
                onClick={strike}
              >
                Strike!
              </Button>
              <p className="text-center text-[10px] font-semibold text-white/60">
                Drag on the board to aim, or use the sliders.
              </p>
            </div>
          )}
        </div>
      </div>
      <LeaveDialog
        open={leaving}
        onOpenChange={setLeaving}
        entry={match.entry}
        onLeave={leave}
        text={`Leaving loses the game: your ${money(match.entry)} entry goes to the other player's prize.`}
      />
      {showResult && (
        <ResultOverlay
          match={match}
          felt="cr-felt"
          why={
            match.reason === "time"
              ? "Time was up: more coins pocketed won (a covered queen counts 3)."
              : match.reason === "last_player"
                ? "The other player went out (left, or missed three shots in a row)."
                : "First to pocket all nine of their coins, with the queen covered."
          }
          onExit={onExit}
          onAgain={onAgain}
        />
      )}
    </div>
  );
}

export default function CarromPage() {
  const { data: profile } = useProfile();
  const { data, match, joining, history, join, exit, again } = useBoardLobby(
    carromApi,
    { onJoined: applyWallet },
  );
  const balance = profile?.user?.wallet_balance ?? null;
  return (
    <div className="space-y-4 pb-8">
      <Link
        to="/"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Lobby
      </Link>
      {!data ? (
        <div className="flex justify-center py-20">
          <Loader2 className="size-8 animate-spin text-muted-foreground" />
        </div>
      ) : match ? (
        <FitScreen><Match key={match.id} initial={match} onExit={exit} onAgain={again} /></FitScreen>
      ) : (
        <Lobby
          data={data}
          balance={balance}
          onJoin={(t) => join(t.id)}
          joining={joining}
          history={history}
          detailOf={(t) =>
            `2 players · white v black · ${t.turn_seconds}s a shot`
          }
          hero={{
            title: "Carrom",
            text: "Line up the striker, aim and flick: pocket your nine coins and cover the queen before your opponent does.",
            art: "cr-hero-art",
            felt: "cr-felt",
          }}
          rules={
            <>
              <p>
                Two players: the first to sit plays white and breaks, the other
                black. Each shot, place the striker on your baseline, aim and
                choose the power; the server plays the shot and both of you
                watch it.
              </p>
              <p>
                Pocket a coin of your colour (or the queen) and you shoot again;
                otherwise the turn passes. A coin of the other colour that falls
                stays down and counts for them.
              </p>
              <p>
                The queen must be covered: pocket one of your coins in the same
                shot or the next, or she goes back to the centre. You can&apos;t
                pocket your last coin before the queen is covered (it comes
                back).
              </p>
              <p>
                Foul: if the striker falls, your coins from that shot come back
                plus one penalty coin (owed if you have none yet), and your turn
                ends. First to clear their nine coins with the queen covered
                wins the prize. Time up: more coins wins (a covered queen counts
                3). Three missed shots in a row, or leaving, loses.
              </p>
            </>
          }
        />
      )}
    </div>
  );
}
