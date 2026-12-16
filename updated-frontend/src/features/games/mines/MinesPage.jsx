import { Minus, Play, Plus, Shuffle } from "lucide-react";
import { publicUrl } from "@/config/env";

import background from "@assets/games/mines/background.png";
import chip10 from "@assets/games/mines/chip-10.png";
import chip50 from "@assets/games/mines/chip-50.png";
import chip100 from "@assets/games/mines/chip-100.png";
import chip250 from "@assets/games/mines/chip-250.png";
import chip500 from "@assets/games/mines/chip-500.png";
import chip1000 from "@assets/games/mines/chip-1000.png";
import coinBox from "@assets/games/mines/coin-box.png";
import miner from "@assets/games/mines/miner.png";
import soundClick from "@assets/games/mines/sound-click.mp3";
import { FIRST_FRAME, useMinesGame } from "@/features/games/mines/use-mines-game";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { playSound } from "@/lib/hooks/use-audio";
import { cn, formatINR } from "@/lib/utils";
import { Button } from "@/ui/button";

const CHIPS = [
  [10, chip10],
  [50, chip50],
  [100, chip100],
  [250, chip250],
  [500, chip500],
  [1000, chip1000],
];
const MINE_COUNTS = Array.from({ length: 20 }, (_, i) => i + 1);

function TileFace({ tile, frame }) {
  if (tile.state === "bomb-anim") return <img src={publicUrl(`/sprites/mines/bomb-${frame}.png`)} alt="" className="size-full" />;
  if (tile.state === "coin-anim") return <img src={publicUrl(`/sprites/mines/coin-${frame - FIRST_FRAME + 1}.png`)} alt="" className="size-full" />;
  if (tile.state === "mine") return <img src={publicUrl("/sprites/mines/mine.png")} alt="Mine" className="size-full" />;
  if (tile.state === "coin") return <img src={publicUrl("/sprites/mines/coin.png")} alt="Coin" className={cn("m-auto size-3/4", tile.faded && "opacity-60")} />;
  return null;
}

export default function MinesPage() {
  const game = useMinesGame();
  const { data: profile } = useBalancePolling();

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div
        className="relative flex aspect-[16/10] select-none items-center justify-center overflow-hidden rounded-2xl border bg-[#200126] bg-cover bg-center shadow-card"
        style={{ backgroundImage: `url(${background})` }}
      >
        <img src={coinBox} alt="" className="absolute bottom-0 left-0 w-[16%]" />
        <img src={miner} alt="" className="absolute bottom-0 right-0 w-[16%]" />
        <div className="grid aspect-square h-[82%] grid-cols-5 gap-[2%] rounded-2xl bg-black/50 p-[2.5%]">
          {game.tiles.map((tile, index) => (
            <button
              key={index}
              type="button"
              disabled={!game.playing || tile.state !== "hidden" || game.animating}
              onClick={() => game.pick(index)}
              className={cn(
                "aspect-square rounded-lg shadow-[4px_4px_4px_0_#00000040] transition-transform enabled:hover:scale-105 disabled:cursor-default",
                !game.exploded && "bg-[linear-gradient(136.62deg,#5A33B6_2.67%,#BA9DFF_100%)]"
              )}
              aria-label={`Tile ${index + 1}`}
            >
              <TileFace tile={tile} frame={game.frame} />
            </button>
          ))}
        </div>
      </div>

      <aside className="space-y-4">
        <section className="surface-panel space-y-4 p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">Wallet</p>
            <p className="text-gold-gradient font-display text-lg font-bold">{formatINR(profile?.user?.wallet_balance)}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5">
              <span className="text-xs text-muted-foreground">Mines</span>
              <select
                value={game.mines}
                disabled={game.playing}
                onChange={(event) => game.setMines(Number(event.target.value))}
                className="h-10 w-full rounded-lg border border-input bg-[#541685] px-3 text-sm font-semibold text-white outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
              >
                {MINE_COUNTS.map((count) => (
                  <option key={count} value={count}>
                    {count}
                  </option>
                ))}
              </select>
            </label>
            <div className="space-y-1.5">
              <span className="text-xs text-muted-foreground">Next</span>
              <p className="flex h-10 items-center justify-center rounded-lg bg-[radial-gradient(50%_50%_at_50%_50%,#FF0000_0%,#A21A0A_100%)] text-sm font-semibold text-white">
                {game.nextMultiplier != null ? `${game.nextMultiplier} X` : "—"}
              </p>
            </div>
          </div>
        </section>

        <section className="surface-panel space-y-4 p-5">
          <div className="grid grid-cols-6 gap-2">
            {CHIPS.map(([value, image]) => (
              <button
                key={value}
                type="button"
                disabled={game.playing}
                onClick={() => {
                  game.setAmount(value);
                  playSound(soundClick);
                }}
                className={cn("rounded-full transition-transform enabled:hover:scale-110 disabled:opacity-50", game.amount === value && "ring-2 ring-primary")}
                aria-label={`Bet ${value}`}
              >
                <img src={image} alt="" className="w-full" />
              </button>
            ))}
          </div>
          <div className="flex h-11 items-center gap-2 rounded-full bg-[#652B91] p-1.5">
            <span className="pl-3 text-xs font-semibold text-white">Bet</span>
            <input
              value={game.amount}
              disabled={game.playing}
              inputMode="numeric"
              onChange={(event) => game.setAmount(Number(event.target.value.replace(/\D/g, "")))}
              className="h-full min-w-0 flex-1 rounded-full bg-[#7D2FBA] text-center text-sm font-semibold text-white outline-none"
              aria-label="Bet amount"
            />
            <Button
              variant="ghost"
              size="icon"
              className="size-8 rounded-full bg-[#9945D8] text-white hover:bg-[#9945D8]/80"
              disabled={game.playing}
              onClick={() => game.setAmount((value) => (value > 1 ? value - 1 : value))}
              aria-label="Decrease"
            >
              <Minus />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 rounded-full bg-[#9945D8] text-white hover:bg-[#9945D8]/80"
              disabled={game.playing}
              onClick={() => game.setAmount((value) => value + 1)}
              aria-label="Increase"
            >
              <Plus />
            </Button>
          </div>

          {game.playing ? (
            <Button
              size="lg"
              className="w-full bg-[radial-gradient(50%_50%_at_50%_50%,#FF0000_0%,#A21A0A_100%)] text-white"
              disabled={game.picks === 0 || game.animating}
              loading={game.busy}
              onClick={game.cashOut}
            >
              {game.picks > 0 && <span className="tabular-nums">{game.cashOutValue}</span>} Cashout
            </Button>
          ) : (
            <Button size="lg" variant="success" className="w-full" loading={game.busy} onClick={game.placeBet}>
              <Play /> BET
            </Button>
          )}
          <Button variant="destructive" className="w-full" disabled={!game.playing || game.animating} onClick={game.pickRandom}>
            <Shuffle /> Random
          </Button>
        </section>
      </aside>
    </div>
  );
}
