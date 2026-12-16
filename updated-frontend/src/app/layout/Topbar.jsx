import { ArrowLeft, Loader2, Menu, Music, Plus, Volume2, VolumeX } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { BalancePill } from "@/app/layout/BalancePill";
import { UserMenu } from "@/app/layout/UserMenu";
import { resolveRouteTitle, topLevelPaths } from "@/config/navigation";
import { useSignupOpen } from "@/config/site";
import { isGameRoute } from "@/features/games/shared/exit-guard";
import { useLeaveGame } from "@/features/games/shared/use-leave-game";
import { GameSearch } from "@/features/home/GameSearch";
import { useIsAuthenticated } from "@/stores/session-store";
import { useSoundStore } from "@/stores/sound-store";
import { Button } from "@/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/popover";
import { Switch } from "@/ui/switch";
import { LogoMark } from "@/ui/logo-mark";

export function Topbar({ onOpenNav }) {
  const navigate = useNavigate();
  const signupOpen = useSignupOpen();
  const { pathname } = useLocation();
  const isAuthenticated = useIsAuthenticated();
  const inGame = isGameRoute(pathname);
  const showBack = !topLevelPaths.includes(pathname) && !inGame;
  // In a game, back goes to the lobby after settling open bets (cancel a bet
  // whose round hasn't started, cash out a crash bet in the air).
  const { leave, leaving } = useLeaveGame();
  const title = resolveRouteTitle(pathname);
  const { soundOn, musicOn, toggleSound, toggleMusic } = useSoundStore();
  const anyOn = soundOn || musicOn;

  return (
    <header className="sticky top-0 z-30 flex h-[var(--shell-topbar-height)] items-center gap-2 border-b bg-background/75 px-3 backdrop-blur-xl sm:gap-3 sm:px-4 lg:px-8">
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={onOpenNav}
        aria-label="Open navigation"
      >
        <Menu className="size-5" />
      </Button>
      {inGame && (
        <Button
          variant="ghost"
          size="icon"
          onClick={leave}
          disabled={leaving}
          aria-label="Back to the lobby"
          title="Back to the lobby"
          className="size-9 shrink-0"
        >
          {leaving ? <Loader2 className="size-[18px] animate-spin" /> : <ArrowLeft className="size-[18px]" />}
        </Button>
      )}
      <Link to="/" className="hidden sm:block lg:hidden">
        <LogoMark size="sm" />
      </Link>

      <div className="hidden min-w-0 items-center gap-2 sm:flex">
        {showBack && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="size-9"
          >
            <ArrowLeft className="size-[18px]" />
          </Button>
        )}
        <h1 className="truncate text-xl font-semibold">{title}</h1>
      </div>

      <div className="ml-auto flex min-w-0 items-center gap-1 sm:gap-3">
        <GameSearch />
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Sound and music" title="Sound and music" className="size-9 sm:size-10">
              {anyOn ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-64 space-y-1 p-2">
            <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-accent">
              <Volume2 className="size-4 text-muted-foreground" />
              <span className="flex-1 text-sm font-medium">Game sounds</span>
              <Switch checked={soundOn} onCheckedChange={toggleSound} aria-label="Game sounds" />
            </label>
            <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-accent">
              <Music className="size-4 text-muted-foreground" />
              <span className="flex-1 text-sm font-medium">Background music</span>
              <Switch checked={musicOn} onCheckedChange={toggleMusic} aria-label="Background music" />
            </label>
          </PopoverContent>
        </Popover>
        {isAuthenticated ? (
          <>
            <BalancePill />
            <Button onClick={() => navigate("/wallet/fund-req")} className="h-10 rounded-xl px-3 sm:h-11 sm:px-4" aria-label="Deposit">
              <Plus /> <span className="hidden sm:inline">Deposit</span>
            </Button>
            <UserMenu />
          </>
        ) : (
          <>
            <Button variant="outline" onClick={() => navigate("/login")}>
              Log in
            </Button>
            {signupOpen && <Button onClick={() => navigate("/register")}>Register</Button>}
          </>
        )}
      </div>
    </header>
  );
}
