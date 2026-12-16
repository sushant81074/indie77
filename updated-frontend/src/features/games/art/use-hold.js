import { useEffect, useRef, useState } from "react";

import { setWallet } from "@/features/account/profile-query";

const POLL_MS = 250;

/**
 * Press-and-hold play (Balloon, Football X). `press()` places the bet and
 * starts the run; the multiplier then grows on screen in step with the
 * server's clock; `release()` collects. While held, the server is asked
 * a few times a second whether the run has ended (popped, or paid at the
 * top), since only the server knows where it ends.
 *
 * phase: idle | starting | live | collecting | won | lost
 */
export function useHold(game, { onEnd } = {}) {
  const [phase, setPhase] = useState("idle");
  const [multiplier, setMultiplier] = useState(1);
  const [run, setRun] = useState(null); // the finished play
  const live = useRef(null); // { startedAt, rate, id }
  const releaseQueued = useRef(false);
  const ending = useRef(false);
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;

  const finish = (data, res) => {
    if (ending.current) return;
    ending.current = true;
    live.current = null;
    setRun(data);
    const won = data.status === "collected" && data.payout > 0;
    setMultiplier(won ? data.multiplier : data.crash ?? multiplierNow());
    setPhase(won ? "won" : "lost");
    // The collect reply carries the wallet; a run that ended on its own (seen
    // by the poll) falls back to one re-read.
    game.settled(res ?? { data });
    onEndRef.current?.(data);
  };

  const multiplierNow = () => {
    const l = live.current;
    if (!l) return 1;
    return Math.max(1, Math.floor(Math.exp((l.rate * (performance.now() - l.startedAt)) / 1000) * 100) / 100);
  };

  // Animate while live.
  useEffect(() => {
    if (phase !== "live") return undefined;
    let frame;
    const tick = () => {
      setMultiplier(multiplierNow());
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [phase]);

  // Ask the server whether the run has ended on its own.
  useEffect(() => {
    if (phase !== "live") return undefined;
    const timer = setInterval(async () => {
      try {
        const res = await game.api.getActive();
        const data = res?.data;
        if (data && data.status !== "active") finish(data, res);
      } catch {
        // The next poll tries again.
      }
    }, POLL_MS);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const collect = async () => {
    if (!live.current || ending.current) return;
    setPhase("collecting");
    try {
      const res = await game.api.collect();
      if (res?.status && res.data) finish(res.data, res);
      else setPhase("live");
    } catch {
      setPhase("live");
    }
  };

  const press = async (amount) => {
    if (phase === "starting" || phase === "live" || phase === "collecting") return false;
    releaseQueued.current = false;
    ending.current = false;
    setRun(null);
    setMultiplier(1);
    setPhase("starting");
    try {
      const res = await game.api.start({ amount });
      if (!res?.status) {
        setPhase("idle");
        return false;
      }
      setWallet(res.wallet);
      const data = res.data;
      if (data.status !== "active") {
        finish(data, res);
        return true;
      }
      live.current = { startedAt: performance.now() - (data.elapsed ?? 0), rate: data.rate, id: data._id };
      setPhase("live");
      if (releaseQueued.current) collect();
      return true;
    } catch {
      setPhase("idle");
      return false;
    }
  };

  const release = () => {
    if (phase === "starting") releaseQueued.current = true;
    else if (phase === "live") collect();
  };

  const reset = () => {
    setPhase("idle");
    setMultiplier(1);
    setRun(null);
  };

  // A run left open (page reloaded mid-hold) is collected on return.
  useEffect(() => {
    game.api
      .getActive()
      .then((res) => {
        if (res?.data?.status === "active") {
          live.current = { startedAt: performance.now() - (res.data.elapsed ?? 0), rate: res.data.rate, id: res.data._id };
          ending.current = false;
          setPhase("live");
          collect();
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { phase, multiplier, run, press, release, reset, holding: phase === "starting" || phase === "live" || phase === "collecting" };
}
