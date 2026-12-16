import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import soundBet from "@assets/games/mines/sound-bet.mp3";
import soundCashout from "@assets/games/mines/sound-cashout.mp3";
import soundCoin from "@assets/games/mines/sound-coin.mp3";
import soundExplosion from "@assets/games/mines/sound-explosion.mp3";
import { minesApi } from "@/api/games";
import { refreshProfile } from "@/features/account/profile-query";
import { playSound } from "@/lib/hooks/use-audio";
import { notifySuccess } from "@/lib/notify";

const TILE_COUNT = 25;
export const FIRST_FRAME = 4;
const LAST_FRAME = 31;
const FRAME_MS = 50;
const EXPLOSION_RESET_MS = 2000;
const CASHOUT_RESET_MS = 1000;
const DEFAULT_AMOUNT = 10;

const freshTiles = () => Array.from({ length: TILE_COUNT }, () => ({ state: "hidden" }));

/**
 * One Mines round. The server decides the outcome when the bet is placed:
 * `loc` lists the safe picks (and contains "bomb" when the next pick loses).
 * Each pick plays a short sprite animation before it is resolved.
 */
export function useMinesGame() {
  const [mines, setMines] = useState(1);
  const [amount, setAmount] = useState(DEFAULT_AMOUNT);
  const [bet, setBet] = useState(null); // { id, loc, amount }
  const [picks, setPicks] = useState(0);
  const [tiles, setTiles] = useState(freshTiles);
  const [frame, setFrame] = useState(FIRST_FRAME);
  const [animating, setAnimating] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [busy, setBusy] = useState(false);
  const timers = useRef([]);

  const { data: multipliers = [], refetch: refetchMultipliers } = useQuery({
    queryKey: ["mines", "multipliers", mines],
    queryFn: () => minesApi.getOptions({ game_option: mines }),
    select: (res) => (res?.status ? res.data?.multipication_sequense ?? [] : []),
  });

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));

  const reset = () => {
    setTiles(freshTiles());
    setBet(null);
    setPicks(0);
    setAmount(DEFAULT_AMOUNT);
    setExploded(false);
    refetchMultipliers();
    refreshProfile();
  };

  const explodeAt = (index) => {
    setTiles((current) => current.map((tile, i) => ({ state: i === index ? "mine" : "coin", ...(i === index ? {} : { faded: tile.state !== "coin" }) })));
    setExploded(true);
    playSound(soundExplosion);
    later(reset, EXPLOSION_RESET_MS);
  };

  const pick = (index) => {
    if (!bet || animating || tiles[index].state !== "hidden") return;
    const losing = bet.loc?.includes("bomb");
    const nextPicks = losing ? picks : picks + 1;
    setPicks(nextPicks);
    setAnimating(true);
    setTiles((current) => current.map((tile, i) => (i === index ? { state: losing ? "bomb-anim" : "coin-anim" } : tile)));

    let currentFrame = FIRST_FRAME;
    const advance = () => {
      currentFrame += 1;
      setFrame(currentFrame);
      if (currentFrame < LAST_FRAME) {
        later(advance, FRAME_MS);
        return;
      }
      setAnimating(false);
      if (losing || nextPicks > (bet.loc?.length ?? 0)) {
        explodeAt(index);
      } else {
        setTiles((current) => current.map((tile, i) => (i === index ? { state: "coin" } : tile)));
        playSound(soundCoin);
      }
    };
    setFrame(FIRST_FRAME);
    later(advance, FRAME_MS);
  };

  const pickRandom = () => {
    const open = tiles.map((tile, index) => (tile.state === "hidden" ? index : null)).filter((index) => index != null);
    if (open.length) pick(open[Math.floor(Math.random() * open.length)]);
  };

  const placeBet = async () => {
    playSound(soundBet);
    setBusy(true);
    try {
      const res = await minesApi.placeBet({ amount, betType: mines });
      if (res.status) {
        setBet({ id: res.betId, loc: res.loc ?? [], amount });
        refetchMultipliers();
        refreshProfile();
      }
    } catch {
      // Surfaced by the API client.
    } finally {
      setBusy(false);
    }
  };

  const cashOut = async () => {
    if (!bet || picks === 0 || animating) return;
    setBusy(true);
    try {
      const res = await minesApi.cashOut({ betId: bet.id, multipicationNumberRange: multipliers.slice(0, picks) });
      if (res.status) {
        playSound(soundCashout);
        notifySuccess(res.message);
        later(reset, CASHOUT_RESET_MS);
      }
    } catch {
      // Surfaced by the API client.
    } finally {
      setBusy(false);
    }
  };

  // What cashing out pays: the stake back plus stake × each revealed multiplier.
  const cashOutValue = ((bet?.amount ?? amount) * (1 + multipliers.slice(0, picks).reduce((sum, value) => sum + value, 0))).toFixed(2);

  return {
    mines,
    setMines,
    amount,
    setAmount,
    playing: Boolean(bet),
    picks,
    tiles,
    frame,
    animating,
    exploded,
    busy,
    nextMultiplier: bet ? multipliers[picks] : null,
    cashOutValue,
    pick,
    pickRandom,
    placeBet,
    cashOut,
  };
}
