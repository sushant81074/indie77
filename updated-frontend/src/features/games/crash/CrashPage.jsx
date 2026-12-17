import { Navigate, useParams } from "react-router-dom";

import { CrashBetPanel } from "@/features/games/crash/CrashBetPanel";
import { CrashBetsList, CrashHistory } from "@/features/games/crash/CrashBetsList";
import { CrashStage } from "@/features/games/crash/CrashStage";
import { BalancePlate, InfoSoundButtons } from "@/features/games/crash/InfoSoundButtons";
import { MarketRushGame } from "@/features/games/crash/MarketRushGame";
import { PredictPanel } from "@/features/games/crash/PredictPanel";
import { CRASH_THEMES } from "@/features/games/crash/themes";
import { useCrashGame, useFlightClock } from "@/features/games/crash/use-crash-game";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { formatINR } from "@/lib/utils";

/** The rules, shown from the (i) button. */
function Rules({ config }) {
  if (!config) return null;
  const rtp = `${Math.round(config.rtp * 100)}%`;
  return (
    <>
      {config.mode === "predict" ? (
        <p>
          Before take-off, pick a target and bet whether the plane flies past it (Over) or crashes before it (Under). The payout for each side is set by its
          exact odds. Bets made during a flight go into the next round.
        </p>
      ) : (
        <p>
          Bet before take-off, then cash out at any moment while it flies; your bet times the multiplier is paid at once. If it crashes first, the bet is lost.
          Auto cash-out pays at your multiplier as soon as it is reached. Bets made during a flight go into the next round.
        </p>
      )}
      <p>
        Return to player {rtp}. Bets ₹{config.min_bet} to ₹{config.max_bet.toLocaleString("en-IN")}, up to {formatINR(config.max_win)} per bet.
      </p>
    </>
  );
}

function CrashGame({ gameKey }) {
  const theme = CRASH_THEMES[gameKey];
  const game = useCrashGame(gameKey);
  const clock = useFlightClock(game.round, game.serverNow, game.config?.growth ?? 0.08);
  const { data: profile } = useBalancePolling();
  const predict = game.config?.mode === "predict";
  const Panel = predict ? PredictPanel : CrashBetPanel;
  const roundNo = game.round?.round_no;
  // 5X Aviator: a line on the stage at each of the player's targets this round.
  const markers = predict
    ? game.mine
        .filter((bet) => bet.round_no === roundNo && bet.prediction?.target)
        .map((bet) => ({
          m: bet.prediction.target,
          label: `${bet.prediction.side === "over" ? "Over" : "Under"} ${bet.prediction.target}x`,
          color: bet.prediction.side === "over" ? "#10b981" : "#e11d48",
        }))
    : undefined;

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div
        data-game-card
        className="min-w-0 space-y-3 rounded-[26px] p-[2px] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]"
        style={{ background: `linear-gradient(135deg, ${theme.accent}, rgba(255,255,255,.25) 40%, ${theme.accent} 70%, rgba(0,0,0,.6))` }}
      >
        <div className="relative space-y-3 overflow-hidden rounded-[24px] bg-[#070a14] p-2.5 sm:p-4" style={{ backgroundImage: `${theme.background}` }}>
        <div className="pointer-events-none absolute inset-0 bg-black/55" />
        <div className="relative flex items-center justify-between gap-3">
          {theme.wordmark ? (
            <h1 className="shrink-0 select-none">{theme.wordmark}</h1>
          ) : (
            <h1 className="shrink-0 font-['Orbitron'] text-lg font-black italic tracking-wide text-white sm:text-2xl" style={{ textShadow: `0 0 14px ${theme.accent}, 0 2px 0 rgba(0,0,0,.6)` }}>
              {theme.name}
            </h1>
          )}
          <div className="flex min-w-0 items-center gap-2">
            <BalancePlate>
              <span className="hidden sm:inline">Balance </span>
              <span className="font-display font-black tabular-nums text-amber-200">{formatINR(profile?.user?.wallet_balance)}</span>
            </BalancePlate>
            <InfoSoundButtons title={theme.name}>{game.config && <Rules config={game.config} />}</InfoSoundButtons>
          </div>
        </div>
        <div className="relative min-w-0">
          <CrashHistory history={game.history} />
        </div>
        <div className="relative space-y-3">
        <CrashStage
          theme={theme}
          clock={clock}
          growth={game.config?.growth ?? 0.08}
          bets={game.bets}
          roundNo={roundNo}
          markers={markers}
          bettingSeconds={game.config?.betting_seconds ?? 10}
          compact={predict}
        />
        {game.config && !game.config.enabled && (
          <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{theme.name} is closed right now.</p>
        )}
        <div className="grid gap-2 sm:gap-3 lg:grid-cols-2">
          <Panel game={game} clock={clock} slot={1} />
          <Panel game={game} clock={clock} slot={2} />
        </div>
        </div>
        </div>
      </div>
      <CrashBetsList game={game} />
    </div>
  );
}

export default function CrashPage() {
  const { game } = useParams();
  if (!CRASH_THEMES[game]) return <Navigate to="/" replace />;
  // Two-line games have their own page.
  if (CRASH_THEMES[game].stage === "lines") return <MarketRushGame key={game} gameKey={game} />;
  return <CrashGame key={game} gameKey={game} />;
}
