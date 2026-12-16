import { lazy, Suspense } from "react";
import { HashRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { Loader2 } from "lucide-react";

import { AdminShell } from "@/app/layout/AdminShell";
import { env } from "@/config/env";
import { useAdminMe, useRole } from "@/features/team/role";
import { useSessionStore } from "@/stores/session-store";

// An agent's home is their own players; everyone else's is the dashboard.
// Waits for the admin's role first, so an agent never opens the dashboard.
function HomePage() {
  const { isPending } = useAdminMe();
  const { agent } = useRole();
  if (isPending && !env.controlMode) return null;
  return agent ? <AgentHomePage /> : <DashboardPage />;
}

const LoginPage = lazy(() => import("@/features/auth/LoginPage"));
const DashboardPage = lazy(() => import("@/features/dashboard/DashboardPage"));
const AgentHomePage = lazy(() => import("@/features/agent/AgentHomePage"));
const AgentPlayerPage = lazy(() => import("@/features/agent/AgentPlayerPage"));
const CommissionsPage = lazy(() => import("@/features/commissions/CommissionsPage"));
const AgentCommissionPage = lazy(() => import("@/features/commissions/AgentCommissionPage"));
const DepositsPage = lazy(() => import("@/features/requests/DepositsPage"));
const WithdrawalsPage = lazy(() => import("@/features/requests/WithdrawalsPage"));
const PaymentAccountsPage = lazy(() => import("@/features/payments/PaymentAccountsPage"));
const PlayersPage = lazy(() => import("@/features/players/PlayersPage"));
const SportsPage = lazy(() => import("@/features/sports/SportsPage"));
const SportsFixturePage = lazy(() => import("@/features/sports/SportsFixturePage"));
const InPlayPage = lazy(() => import("@/features/sports/SportsPage").then((m) => ({ default: m.InPlayPage })));
const SportPage = lazy(() => import("@/features/sports/SportsPage").then((m) => ({ default: m.SportPage })));
const SportsHistoryPage = lazy(() => import("@/features/sports/SportsHistoryPage"));
const SportsMoneyPage = lazy(() => import("@/features/sports/SportsMoneyPage"));
const FantasyPage = lazy(() => import("@/features/fantasy/FantasyPage"));
const PlayerDetailPage = lazy(() => import("@/features/players/PlayerDetailPage"));
const BetsPage = lazy(() => import("@/features/players/BetsPage"));
const RoundGamePage = lazy(() => import("@/features/rounds/RoundGamePage"));
const AviatorPage = lazy(() => import("@/features/aviator/AviatorPage"));
const MinesPage = lazy(() => import("@/features/instant/MinesPage"));
const PlinkoPage = lazy(() => import("@/features/instant/PlinkoPage"));
const GamesPage = lazy(() => import("@/features/games/GamesPage"));
const CrashGamePage = lazy(() => import("@/features/crash/CrashGamePage"));
const TableGamePage = lazy(() => import("@/features/tables/TableGamePage"));
const LinesAdminPage = lazy(() => import("@/features/crash/OwnGamePage").then((m) => ({ default: m.LinesAdminPage })));
const HiloAdminPage = lazy(() => import("@/features/crash/OwnGamePage").then((m) => ({ default: m.HiloAdminPage })));
const GoalAdminPage = lazy(() => import("@/features/crash/OwnGamePage").then((m) => ({ default: m.GoalAdminPage })));
const DealGamePage = lazy(() => import("@/features/deal/DealGamePage"));
const ArcadeAdminPage = lazy(() => import("@/features/arcade/ArcadeAdminPage"));
const BoardAdminPage = lazy(() => import("@/features/board/BoardAdminPage"));
const PokerCashAdminPage = lazy(() => import("@/features/board/PokerCashAdminPage"));
const ChemmyAdminPage = lazy(() => import("@/features/board/ChemmyAdminPage"));
const BlackjackAdminPage = lazy(() => import("@/features/board/BlackjackAdminPage"));
const DealerAdminPage = lazy(() => import("@/features/board/DealerAdminPage"));
const SettingsPage = lazy(() => import("@/features/settings/SettingsPage"));
const GameSwitchesPage = lazy(() => import("@/features/switches/GameSwitchesPage"));
const TeamPage = lazy(() => import("@/features/team/TeamPage"));
const SitePage = lazy(() => import("@/features/site/SitePage"));

const Loading = () => (
  <div className="flex min-h-[50vh] items-center justify-center">
    <Loader2 className="size-6 animate-spinner text-primary" />
  </div>
);

function RequireAdmin() {
  const token = useSessionStore((state) => state.token);
  return token ? <Outlet /> : <Navigate to="/login" replace />;
}

function GuestOnly() {
  const token = useSessionStore((state) => state.token);
  return token ? <Navigate to="/" replace /> : <Outlet />;
}

export function AppRouter() {
  return (
    <HashRouter>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route element={<GuestOnly />}>
            <Route path="/login" element={<LoginPage />} />
          </Route>
          <Route element={<RequireAdmin />}>
            <Route element={<AdminShell />}>
              <Route index element={<HomePage />} />
              <Route path="/agent/players/:id" element={<AgentPlayerPage />} />
              <Route path="/deposits" element={<DepositsPage />} />
              <Route path="/withdrawals" element={<WithdrawalsPage />} />
              <Route path="/payment-accounts" element={<PaymentAccountsPage />} />
              <Route path="/commissions" element={<CommissionsPage />} />
              <Route path="/my-commission" element={<AgentCommissionPage />} />
              <Route path="/players" element={<PlayersPage />} />
              <Route path="/players/:id" element={<PlayerDetailPage />} />
              <Route path="/bets" element={<BetsPage />} />
              <Route path="/sports" element={<SportsPage />} />
              <Route path="/sports/in-play" element={<InPlayPage />} />
              <Route path="/sports/sport/:slug" element={<SportPage />} />
              <Route path="/sports/history" element={<SportsHistoryPage />} />
              <Route path="/sports/money" element={<SportsMoneyPage />} />
              <Route path="/sports/:fixtureId" element={<SportsFixturePage />} />
              <Route path="/fantasy" element={<FantasyPage />} />
              <Route path="/rounds/:gameId" element={<RoundGamePage />} />
              <Route path="/aviator" element={<AviatorPage />} />
              <Route path="/mines" element={<MinesPage />} />
              <Route path="/plinko" element={<PlinkoPage />} />
              <Route path="/lines" element={<LinesAdminPage />} />
              <Route path="/hilo" element={<HiloAdminPage />} />
              <Route path="/goal" element={<GoalAdminPage />} />
              <Route path="/deal" element={<DealGamePage />} />
              <Route path="/arcade/:game" element={<ArcadeAdminPage />} />
              <Route path="/board/snakes" element={<BoardAdminPage key="snakes" game="snakes" />} />
              <Route path="/board/ludo" element={<BoardAdminPage key="ludo" game="ludo" />} />
              <Route path="/board/rummy" element={<BoardAdminPage key="rummy" game="rummy" />} />
              <Route path="/board/teenpatti" element={<BoardAdminPage key="teenpatti" game="teenpatti" />} />
              <Route path="/board/clash" element={<BoardAdminPage key="clash" game="clash" />} />
              <Route path="/board/callbreak" element={<BoardAdminPage key="callbreak" game="callbreak" />} />
              {["straightrummy", "ginrummy", "canasta", "handfoot", "klondike", "freecell", "spider", "twintiles", "cribbage", "crazyeights", "gofish", "oldmaid", "hearts", "spades", "euchre", "whist", "sergeantmajor", "pinochle", "ddpinochle", "bridge", "sheepshead", "twentynine", "chess", "chess960", "threecheck", "kingofthehill", "atomic", "crazyhouse", "antichess", "horde", "racingkings"].map((game) => (
                <Route key={game} path={`/board/${game}`} element={<BoardAdminPage key={game} game={game} />} />
              ))}
              <Route path="/board/rummytour" element={<BoardAdminPage key="rummytour" game="rummytour" />} />
              <Route path="/board/carrom" element={<BoardAdminPage key="carrom" game="carrom" />} />
              <Route path="/board/pokersng" element={<BoardAdminPage key="pokersng" game="pokersng" />} />
              <Route path="/board/pokercash" element={<PokerCashAdminPage />} />
              <Route path="/board/chemmy" element={<ChemmyAdminPage />} />
              <Route path="/board/blackjack" element={<BlackjackAdminPage />} />
              <Route path="/board/dealer" element={<DealerAdminPage />} />
              <Route path="/crash/:game" element={<CrashGamePage />} />
              <Route path="/tables/:game" element={<TableGamePage />} />
              <Route path="/games" element={<GamesPage />} />
              <Route path="/game-switches" element={<GameSwitchesPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/team" element={<TeamPage />} />
              <Route path="/site" element={<SitePage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </HashRouter>
  );
}
