import { lazy, Suspense } from "react";
import { HashRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";

import { AppShell } from "@/app/layout/AppShell";
import { PageLoader } from "@/app/layout/PageLoader";
import { GuestOnly, RequireAuth } from "@/app/routes/guards";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { FitGame } from "@/features/games/shared/FitGame";

const HomePage = lazy(() => import("@/features/home/HomePage"));
const CasinoListPage = lazy(() => import("@/features/casino/CasinoLists").then((m) => ({ default: m.CasinoListPage })));
const GameListPage = lazy(() => import("@/features/casino/CasinoLists").then((m) => ({ default: m.GameListPage })));
const StakeButtonsPage = lazy(() => import("@/features/account/StakeButtonsPage"));
const SportsPage = lazy(() => import("@/features/sports/SportsPage"));
const SportsFixturePage = lazy(() => import("@/features/sports/FixturePage"));
const FantasyPage = lazy(() => import("@/features/fantasy/FantasyPage"));
const FantasyFixturePage = lazy(() => import("@/features/fantasy/FantasyFixturePage"));
const FantasyTeamPage = lazy(() => import("@/features/fantasy/TeamBuilderPage"));
const FantasyContestPage = lazy(() => import("@/features/fantasy/ContestPage"));
const SnakesLivePage = lazy(() => import("@/features/games/board/SnakesLivePage"));
const LudoLivePage = lazy(() => import("@/features/games/board/LudoLivePage"));
const RummyLivePage = lazy(() => import("@/features/games/board/RummyLivePage"));
const TeenPattiLivePage = lazy(() => import("@/features/games/board/TeenPattiLivePage"));
const ClashLivePage = lazy(() => import("@/features/games/board/ClashLivePage"));
const PokerPage = lazy(() => import("@/features/games/board/PokerPage"));
const ChemmyPage = lazy(() => import("@/features/games/board/ChemmyPage"));
const CallBreakPage = lazy(() => import("@/features/games/board/CallBreakPage"));
const CardGameRoute = lazy(() => import("@/features/games/cards/CardGameRoute"));
const RummyTourPage = lazy(() => import("@/features/games/board/RummyTourPage"));
const BlackjackTablePage = lazy(() => import("@/features/games/board/BlackjackTablePage"));
const CarromPage = lazy(() => import("@/features/games/board/CarromPage"));
const DealerTablePage = lazy(() => import("@/features/games/dealer/DealerTablePage"));
const LoginPage = lazy(() => import("@/features/auth/LoginPage"));
const RegisterPage = lazy(() => import("@/features/auth/RegisterPage"));
const OtpVerifyPage = lazy(() => import("@/features/auth/OtpVerifyPage"));
const ResetPasswordPage = lazy(() => import("@/features/auth/ResetPasswordPage"));
const CodeLoginPage = lazy(() => import("@/features/auth/CodeLoginPage"));

const ProfilePage = lazy(() => import("@/features/account/ProfilePage"));
const EditProfilePage = lazy(() => import("@/features/account/EditProfilePage"));
const WalletPage = lazy(() => import("@/features/wallet/WalletPage"));
const DepositPage = lazy(() => import("@/features/wallet/DepositPage"));
const WithdrawPage = lazy(() => import("@/features/wallet/WithdrawPage"));
const WalletHistoryPage = lazy(() => import("@/features/wallet/WalletHistoryPage"));
const TransactionsPage = lazy(() => import("@/features/wallet/TransactionsPage"));
const PaymentStatusPage = lazy(() => import("@/features/wallet/PaymentStatusPage"));
const PromotionsPage = lazy(() => import("@/features/promotions/PromotionsPage"));
const GameHistoryPage = lazy(() => import("@/features/history/GameHistoryPage"));
const PlinkoPage = lazy(() => import("@/features/games/plinko/PlinkoPage"));
const CrashPage = lazy(() => import("@/features/games/crash/CrashPage"));
const LinesPage = lazy(() => import("@/features/games/lines/LinesPage"));
const HiloPage = lazy(() => import("@/features/games/hilo/HiloPage"));
const TablePage = lazy(() => import("@/features/games/tables/TablePage"));
const BankersDealPage = lazy(() => import("@/features/games/deal/BankersDealPage"));
const GoalPage = lazy(() => import("@/features/games/goal/GoalPage"));
const ArcadePage = lazy(() => import("@/features/games/arcade/ArcadePage"));
const ComingSoonPage = lazy(() => import("@/features/coming-soon/ComingSoonPage"));
const WinGoPage = lazy(() => import("@/features/games/win-go/WinGoPage"));
const K3Page = lazy(() => import("@/features/games/k3/K3Page"));
const FiveDPage = lazy(() => import("@/features/games/five-d/FiveDPage"));

const AviatorPage = lazy(() => import("@/features/games/aviator/AviatorPage"));
const DragonTigerPage = lazy(() => import("@/features/games/dragon-tiger/DragonTigerPage"));
const AndarBaharPage = lazy(() => import("@/features/games/andar-bahar/AndarBaharPage"));
const CarRoulettePage = lazy(() => import("@/features/games/car-roulette/CarRoulettePage"));
const ZooRoulettePage = lazy(() => import("@/features/games/zoo-roulette/ZooRoulettePage"));
const NumberRoulettePage = lazy(() => import("@/features/games/number-roulette/NumberRoulettePage"));

export function AppRouter() {
  return (
    <HashRouter>
      <Suspense fallback={<PageLoader fullscreen />}>
        <Routes>
          <Route element={<GuestOnly />}>
            <Route element={<AuthLayout />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/register/verify-otp" element={<OtpVerifyPage flow="register" />} />
              <Route path="/forgot-password/verify-otp" element={<OtpVerifyPage flow="forgotPassword" />} />
              <Route path="/login/code" element={<CodeLoginPage />} />
              <Route path="/login/verify-otp" element={<OtpVerifyPage flow="login" />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
            </Route>
          </Route>

          <Route element={<AppShell />}>
            <Route
              path="/"
              element={
                <Suspense fallback={<PageLoader />}>
                  <HomePage />
                </Suspense>
              }
            />
            {/* The exchange's casino lists: open to visitors, like the lobby (a tile leads to log in). */}
            <Route
              element={
                <Suspense fallback={<PageLoader />}>
                  <Outlet />
                </Suspense>
              }
            >
              <Route path="/casino-list" element={<CasinoListPage />} />
              <Route path="/game-list/:kind" element={<GameListPage />} />
            </Route>
            <Route
              element={
                <Suspense fallback={<PageLoader />}>
                  <Outlet />
                </Suspense>
              }
            >
              {/* Sports: open to everyone. Guests watch with a view-only pass; a bet needs a real account. */}
              <Route path="/sports" element={<SportsPage />} />
              <Route path="/sports/:fixtureId" element={<SportsFixturePage />} />
              {/* Any session (a real account or a demo). */}
              <Route element={<RequireAuth />}>
                  <Route path="/stake-buttons" element={<StakeButtonsPage />} />
                  <Route path="/game-history" element={<GameHistoryPage />} />
                  <Route path="/coming-soon" element={<ComingSoonPage />} />
              </Route>
              {/* Real money and real accounts: a demo is sent to sign up. */}
              <Route element={<RequireAuth />}>
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/edit-profile" element={<EditProfilePage />} />
                  <Route path="/wallet" element={<WalletPage />} />
                  <Route path="/wallet/fund-req" element={<DepositPage />} />
                  <Route path="/wallet/withdraw-req" element={<WithdrawPage />} />
                  <Route path="/transactions" element={<TransactionsPage />} />
                  <Route path="/wallet-history/:id" element={<WalletHistoryPage />} />
                  <Route path="/promotion" element={<PromotionsPage />} />
                  <Route path="/paymentStatus" element={<PaymentStatusPage />} />
                  <Route path="/fantasy" element={<FantasyPage />} />
                  <Route path="/fantasy/contest/:contestId" element={<FantasyContestPage />} />
                  <Route path="/fantasy/:fixtureId" element={<FantasyFixturePage />} />
                  <Route path="/fantasy/:fixtureId/team" element={<FantasyTeamPage />} />
                  <Route path="/fantasy/:fixtureId/team/:teamId" element={<FantasyTeamPage />} />
              </Route>
              {/* Games: signed-in players only. */}
              <Route element={<RequireAuth />}>
                <Route element={<FitGame />}>
                  <Route path="/lottery/win-go" element={<WinGoPage />} />
                  <Route path="/lottery/k3" element={<K3Page />} />
                  <Route path="/lottery/5D" element={<FiveDPage />} />
                  <Route path="/lottery/aviator" element={<AviatorPage />} />
                  <Route path="/roulette" element={<NumberRoulettePage />} />
                  <Route path="/roulette/carroulette" element={<CarRoulettePage />} />
                  <Route path="/roulette/zooroulette" element={<ZooRoulettePage />} />
                  <Route path="/mini-games/dragonTiger" element={<DragonTigerPage />} />
                  {/* The old Mines (it sent the outcome with the bet) is retired. */}
                  <Route path="/mini-games/mines" element={<Navigate to="/arcade/mines" replace />} />
                  <Route path="/mini-games/plinko" element={<PlinkoPage />} />
                  <Route path="/mini-games/lines" element={<LinesPage />} />
                  <Route path="/mini-games/hilo" element={<HiloPage />} />
                  <Route path="/crash/:game" element={<CrashPage />} />
                  <Route path="/tables/:game" element={<TablePage />} />
                  <Route path="/deal" element={<BankersDealPage />} />
                  <Route path="/mini-games/goal" element={<GoalPage />} />
                  <Route path="/arcade/:game" element={<ArcadePage />} />
                  <Route path="/board/snakes" element={<SnakesLivePage />} />
                  <Route path="/board/ludo" element={<LudoLivePage />} />
                  <Route path="/board/rummy" element={<RummyLivePage />} />
                  <Route path="/board/teenpatti" element={<TeenPattiLivePage />} />
                  <Route path="/board/clash" element={<ClashLivePage />} />
                  <Route path="/board/poker" element={<PokerPage />} />
                  <Route path="/board/chemmy" element={<ChemmyPage />} />
                  <Route path="/board/callbreak" element={<CallBreakPage />} />
                  <Route path="/board/rummytour" element={<RummyTourPage />} />
                  <Route path="/board/blackjack" element={<BlackjackTablePage />} />
                  <Route path="/board/carrom" element={<CarromPage />} />
                  <Route path="/dealer/:game" element={<DealerTablePage />} />
                  <Route path="/cards/:game" element={<CardGameRoute />} />
                  <Route path="/mini-games/7upsandDown" element={<Navigate to="/tables/sevenupdown" replace />} />
                  <Route path="/mini-games/andar-bahar" element={<AndarBaharPage />} />
                </Route>
              </Route>
            </Route>
          </Route>

          {/* Unknown links go to the lobby. */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </HashRouter>
  );
}
