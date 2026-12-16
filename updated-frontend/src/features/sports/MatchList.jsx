import { Fragment } from "react";
import { ChevronRight, Trophy } from "lucide-react";
import { Link } from "react-router-dom";

import { useExchange } from "@/config/brand";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/ui/empty-state";
import { Skeleton } from "@/ui/skeleton";

import { SPORT_ORDER, sportName } from "./labels";
import { MatchRow } from "./parts";

const rank = (sport) => (SPORT_ORDER.includes(sport) ? SPORT_ORDER.indexOf(sport) : SPORT_ORDER.length);

/** The sports that have matches, in listing order, each with its matches (in-play first). */
export const bySport = (fixtures) =>
  [...new Set(fixtures.map((f) => f.sport))]
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
    .map((sport) => ({ sport, matches: fixtures.filter((f) => f.sport === sport) }));

/** The exchange layout's match table: "Game" and the 1 / X / 2 columns over rows of back and lay prices.
 *  `scroll` caps it on phones at three 83px cards (the reference exchange's home: the list scrolls
 *  inside its box, so the games show below it). */
export function MatchTable({ matches, title, more, scroll = false, groupBy = null }) {
  return (
    <section className="bg-card">
      {title && (
        <div className="panel-title">
          <span>{title}</span>
          {more}
        </div>
      )}
      <div className="hidden h-[33px] items-center border-b border-[#dee2e6] text-xs font-bold text-[#303030] md:flex">
        <span className="flex-1 pl-[15px]">Game</span>
        <span className="grid w-[37%] min-w-[330px] grid-cols-3 text-center">
          <span>1</span>
          <span>X</span>
          <span>2</span>
        </span>
      </div>
      <div className={cn(scroll && "max-md:max-h-[249px] max-md:overflow-y-auto")}>
        {matches.length === 0 && <p className="border-b border-border px-[15px] py-1.5 text-sm">No Record Found</p>}
        {matches.map((fixture, i) => {
          const group = groupBy?.(fixture);
          return (
            <Fragment key={fixture.id}>
              {/* "View by: Competitions": each competition's name over its matches. */}
              {groupBy && (i === 0 || groupBy(matches[i - 1]) !== group) && <p className="border-b border-[#c7c8ca] bg-[#e9e9e9] px-[15px] py-1 text-xs font-bold uppercase">{group}</p>}
              <MatchRow fixture={fixture} />
            </Fragment>
          );
        })}
      </div>
    </section>
  );
}

/**
 * Matches listed sport by sport, one line each with its prices. `perSport`
 * caps the lines of each sport (the dashboard) and links to the rest.
 */
export function MatchList({ fixtures, perSport, empty = "No matches right now" }) {
  const exchange = useExchange();
  if (!fixtures) {
    return (
      <div className="space-y-3">
        {[0, 1].map((i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
    );
  }
  if (fixtures.length === 0) return <EmptyState icon={Trophy} title={empty} description="Matches appear here as soon as betting opens." className="surface-panel" />;

  if (exchange) {
    return (
      <div className="space-y-2">
        {bySport(fixtures).map(({ sport, matches }) => {
          const rows = perSport ? matches.slice(0, perSport) : matches;
          return (
            <MatchTable
              key={sport}
              matches={rows}
              title={`${sportName(sport)} (${matches.length})`}
              more={
                perSport && (
                  <Link to={`/sports?sport=${sport}`} className="text-xs font-normal underline">
                    {matches.length > rows.length ? `View all ${matches.length}` : "View"}
                  </Link>
                )
              }
            />
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {bySport(fixtures).map(({ sport, matches }) => {
        const rows = perSport ? matches.slice(0, perSport) : matches;
        return (
          <section key={sport} className="surface-panel overflow-hidden">
            <header className="flex items-center justify-between gap-3 border-b bg-muted/30 px-3 py-2 sm:px-4">
              <h3 className="text-sm font-semibold">
                {sportName(sport)} <span className="font-normal tabular-nums text-muted-foreground">({matches.length})</span>
              </h3>
              {perSport && (
                <Link to={`/sports?sport=${sport}`} className="inline-flex items-center gap-0.5 text-xs font-medium text-primary hover:underline">
                  {matches.length > rows.length ? `View all ${matches.length}` : "View"} <ChevronRight className="size-3.5" />
                </Link>
              )}
            </header>
            <div className="divide-y divide-border">
              {rows.map((fixture) => (
                <MatchRow key={fixture.id} fixture={fixture} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
