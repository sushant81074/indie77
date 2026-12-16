import { useState } from "react";
import { BarChart3, CalendarClock, ChevronDown, ChevronRight, ChevronUp, Clock, Radio, ScrollText, Search, Star, Trophy } from "lucide-react";
import { Link } from "react-router-dom";

import { useSkin } from "@/config/brand";
import { exchangeSportName } from "@/config/exchange-nav";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/ui/skeleton";

import { SportIcon } from "../HomeSports";
import { ConnectionNote, MyBets } from "../SportsPage";
import { hasScore } from "../labels";
import { useLobby } from "../use-sports";
import { bookOf } from "./book";
import { CasinoSlip, DockedSlip, Price, SlipSheet } from "./book-parts";
import { VIEWS, WINDOWS, byDay, clock, dayLabel, hasDraw, useBookFilters } from "./book-data";

// The casino skins' sports list, drawn as the reference site's sportsbook (kinds in ./book.js).
// Prices are each outcome's Back price; tapping one puts it on the slip.

const sportLabel = (code) => exchangeSportName(code);
const VIEW_ICON = { top: Trophy, upcoming: Clock, inplay: Radio };
const matchesQuery = (f, q) => !q || `${f.home} ${f.away} ${f.competition ?? ""}`.toLowerCase().includes(q.toLowerCase());

/** One side's score: "184/6 (20.0)", the overs given up on narrow phones so the team names stay readable (books marked `slim`). */
function Score({ text }) {
  const [, runs, overs] = /^(\S+)( \(.*\))$/.exec(String(text)) ?? [null, text, ""];
  return (
    <b className="shrink-0 whitespace-nowrap text-sk-ink">
      {runs}
      {overs && <span className="hidden min-[440px]:inline">{overs}</span>}
    </b>
  );
}

/** The score while in play ("2 - 1"), else nothing. */
const scoreOf = (f) => (f.inPlay && hasScore(f.scoreboard) ? [f.scoreboard.home ?? "", f.scoreboard.away ?? ""] : null);

function Empty({ text = "No matches here right now." }) {
  return <p className="rounded-md bg-sk-panel px-4 py-10 text-center text-sm text-sk-sub">{text}</p>;
}

/** The player's bets, in the skin's panel. */
function BetsPanel({ book }) {
  return (
    <section className={cn("overflow-hidden bg-sk-panel", book.card)}>
      <h1 className="flex h-11 items-center px-4 text-base font-semibold text-foreground">My Bets</h1>
      <MyBets emptyText="Your sports bets appear here." />
    </section>
  );
}

/* ---------- kind "a" and "table" ---------- */

function Toolbar({ f, q, setQ, book }) {
  return (
    <div className={cn("flex h-12 items-stretch overflow-x-auto bg-sk-panel [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", book.card)}>
      <label className="hidden w-[245px] shrink-0 items-center gap-2 border-r border-sk-line px-4 text-sk-sub md:flex">
        <Search className="size-4 shrink-0" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Event" className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-sk-sub" />
      </label>
      <nav aria-label="Sports views" className="flex items-stretch px-2">
        {VIEWS.map((v) => {
          const Icon = VIEW_ICON[v.key];
          const open = f.view === v.key;
          return (
            <button key={v.key} type="button" onClick={() => f.set({ view: v.key, comp: null })} className={cn("relative flex shrink-0 items-center gap-2 px-4 text-sm transition-colors", open ? "text-foreground" : "text-sk-sub hover:text-foreground")}>
              {v.key === "inplay" ? <span className="size-2 rounded-full bg-[#e3292f]" /> : <Icon className="size-4" />}
              {v.label}
              {open && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-primary" />}
            </button>
          );
        })}
        <Link to="/sports?tab=bets" className="flex shrink-0 items-center gap-2 px-4 text-sm text-sk-sub hover:text-foreground">
          <ScrollText className="size-4" /> My Bets
        </Link>
      </nav>
    </div>
  );
}

/** The left column: time filter, top leagues, sports. `table`: goldenbet's titled panels. */
function LeftColumn({ f, book }) {
  const table = book.kind === "table";
  const title = (text) => (table ? <h3 className="mb-2 border-l-[3px] border-primary pl-2 text-sm font-semibold text-foreground">{text}</h3> : <h3 className="mb-3 text-base font-semibold text-foreground">{text}</h3>);
  const row = "flex h-10 w-full items-center gap-2.5 border-l-[3px] border-transparent px-3 text-left text-[13px] text-foreground/90 transition-colors hover:bg-sk-head";
  return (
    <aside className="hidden w-[245px] shrink-0 space-y-3 lg:block">
      <div className={cn("bg-sk-panel p-3", book.card)}>
        {title("Time Filters")}
        <div className="flex gap-1.5">
          {WINDOWS.map((w) => (
            <button key={w.key} type="button" onClick={() => f.set({ h: w.key })} className={cn("h-8 flex-1 text-xs font-semibold transition-colors", book.pill, f.hours === w.key ? "bg-primary text-primary-foreground" : "bg-sk-btn text-sk-btn-fg hover:brightness-125")}>
              {w.label}
            </button>
          ))}
        </div>
      </div>
      <div className={cn("overflow-hidden bg-sk-panel", book.card)}>
        <p className={cn(row, "pointer-events-none border-primary bg-sk-head font-semibold")}>
          <Trophy className="size-4 text-sk-ink" /> <span className="flex-1">Top Leagues</span> <span className="text-xs text-sk-sub">{f.total}</span>
        </p>
        {f.comps.slice(0, 10).map((c) => (
          <button key={c.key} type="button" onClick={() => f.set({ comp: f.comp === c.key ? null : c.key })} className={cn(row, f.comp === c.key && "border-primary bg-sk-head")}>
            <SportIcon code={c.sport} className="size-4 shrink-0 text-sk-sub" />
            <span className="min-w-0 flex-1 truncate">{c.name}</span>
            <span className="text-xs text-sk-sub">{c.count}</span>
          </button>
        ))}
      </div>
      <div className={cn("overflow-hidden bg-sk-panel", book.card)}>
        {f.sports.map((code) => (
          <button key={code} type="button" onClick={() => f.set({ sport: code, comp: null })} className={cn(row, !f.comp && f.sport === code && "border-primary bg-sk-head")}>
            <SportIcon code={code} className="size-4 shrink-0" />
            <span className="flex-1 truncate">{sportLabel(code)}</span>
            <span className="text-xs text-sk-sub">{f.sportCounts[code]}</span>
          </button>
        ))}
      </div>
    </aside>
  );
}

function SportTabs({ f, book }) {
  return (
    <nav aria-label="Sports" className={cn("flex h-12 items-stretch gap-1 overflow-x-auto bg-sk-panel px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", book.card)}>
      {f.sports.map((code) => {
        const open = !f.comp && f.sport === code;
        return (
          <button key={code} type="button" onClick={() => f.set({ sport: code, comp: null })} className={cn("relative flex shrink-0 items-center gap-2 px-3 text-sm transition-colors", open ? "font-semibold text-foreground" : "text-sk-sub hover:text-foreground")}>
            <SportIcon code={code} className="size-[18px]" />
            {sportLabel(code)}
            <span className="text-xs text-sk-ink">{f.sportCounts[code]}</span>
            {open && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary" />}
          </button>
        );
      })}
    </nav>
  );
}

/** A row's prices: 1 X 2 (or 1 2). */
function Prices({ fixture, book, draw, className, box }) {
  return (
    <div className={cn("grid shrink-0 gap-1.5", draw ? "grid-cols-3" : "grid-cols-2", className)}>
      {(draw ? ["1", "X", "2"] : ["1", "2"]).map((code) => (
        <Price key={code} fixture={fixture} code={code} className={cn("h-8 bg-sk-btn text-[13px] font-semibold text-sk-btn-fg", book.pill, box)} />
      ))}
    </div>
  );
}

function MoreLink({ fixture, className }) {
  return (
    <Link to={`/sports/${fixture.id}`} aria-label={`All markets of ${fixture.home} v ${fixture.away}`} className={cn("flex shrink-0 items-center justify-center text-xs text-sk-sub underline hover:text-foreground", className)}>
      +<ChevronRight className="size-3.5" />
    </Link>
  );
}

function League({ league, book }) {
  const [open, setOpen] = useState(true);
  const draw = league.matches.some(hasDraw);
  // Slim rows give the team names more room on narrow phones.
  const width = book.slim ? cn(draw ? "w-[156px]" : "w-[128px]", "min-[440px]:w-[168px] sm:w-[204px]") : "w-[168px] sm:w-[204px]";
  const cols = (
    <span className={cn("grid shrink-0 gap-1.5 text-center text-xs text-sk-sub", width, draw ? "grid-cols-3" : "grid-cols-2")}>
      {(draw ? ["1", "X", "2"] : ["1", "2"]).map((c) => (
        <span key={c}>{c}</span>
      ))}
    </span>
  );
  return (
    <section className="space-y-1">
      <header className={cn("flex h-11 items-center gap-3 bg-sk-panel px-4", book.row)}>
        <SportIcon code={league.sport} className="size-4 text-sk-sub" />
        <h3 className="min-w-0 flex-1 truncate text-[15px] font-medium text-foreground">{league.name}</h3>
        <span className="hidden text-xs text-sk-sub sm:block">Match result</span>
        <button type="button" onClick={() => setOpen((v) => !v)} aria-label={open ? "Fold" : "Open"} className="flex size-7 items-center justify-center text-sk-sub hover:text-foreground">
          {open ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        </button>
      </header>
      {open &&
        byDay(league.matches).map((day) => (
          <div key={day.label} className="space-y-1">
            <div className={cn("flex h-8 items-center gap-3 bg-sk-panel/70 pl-3 pr-3 sm:pr-10", book.row)}>
              <span className={cn("flex-1 text-xs font-medium", day.label === "Live" ? "text-[#e3292f]" : "text-sk-ink")}>{day.label}</span>
              {cols}
            </div>
            {day.matches.map((f) => {
              const score = scoreOf(f);
              return (
                <div key={f.id} className={cn("flex min-h-[52px] items-center gap-3 bg-sk-head px-3 py-1.5", book.slim && "max-[439px]:gap-2", book.row)}>
                  <span className={cn("w-10 shrink-0 text-xs text-sk-sub", book.slim && "max-[439px]:w-8")}>{f.inPlay ? <span className="font-semibold text-[#e3292f]">Live</span> : clock(f.startTime)}</span>
                  <Link to={`/sports/${f.id}`} className="min-w-0 flex-1 text-[13px] leading-5 text-foreground hover:text-sk-ink">
                    <span className="flex justify-between gap-2">
                      <span className="truncate">{f.home}</span>
                      {score && (book.slim ? <Score text={score[0]} /> : <b className="text-sk-ink">{score[0]}</b>)}
                    </span>
                    <span className="flex justify-between gap-2">
                      <span className="truncate">{f.away}</span>
                      {score && (book.slim ? <Score text={score[1]} /> : <b className="text-sk-ink">{score[1]}</b>)}
                    </span>
                  </Link>
                  <Prices fixture={f} book={book} draw={draw} className={cn(width, book.slim && "shrink-0")} />
                  <MoreLink fixture={f} className="hidden w-7 sm:flex" />
                </div>
              );
            })}
          </div>
        ))}
    </section>
  );
}

/** goldenbet's table: a sport bar with the column heads, then flat rows (league in the brand colour over "Home - Away"). */
function Table({ f, book }) {
  const draw = f.shown.some(hasDraw);
  return (
    <section className={cn("overflow-hidden bg-sk-panel", book.card)}>
      <header className="flex h-12 items-center gap-3 bg-sk-head px-4">
        <SportIcon code={f.sport} className="size-5 text-sk-ink" />
        <h3 className="flex-1 text-sm font-semibold text-foreground">{f.sport ? sportLabel(f.sport) : "Sports"}</h3>
        <span className="w-[168px] text-center text-xs text-sk-sub sm:w-[204px]">
          Match result
          <span className={cn("mt-0.5 grid", draw ? "grid-cols-3" : "grid-cols-2")}>
            {(draw ? ["1", "X", "2"] : ["1", "2"]).map((c) => (
              <span key={c}>{c}</span>
            ))}
          </span>
        </span>
        <span className="hidden w-8 sm:block" />
      </header>
      {f.shown.map((m, i) => (
        <div key={m.id} className={cn("flex min-h-[44px] items-center gap-3 px-3", i % 2 ? "bg-sk-head/70" : "bg-sk-head/40")}>
          <Star className="hidden size-4 shrink-0 text-sk-sub sm:block" />
          <span className="w-10 shrink-0 text-[10px] leading-3 text-sk-sub">
            {m.inPlay ? <span className="font-bold text-[#e3292f]">LIVE</span> : (
              <>
                {dayLabel(m.startTime).replace(/ \w+$/, (s) => s.slice(0, 4))}
                <br />
                {clock(m.startTime)}
              </>
            )}
          </span>
          <Link to={`/sports/${m.id}`} className="min-w-0 flex-1 leading-4">
            <span className="block truncate text-xs text-sk-ink">{m.competition}</span>
            <span className="block truncate text-xs text-foreground">
              {m.home} - {m.away}
            </span>
          </Link>
          <Prices fixture={m} book={book} draw={draw} className="w-[168px] sm:w-[204px]" box="h-9 bg-transparent font-medium text-foreground hover:bg-sk-btn" />
          <MoreLink fixture={m} className="hidden h-6 w-8 rounded bg-sk-frame no-underline sm:flex" />
        </div>
      ))}
    </section>
  );
}

function KindA({ f, book, q, setQ }) {
  const leagues = f.leagues.map((l) => ({ ...l, matches: l.matches.filter((m) => matchesQuery(m, q)) })).filter((l) => l.matches.length);
  return (
    <div className="space-y-3">
      <Toolbar f={f} q={q} setQ={setQ} book={book} />
      <div className="flex items-start gap-3">
        <LeftColumn f={f} book={book} />
        <div className="min-w-0 flex-1 space-y-3">
          {book.kind === "table" ? (
            f.shown.length ? <Table f={{ ...f, shown: f.shown.filter((m) => matchesQuery(m, q)) }} book={book} /> : <Empty />
          ) : (
            <>
              <SportTabs f={f} book={book} />
              {leagues.length ? leagues.map((l) => <League key={`${l.sport}|${l.name}`} league={l} book={book} />) : <Empty />}
            </>
          )}
        </div>
        <SlipColumn book={book} />
      </div>
    </div>
  );
}

function SlipColumn({ book, className }) {
  const props = { headClass: cn(book.slipHead, book.kind === "table" && "border-l-[3px] border-primary"), className: book.card };
  return (
    <>
      <aside className={cn("sticky top-[calc(var(--shell-topbar-height)+12px)] hidden w-[280px] shrink-0 xl:block", className)}>
        <CasinoSlip {...props} />
      </aside>
      <SlipSheet className="bg-sk-frame/80 backdrop-blur" {...props} />
    </>
  );
}

/* ---------- kind "b" (winstler platform) ---------- */

function SportsMenu({ f }) {
  const row = "flex h-10 w-full items-center gap-3 px-4 text-left text-sm text-foreground transition-colors hover:bg-sk-head";
  const live = f.view === "inplay";
  return (
    <aside className="hidden w-[220px] shrink-0 self-start rounded-md bg-sk-panel py-2 lg:block">
      <button type="button" onClick={() => f.set({ view: "top", comp: null })} className={cn(row, f.view === "top" && "bg-sk-head")}>
        <Trophy className="size-[18px] text-sk-sub" /> Sports
      </button>
      <button type="button" onClick={() => f.set({ view: "inplay", comp: null })} className={cn(row, live && "bg-sk-head")}>
        <Radio className="size-[18px] text-sk-sub" /> In-Play
      </button>
      <button type="button" onClick={() => f.set({ view: "upcoming", comp: null })} className={cn(row, f.view === "upcoming" && "bg-sk-head")}>
        <CalendarClock className="size-[18px] text-sk-sub" /> Schedule
      </button>
      <Link to="/sports?tab=bets" className={row}>
        <ScrollText className="size-[18px] text-sk-sub" /> My Bets
      </Link>
      <p className="mt-3 flex items-center justify-between px-4 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-sk-sub">
        Top sports <ChevronDown className="size-4" />
      </p>
      {f.sports.map((code) => (
        <button key={code} type="button" onClick={() => f.set({ sport: code, comp: null })} className={cn(row, !f.comp && f.sport === code && "bg-sk-head")}>
          <SportIcon code={code} className="size-[18px] text-sk-sub" />
          <span className="flex-1 truncate">{sportLabel(code)}</span>
          <span className="text-xs text-sk-sub">{f.sportCounts[code]}</span>
          <ChevronRight className="size-4 text-sk-sub" />
        </button>
      ))}
    </aside>
  );
}

/** The first match, large: names, the start (or score) and its prices. */
function Featured({ fixture }) {
  if (!fixture) return null;
  const draw = hasDraw(fixture);
  const score = scoreOf(fixture);
  return (
    <section className="relative overflow-hidden rounded-md bg-[radial-gradient(70%_120%_at_50%_0%,hsl(var(--primary)/.35),hsl(var(--sk-panel))_70%)] px-4 py-5 text-center">
      <p className="flex items-center justify-center gap-2 text-xs text-sk-sub">
        <SportIcon code={fixture.sport} className="size-3.5" /> {fixture.competition}
      </p>
      <Link to={`/sports/${fixture.id}`} className="mx-auto mt-3 grid max-w-xl grid-cols-[1fr_auto_1fr] items-center gap-4">
        <span className="truncate text-right text-base font-bold uppercase text-foreground">{fixture.home}</span>
        <span className="rounded-md bg-black/30 px-3 py-1.5 text-sm font-bold text-foreground">{score ? `${score[0]} : ${score[1]}` : fixture.inPlay ? "Live" : `${dayLabel(fixture.startTime)} · ${clock(fixture.startTime)}`}</span>
        <span className="truncate text-left text-base font-bold uppercase text-foreground">{fixture.away}</span>
      </Link>
      <div className={cn("mx-auto mt-4 grid max-w-md gap-2", draw ? "grid-cols-3" : "grid-cols-2")}>
        {(draw ? ["1", "X", "2"] : ["1", "2"]).map((code) => (
          <Price key={code} fixture={fixture} code={code} label={code} labelFirst className="h-10 justify-between rounded-md bg-sk-btn px-3 text-sm" labelClass="text-sk-sub" priceClass="font-bold text-foreground" />
        ))}
      </div>
    </section>
  );
}

function LeagueCard({ league }) {
  const [open, setOpen] = useState(true);
  const draw = league.matches.some(hasDraw);
  const codes = draw ? ["1", "X", "2"] : ["1", "2"];
  return (
    <section className="overflow-hidden rounded-md bg-sk-panel">
      <header className="flex h-9 items-center gap-2 px-3 text-xs text-sk-sub">
        <SportIcon code={league.sport} className="size-3.5" />
        <span className="min-w-0 flex-1 truncate">{league.name}</span>
        <span className={cn("hidden w-[220px] text-center sm:grid", draw ? "grid-cols-3" : "grid-cols-2")}>
          {codes.map((c) => (
            <span key={c}>{c}</span>
          ))}
        </span>
        <span className="hidden w-12 sm:block" />
        <button type="button" onClick={() => setOpen((v) => !v)} aria-label={open ? "Fold" : "Open"} className="flex size-6 items-center justify-center hover:text-foreground">
          {open ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        </button>
      </header>
      {open &&
        league.matches.map((f) => {
          const score = scoreOf(f);
          return (
            <div key={f.id} className="flex flex-wrap items-center gap-3 border-t border-sk-line px-3 py-2 sm:flex-nowrap">
              <span className="w-12 shrink-0 text-xs text-sk-sub">{f.inPlay ? "Live" : clock(f.startTime)}</span>
              <Link to={`/sports/${f.id}`} className="min-w-0 flex-1 text-[13px] leading-5">
                <span className="flex justify-between gap-2">
                  <span className={cn("truncate", f.inPlay ? "text-sk-ink" : "text-foreground")}>{f.home}</span>
                  {score && <span className="text-sk-ink">{score[0]}</span>}
                </span>
                <span className="flex justify-between gap-2">
                  <span className="truncate text-foreground">{f.away}</span>
                  {score && <span className="text-sk-ink">{score[1]}</span>}
                </span>
              </Link>
              <BarChart3 className="hidden size-4 shrink-0 text-sk-sub sm:block" />
              <div className={cn("grid w-full gap-1 sm:w-[220px]", draw ? "grid-cols-3" : "grid-cols-2")}>
                {codes.map((code) => (
                  <Price key={code} fixture={f} code={code} className="h-10 rounded bg-sk-btn text-sm font-bold text-foreground" />
                ))}
              </div>
              <Link to={`/sports/${f.id}`} className="hidden w-12 shrink-0 items-center justify-end gap-0.5 text-xs text-sk-sub hover:text-foreground sm:flex">
                More <ChevronRight className="size-3.5" />
              </Link>
            </div>
          );
        })}
    </section>
  );
}

function KindB({ f, book }) {
  const featured = f.shown[0];
  return (
    <div className="flex items-start gap-3">
      {book.menu !== false && <SportsMenu f={f} />}
      <div className="min-w-0 flex-1 space-y-4 pb-16">
        <nav aria-label="Sports" className={cn("-mx-1 flex gap-2 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", book.menu !== false && "lg:hidden")}>
          {f.sports.map((code) => (
            <button key={code} type="button" onClick={() => f.set({ sport: code, comp: null })} className={cn("flex h-9 shrink-0 items-center gap-2 rounded-full px-3 text-sm", f.sport === code ? "bg-primary text-primary-foreground" : "bg-sk-panel text-foreground")}>
              <SportIcon code={code} className="size-4" /> {sportLabel(code)} <span className="text-xs opacity-70">{f.sportCounts[code]}</span>
            </button>
          ))}
        </nav>
        <Featured fixture={featured} />
        {f.comps.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-xl font-bold text-foreground">Top leagues</h2>
            <div className="flex flex-wrap gap-2">
              {f.comps.slice(0, 8).map((c) => (
                <button key={c.key} type="button" onClick={() => f.set({ comp: f.comp === c.key ? null : c.key })} className={cn("flex h-9 items-center gap-2 rounded-full px-3 text-sm text-foreground", f.comp === c.key ? "bg-primary text-primary-foreground" : "bg-sk-panel hover:bg-sk-head")}>
                  <SportIcon code={c.sport} className="size-4 opacity-70" /> {c.name} <span className="text-xs opacity-70">{c.count}</span>
                </button>
              ))}
            </div>
          </section>
        )}
        <header className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-foreground">{f.view === "inplay" ? "In-Play" : f.view === "upcoming" ? "Schedule" : f.sport ? sportLabel(f.sport) : "Sports"}</h2>
        </header>
        {f.leagues.length ? f.leagues.map((l) => <LeagueCard key={`${l.sport}|${l.name}`} league={l} />) : <Empty />}
      </div>
      <DockedSlip book={book} />
    </div>
  );
}

/* ---------- kind "pm" (parimth) ---------- */

function KindPM({ f, book }) {
  const draw = (l) => l.matches.some(hasDraw);
  return (
    <div className="space-y-3">
      <SlipSheet className="bg-sk-frame/80 backdrop-blur" headClass={book.slipHead} />
      <p className="flex gap-4 text-xs font-semibold uppercase tracking-wide">
        {[
          ["top", "Lobby"],
          ["inplay", "Live"],
          ["upcoming", "Prematch"],
        ].map(([key, label]) => (
          <button key={key} type="button" onClick={() => f.set({ view: key, comp: null })} className={f.view === key ? "text-sk-ink" : "text-sk-sub hover:text-foreground"}>
            {label}
          </button>
        ))}
      </p>
      <nav aria-label="Sports" className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {f.sports.map((code) => {
          const open = !f.comp && f.sport === code;
          return (
            <button key={code} type="button" onClick={() => f.set({ sport: code, comp: null })} className={cn("flex w-[72px] shrink-0 flex-col items-center gap-1.5 border-b-2 pb-2 pt-1 text-xs font-medium", open ? "border-primary text-foreground" : "border-transparent text-foreground/80 hover:text-foreground")}>
              <SportIcon code={code} className="size-[26px]" />
              <span className="w-full truncate text-center">{sportLabel(code)}</span>
            </button>
          );
        })}
      </nav>
      <div className="flex flex-wrap gap-2">
        {WINDOWS.map((w) => (
          <button key={w.key} type="button" onClick={() => f.set({ h: w.key })} className={cn("h-[26px] rounded px-3 text-sm", f.hours === w.key ? "bg-primary/10 text-foreground" : "bg-sk-panel text-sk-sub hover:text-foreground")}>
            {w.key ? w.label : "All"}
          </button>
        ))}
      </div>
      {f.leagues.length === 0 && <Empty />}
      {f.leagues.map((l) => (
        <section key={`${l.sport}|${l.name}`} className="space-y-0.5">
          <header className={cn("flex h-8 items-center gap-2 bg-sk-panel px-3 text-xs text-foreground/80", book.row)}>
            <SportIcon code={l.sport} className="size-3.5" /> {sportLabel(l.sport)}. {l.name}
          </header>
          {l.matches.map((m) => (
            <article key={m.id} className="space-y-2 bg-sk-panel px-2 pb-2 pt-1.5">
              <p className="flex items-center justify-between text-[10px] font-semibold uppercase text-sk-sub">
                {m.inPlay ? <span className="text-sk-alt">Live {m.scoreboard?.text ?? ""}</span> : `${dayLabel(m.startTime)}, ${clock(m.startTime)}`}
                <Link to={`/sports/${m.id}`} className="flex items-center hover:text-foreground">
                  More <ChevronRight className="size-3" />
                </Link>
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <Link to={`/sports/${m.id}`} className="min-w-0 flex-1 space-y-1 text-sm text-foreground/80 hover:text-foreground">
                  <span className="block truncate">{m.home}</span>
                  <span className="block truncate">{m.away}</span>
                </Link>
                <div className={cn("grid gap-1.5 sm:w-[58%]", draw(l) ? "grid-cols-3" : "grid-cols-2")}>
                  {(draw(l) ? ["1", "X", "2"] : ["1", "2"]).map((code) => (
                    <Price key={code} fixture={m} code={code} label={code} className={cn("h-12 flex-col gap-0 bg-sk-btn", book.pill)} priceClass="text-base font-medium text-sk-odds" labelClass="text-[10px] font-semibold uppercase text-sk-sub" />
                  ))}
                </div>
              </div>
            </article>
          ))}
        </section>
      ))}
    </div>
  );
}

/* ---------- kind "c" (jetsetspn) ---------- */

function KindC({ f, book, q, setQ }) {
  const sections = f.view === "top" ? [["Live", f.leagues.map((l) => ({ ...l, matches: l.matches.filter((m) => m.inPlay) }))], ["Prematch", f.leagues.map((l) => ({ ...l, matches: l.matches.filter((m) => !m.inPlay) }))]] : [[f.view === "inplay" ? "Live" : "Prematch", f.leagues]];
  const tab = (active) => cn("flex h-9 shrink-0 items-center rounded px-4 text-sm font-bold transition-colors", active ? "bg-primary text-primary-foreground" : "bg-sk-head text-foreground hover:brightness-125");
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <label className="hidden h-9 w-[230px] shrink-0 items-center gap-2 rounded-full bg-sk-panel px-3 text-sk-sub md:flex">
          <Search className="size-4" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Team Competition" className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-sk-sub" />
        </label>
        {[
          ["top", "Overview"],
          ["upcoming", "Prematch"],
          ["inplay", "Live"],
        ].map(([key, label]) => (
          <button key={key} type="button" onClick={() => f.set({ view: key, comp: null })} className={tab(f.view === key)}>
            {label}
          </button>
        ))}
        <Link to="/sports?tab=bets" className={tab(false)}>
          My Bets
        </Link>
      </div>
      <div className="flex items-start gap-3">
        <aside className="hidden w-[230px] shrink-0 space-y-2 rounded-lg bg-sk-panel p-2 lg:block">
          <p className="flex items-center gap-2 px-1 text-sm font-bold text-foreground">
            Sports <span className="rounded bg-sk-btn px-1.5 text-xs text-sk-btn-fg">{f.total}</span>
          </p>
          <div className="flex rounded-full bg-sk-frame p-1">
            {WINDOWS.slice(0, 4).map((w) => (
              <button key={w.key} type="button" onClick={() => f.set({ h: w.key })} className={cn("h-7 flex-1 rounded-full text-xs", f.hours === w.key ? "bg-sk-head text-sk-ink" : "text-sk-sub hover:text-foreground")}>
                {w.label}
              </button>
            ))}
          </div>
          {f.sports.map((code) => (
            <button key={code} type="button" onClick={() => f.set({ sport: code, comp: null })} className={cn("flex h-9 w-full items-center gap-2.5 rounded px-2 text-left text-sm font-semibold text-foreground hover:bg-sk-head", !f.comp && f.sport === code && "bg-sk-head")}>
              <SportIcon code={code} className="size-4" />
              <span className="flex-1 truncate">{sportLabel(code)}</span>
              <span className="rounded bg-sk-btn px-1.5 text-xs text-sk-btn-fg">{f.sportCounts[code]}</span>
              <ChevronDown className="size-3.5 text-sk-sub" />
            </button>
          ))}
        </aside>
        <div className="min-w-0 flex-1 space-y-3">
          {sections.map(([title, leagues]) => {
            const list = leagues.map((l) => ({ ...l, matches: l.matches.filter((m) => matchesQuery(m, q)) })).filter((l) => l.matches.length);
            return (
              <section key={title} className="space-y-2 rounded-lg bg-sk-panel p-3">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
                  {title === "Live" ? <Radio className="size-5 text-[#e3292f]" /> : <CalendarClock className="size-5 text-sk-ink" />} {title}
                </h2>
                <div className="flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {f.sports.map((code) => (
                    <button key={code} type="button" onClick={() => f.set({ sport: code, comp: null })} className={cn("flex h-10 shrink-0 items-center gap-2 rounded bg-sk-head px-3 text-sm text-foreground", f.sport === code && "ring-1 ring-primary")}>
                      <SportIcon code={code} className="size-4" /> {sportLabel(code)}
                    </button>
                  ))}
                </div>
                {list.length === 0 ? (
                  <p className="py-6 text-center text-sm text-sk-sub">No matches here right now.</p>
                ) : (
                  list.map((l) => {
                    const draw = l.matches.some(hasDraw);
                    const codes = draw ? ["1", "X", "2"] : ["1", "2"];
                    return (
                      <div key={`${l.sport}|${l.name}`} className="space-y-1.5">
                        <div className="flex items-center gap-3 px-1 text-xs text-sk-sub">
                          <span className="flex-1 truncate font-semibold text-foreground">
                            {l.name} {title === "Live" && <span className="ml-1 inline-block size-1.5 rounded-full bg-[#e3292f] align-middle" />}
                          </span>
                          <span className={cn("grid w-[180px] text-center sm:w-[200px]", draw ? "grid-cols-3" : "grid-cols-2")}>
                            {codes.map((c) => (
                              <span key={c}>{c}</span>
                            ))}
                          </span>
                          <span className="w-10" />
                        </div>
                        {l.matches.map((m) => {
                          const score = scoreOf(m);
                          return (
                            <div key={m.id} className={cn("flex items-center gap-3 bg-sk-head px-3 py-2", book.row)}>
                              <span className="w-11 shrink-0 text-xs text-foreground">{m.inPlay ? "Live" : clock(m.startTime)}</span>
                              <Link to={`/sports/${m.id}`} className="min-w-0 flex-1 text-sm leading-5 text-foreground hover:text-sk-ink">
                                <span className="flex justify-between gap-2">
                                  <span className="truncate">{m.home}</span>
                                  {score && <b className="text-sk-ink">{score[0]}</b>}
                                </span>
                                <span className="flex justify-between gap-2">
                                  <span className="truncate">{m.away}</span>
                                  {score && <b className="text-sk-ink">{score[1]}</b>}
                                </span>
                              </Link>
                              <div className={cn("grid w-[180px] gap-1.5 sm:w-[200px]", draw ? "grid-cols-3" : "grid-cols-2")}>
                                {codes.map((code) => (
                                  <Price key={code} fixture={m} code={code} className={cn("h-9 bg-sk-btn text-[13px] text-foreground", book.pill)} />
                                ))}
                              </div>
                              <Link to={`/sports/${m.id}`} className="flex h-7 w-10 shrink-0 items-center justify-center rounded-full bg-sk-btn text-xs text-sk-btn-fg">
                                <ChevronDown className="size-3.5" />
                              </Link>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })
                )}
              </section>
            );
          })}
        </div>
        <SlipColumn book={book} />
      </div>
    </div>
  );
}

/** The casino skins' sports page. */
export function CasinoBook({ bets = false }) {
  const skin = useSkin();
  const book = bookOf(skin);
  const { fixtures } = useLobby(!bets);
  const f = useBookFilters(fixtures);
  const [q, setQ] = useState("");
  if (bets) return <BetsPanel book={book} />;
  if (f.loading)
    return (
      <div className="space-y-3">
        <ConnectionNote />
        <Skeleton className="h-12 rounded-md" />
        <Skeleton className="h-64 rounded-md" />
      </div>
    );
  const Kind = book.kind === "b" ? KindB : book.kind === "pm" ? KindPM : book.kind === "c" ? KindC : KindA;
  return (
    <div className="space-y-3">
      <ConnectionNote />
      <Kind f={f} book={book} q={q} setQ={setQ} />
    </div>
  );
}
