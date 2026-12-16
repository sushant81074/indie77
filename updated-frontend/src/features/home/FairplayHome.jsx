import { useMemo, useState } from "react";
import { ChevronRight, Lock, Radio, Trophy } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { Notice } from "@/app/layout/exchange/ExchangeTopbar";
import { SkinTile } from "@/app/layout/skins/parts";
import { gameCategories } from "@/config/catalog";
import { exchangeSportName, sportTabCodes } from "@/config/exchange-nav";
import { useGameArt } from "@/config/game-art";
import { usePopularGames } from "@/features/games/shared/popular";
import { useHomeSports } from "@/features/sports/HomeSports";
import { marketFlag, priceText } from "@/features/sports/labels";
import { outcomesOf } from "@/features/sports/parts";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { Skeleton } from "@/ui/skeleton";
import { guestTo } from "@/app/routes/open-paths";
import { BannerSlot } from "@/features/home/SiteBanners";

// The Fairplay home (brand layout "fairplay"), as the reference exchange's: the notice line, a row
// of banners, the INPLAY bar with its DEPOSIT and WITHDRAW pills, an orange card per sport with
// white match rows and six back / lay prices, the Live Cards and Live Casino panels of glowing
// pills, then each genre of games.

const two = (n) => String(n).padStart(2, "0");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "08 Dec 14:30". */
const when = (iso) => {
  const d = new Date(iso);
  return `${two(d.getDate())} ${MONTHS[d.getMonth()]} ${two(d.getHours())}:${two(d.getMinutes())}`;
};

function Banners() {
  const games = usePopularGames(3).map(({ game }) => game);
  const art = useGameArt();
  const isAuthenticated = useIsAuthenticated();
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      {games.map((game, i) => (
        <Link key={game.id} to={guestTo(game.path, isAuthenticated)} className={cn("relative block aspect-[16/7] overflow-hidden rounded-[10px]", i > 0 && "max-sm:hidden")}>
          <img src={art(game)} alt={game.name} className="size-full object-cover transition-transform duration-500 hover:scale-105" />
        </Link>
      ))}
    </div>
  );
}

const GRADIENT_PILL = "inline-flex h-7 items-center rounded-[40px] px-4 text-[11px] font-bold uppercase text-white shadow-[0_2px_6px_rgba(0,0,0,.35)] hover:brightness-110";

function InplayBar() {
  const isAuthenticated = useIsAuthenticated();
  return (
    <div className="flex h-11 items-center gap-2 rounded-[10px] bg-sk-tab px-3 text-sk-tab-fg">
      <Radio className="size-4 text-primary" />
      <h2 className="flex-1 text-sm font-bold uppercase tracking-wide">Inplay</h2>
      <Link to={guestTo("/wallet/fund-req", isAuthenticated)} className={cn(GRADIENT_PILL, "bg-gradient-to-b from-[#1bd600] to-[#0a4b00]")}>
        Deposit
      </Link>
      <Link to={guestTo("/wallet/withdraw-req", isAuthenticated)} className={cn(GRADIENT_PILL, "bg-gradient-to-b from-[#ff2e2e] to-[#530202]")}>
        Withdraw
      </Link>
    </div>
  );
}

/** One match: the name, its start in orange and the stake limits, then back and lay on 1, X and 2. */
function MatchRow({ fixture }) {
  const navigate = useNavigate();
  const market = fixture.headline;
  const flag = marketFlag(market);
  const virtual = fixture.sport === "VCRICKET";
  return (
    <article className="relative flex flex-col gap-1.5 border-b border-sk-line bg-sk-row px-3 py-2 text-sk-row-fg last:border-b-0 md:h-[71px] md:flex-row md:items-center md:gap-3 md:py-0">
      <Link to={`/sports/${fixture.id}`} className="min-w-0 flex-1 after:absolute after:inset-0">
        <span className="flex items-center gap-1.5 truncate text-sm font-bold">
          {fixture.inPlay && <span className="size-2 shrink-0 animate-pulse rounded-full bg-sk-go" title="In play" />}
          <span className="truncate">
            {fixture.home} v {fixture.away}
          </span>
        </span>
        <span className="block truncate text-xs font-bold text-primary">{fixture.inPlay ? "In play" : when(fixture.startTime)}</span>
        {fixture.stake && (
          <span className="block truncate text-[11px] text-sk-muted">
            Min : {fixture.stake.min.toLocaleString("en-IN")} Max : {fixture.stake.max.toLocaleString("en-IN")}
          </span>
        )}
      </Link>
      <div className="relative z-10 grid shrink-0 grid-cols-6 gap-1 md:w-[330px]">
        {outcomesOf(fixture).flatMap(([code, selection, name]) =>
          ["BACK", "LAY"].map((side) => {
            const price = selection && !(virtual && side === "LAY") ? (side === "BACK" ? selection.back : selection.lay) : null;
            const off = !price || Boolean(flag);
            return (
              <button
                key={code + side}
                type="button"
                disabled={off}
                aria-label={`${side === "BACK" ? "Back" : "Lay"} ${name}${price ? ` at ${priceText(price)}` : ""}`}
                onClick={() => navigate(`/sports/${fixture.id}`, { state: { pick: { marketId: market.id, side, selectionId: selection.id, price } } })}
                className={cn("flex h-[30px] items-center justify-center rounded-[6.4px] text-xs font-bold tabular-nums text-black enabled:hover:brightness-95 disabled:opacity-70", side === "BACK" ? "bg-back" : "bg-lay")}
              >
                {flag ? <Lock className="size-3" /> : price ? priceText(price) : "-"}
              </button>
            );
          }),
        )}
      </div>
    </article>
  );
}

/** A sport's card: the orange header with its + LIVE / + VIRTUAL switches, then its matches. */
function SportCard({ code, fixtures }) {
  const [live, setLive] = useState(false);
  const [virtualOnly, setVirtualOnly] = useState(false);
  let matches = fixtures;
  if (live) matches = matches.filter((f) => f.inPlay);
  if (virtualOnly) matches = matches.filter((f) => f.sport === "VCRICKET");
  const switchCls = (on) => cn("rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase", on ? "border-white bg-white text-primary" : "border-white/80 text-white hover:bg-white/15");
  return (
    <section className="overflow-hidden rounded-[10px]">
      <header className="flex h-10 items-center gap-2 bg-primary px-3 text-primary-foreground">
        <h2 className="flex-1 truncate text-sm font-bold uppercase">{exchangeSportName(code)}</h2>
        <button type="button" onClick={() => setLive((v) => !v)} className={switchCls(live)}>
          + Live
        </button>
        {code === "CRICKET" && (
          <button type="button" onClick={() => setVirtualOnly((v) => !v)} className={switchCls(virtualOnly)}>
            + Virtual
          </button>
        )}
      </header>
      <div className="hidden grid-cols-[1fr_330px] gap-3 bg-sk-row px-3 py-1 text-[11px] font-bold text-sk-muted md:grid">
        <span />
        <span className="grid grid-cols-3 text-center">
          <span>1</span>
          <span>X</span>
          <span>2</span>
        </span>
      </div>
      {matches.length === 0 ? (
        <p className="bg-sk-row px-3 py-5 text-center text-sm text-sk-muted">No matches.</p>
      ) : (
        matches.slice(0, 8).map((f) => <MatchRow key={f.id} fixture={f} />)
      )}
      {matches.length > 8 && (
        <Link to={`/sports?sport=${code}`} className="flex items-center justify-center gap-1 bg-sk-row py-2 text-xs font-bold text-primary hover:underline">
          All {matches.length} matches <ChevronRight className="size-3.5" />
        </Link>
      )}
    </section>
  );
}

function SportCards({ sports }) {
  const groups = useMemo(() => {
    const bySport = {};
    for (const f of sports.fixtures ?? []) {
      // Virtual cricket sits in the cricket card, behind its + VIRTUAL switch.
      const code = f.sport === "VCRICKET" ? "CRICKET" : f.sport;
      (bySport[code] ??= []).push(f);
    }
    const order = (code) => (sportTabCodes.indexOf(code) + 1 || 999);
    return Object.entries(bySport)
      .sort(([a], [b]) => order(a) - order(b))
      .map(([code, list]) => [code, list.sort((a, b) => Number(b.inPlay) - Number(a.inPlay) || new Date(a.startTime) - new Date(b.startTime))]);
  }, [sports.fixtures]);

  if (sports.off) return null;
  if (!sports.isAuthenticated) {
    return (
      <Link to="/login" className="flex items-center gap-3 rounded-[10px] bg-sk-row p-4 text-sk-row-fg hover:brightness-[.98]">
        <Trophy className="size-6 shrink-0 text-primary" />
        <span className="min-w-0 flex-1">
          <span className="block font-bold">Live and upcoming matches</span>
          <span className="block text-sm text-sk-muted">Log in to see back and lay prices on cricket, football, tennis and more.</span>
        </span>
        <ChevronRight className="size-5 shrink-0" />
      </Link>
    );
  }
  if (!sports.fixtures) return <Skeleton className="h-40 rounded-[10px]" />;
  if (groups.length === 0) return <p className="rounded-[10px] bg-sk-row px-3 py-6 text-center text-sm text-sk-muted">No matches right now.</p>;
  return groups.map(([code, list]) => <SportCard key={code} code={code} fixtures={list} />);
}

/** "Live Cards" / "Live Casino": glowing pills, one per game. `tone` picks the pill's edge. */
function PillPanel({ title, games, tone, more }) {
  const isAuthenticated = useIsAuthenticated();
  if (games.length === 0) return null;
  const edge = tone === "blue" ? "from-[#2f7bff] to-[#ff2fd2] shadow-[0_0_12px_rgba(120,90,255,.55)]" : "from-[#ffb22f] to-[#ff2f2f] shadow-[0_0_12px_rgba(255,110,40,.5)]";
  return (
    <section className="rounded-2xl border border-sk-line bg-sk-panel p-3 night:border-[#474747] night:bg-[rgba(23,13,31,.5)]">
      <header className="mb-3 flex items-center">
        <h2 className="flex-1 text-base font-bold">{title}</h2>
        <Link to={more} className="flex items-center gap-0.5 text-xs font-bold text-primary hover:underline">
          View all <ChevronRight className="size-3.5" />
        </Link>
      </header>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {games.map((game) => (
          <Link key={game.id} to={guestTo(game.path, isAuthenticated)} className={cn("block rounded-full bg-gradient-to-r p-[1.5px] transition-transform hover:scale-[1.03]", edge)}>
            <span className="flex h-[46px] items-center justify-center truncate rounded-full bg-white px-3 text-center text-xs font-bold uppercase tracking-wide text-[#130c2d] night:bg-[#130c2d] night:text-white">{game.name}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

const byId = (id) => gameCategories.find((c) => c.id === id)?.games ?? [];

export default function FairplayHome() {
  const sports = useHomeSports();
  return (
    <div className="space-y-3">
      <Notice className="rounded-full bg-sk-tab px-4 py-1.5 font-sans text-xs text-primary" />
      <BannerSlot className="h-[140px] sm:h-[200px] md:h-[260px]">
        <Banners />
      </BannerSlot>
      <InplayBar />
      <SportCards sports={sports} />
      <PillPanel title="Live Cards" games={byId("classiccards").slice(0, 12)} tone="blue" more="/casino-list?cat=classiccards" />
      <PillPanel title="Live Casino" games={[...byId("tables"), ...byId("roulette")].slice(0, 12)} tone="orange" more="/casino-list?cat=tables" />
      {gameCategories
        .filter((category) => category.games.length > 0)
        .map((category) => (
          <section key={category.id} className="overflow-hidden rounded-[10px] bg-sk-row/0">
            <header className="mb-2 flex items-center gap-2">
              <h2 className="w-fit flex-1 text-base font-bold">
                <span className="border-b-2 border-primary pb-0.5">{category.title}</span>
              </h2>
              <Link to={`/casino-list?cat=${category.id}`} className="flex items-center gap-0.5 text-xs font-bold text-primary hover:underline">
                All {category.games.length} <ChevronRight className="size-3.5" />
              </Link>
            </header>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
              {category.games.slice(0, 12).map((game) => (
                <SkinTile key={game.id} game={game} className="aspect-video rounded-[10px] bg-sk-tab" />
              ))}
            </div>
          </section>
        ))}
    </div>
  );
}
