import { useEffect, useRef, useState } from "react";

import { setWallet } from "@/features/account/profile-query";
import { useBusy } from "@/features/games/arcade/shared";

/**
 * A step game's play: resumes one left open, then start / act / collect.
 * Every move sends the game's current step, so a repeated click acts once.
 */
export function useStepGame(game, stepOf, { holdWallet = false, defer = false } = {}) {
  const [busy, run] = useBusy();
  const [play, setPlayState] = useState(null);
  // The latest play, so a move sent straight after another (Snakes &
  // Ladders rolls at once after Play) carries the right step.
  const playRef = useRef(null);
  const setPlay = (next) => {
    playRef.current = typeof next === "function" ? next(playRef.current) : next;
    setPlayState(playRef.current);
  };

  useEffect(() => {
    game.api
      .getActive()
      .then((res) => res?.data && setPlay(res.data))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.key]);

  // Every reply carries the wallet (the stake taken, a cash-out paid); a
  // finished game also its history row.
  // `holdWallet` (Vortex): the page applies a mid-game reply itself once
  // its animation has shown what was won (`reply()`).
  // `defer` (Snakes & Ladders, Zombie Run): nothing reaches the wallet or
  // history until the page has animated the move and calls `release()`.
  const lastReply = useRef(null);
  const pending = useRef(null);
  const apply = (res) => {
    if (res?.data && res.data.status !== "active") game.settled(res);
    else if (!holdWallet) setWallet(res?.wallet);
  };
  const finished = (res) => {
    lastReply.current = res;
    if (defer) {
      if (pending.current) apply(pending.current);
      pending.current = res;
    } else apply(res);
  };
  const release = () => {
    const res = pending.current;
    pending.current = null;
    if (res) apply(res);
  };
  const start = (body) =>
    run("start", async () => {
      const res = await game.api.start(body);
      if (res?.status) {
        setPlay(res.data);
        finished(res);
      }
      return res?.data;
    });
  const act = (body, name = "act") =>
    run(name, async () => {
      const res = await game.api.act({ ...body, step: stepOf(playRef.current) });
      if (res?.status) {
        setPlay(res.data);
        finished(res);
      }
      return res?.data;
    });
  const collect = () =>
    run("collect", async () => {
      const res = await game.api.collect();
      if (res?.status) {
        setPlay(res.data);
        finished(res);
      }
      return res?.data;
    });
  return { play, setPlay, busy, start, act, collect, release, active: play?.status === "active", reply: () => lastReply.current };
}
