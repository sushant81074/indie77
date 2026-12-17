import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";

import { aviatorApi } from "@/api/games";
import { BetPanel } from "@/features/games/aviator/BetPanel";
import { BetsFeed } from "@/features/games/aviator/BetsFeed";
import { FlightStage } from "@/features/games/aviator/FlightStage";
import { useAviatorFeed } from "@/features/games/aviator/use-aviator-feed";
import { CrashHistory } from "@/features/games/crash/CrashBetsList";
import { BalancePlate, InfoSoundButtons } from "@/features/games/crash/InfoSoundButtons";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { formatINR } from "@/lib/utils";

export default function AviatorPage() {
  const feed = useAviatorFeed();
  const { data: profile } = useBalancePolling();
  const { data: recentFlights = [], refetch } = useQuery({
    queryKey: ["aviator", "play-history"],
    queryFn: aviatorApi.getPlayHistory,
    select: (res) => (res?.success ? res.data ?? [] : []),
  });
  // A flight that ends goes to the front of the history.
  useEffect(() => {
    if (feed.flewAway) refetch();
  }, [feed.flewAway, refetch]);

  // Sound: the round's own (useAviatorSounds in FlightStage) and the site's background
  // music for flight games (GameMusic), both following the sound and music switches.

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      {/* One card holds the history, the flight and both bet slips, as in the other crash games. */}
      <div data-game-card className="min-w-0 rounded-[26px] bg-gradient-to-br from-[#e5261a] via-white/20 to-[#7a0d0a] p-[2px] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]">
        <div className="space-y-2 rounded-[24px] bg-[#0b0c0e] p-2 sm:space-y-3 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <h1 className="select-none font-display text-xl font-black italic tracking-tight text-[#e5261a] drop-shadow-[0_2px_0_rgba(0,0,0,.6)] sm:text-2xl">Aviator</h1>
            <div className="flex items-center gap-2">
              <BalancePlate>
                <span className="hidden sm:inline">Balance </span>
                <span className="font-display font-black tabular-nums text-amber-200">{formatINR(profile?.user?.wallet_balance)}</span>
              </BalancePlate>
              <InfoSoundButtons title="Aviator">
                <p>
                  Bet before take-off, then cash out at any moment while the plane flies; your bet times the multiplier is paid at once. If it flies away first,
                  the bet is lost.
                </p>
                <p>
                  Auto cash-out (2.00x or more) is paid by the server as soon as the plane reaches it. Autoplay places a bet every round. Bets made during a
                  flight go into the next round, and a bet can be cancelled until take-off. Use both slips for two bets a round.
                </p>
              </InfoSoundButtons>
            </div>
          </div>
          <CrashHistory history={recentFlights.map((flight, index) => ({ round_no: flight._id ?? index, crash_point: Number(flight.flyRange) || 0 }))} />
          <FlightStage stage={feed.stage} multiplier={feed.multiplier} flying={feed.flying} flewAway={feed.flewAway} bettingEndsAt={feed.bettingEndsAt} />
          <div className="grid gap-2 sm:gap-3 lg:grid-cols-2">
            <BetPanel stage={feed.stage} gameId={feed.gameId} multiplier={feed.multiplier} flewAway={feed.flewAway} />
            <BetPanel stage={feed.stage} gameId={feed.gameId} multiplier={feed.multiplier} flewAway={feed.flewAway} />
          </div>
        </div>
      </div>
      <BetsFeed liveBets={feed.liveBets} />
    </div>
  );
}
