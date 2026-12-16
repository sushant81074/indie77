import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";

import { rummyTourApi } from "@/api/games";
import { applyWallet, useProfile } from "@/features/account/profile-query";
import { money } from "@/features/games/board/board-utils";
import { useBoardLobby } from "@/features/games/board/board-hooks";
import { RummyMatch } from "@/features/games/board/RummyLivePage";
import { Lobby } from "@/features/games/board/shared";
import { cn } from "@/lib/utils";

import "@/features/games/board/board.css";
import { FitScreen } from "@/features/games/shared/FitScreen";

// Pool & Deals Rummy: 13-card rummy over several deals for an entry pool
// (the table view is Rummy Live's, in tournament mode).
const KINDS = [
  ["pool", "Pool 101 / 201"],
  ["deals", "Deals"],
];

export default function RummyTourPage() {
  const { data: profile } = useProfile();
  const { data, match, joining, history, join, exit, again } = useBoardLobby(rummyTourApi, { onJoined: applyWallet });
  const [kind, setKind] = useState("pool");
  const balance = profile?.user?.wallet_balance ?? null;
  return (
    <div className="space-y-4 pb-8">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Lobby
      </Link>
      {!data ? (
        <div className="flex justify-center py-20">
          <Loader2 className="size-8 animate-spin text-muted-foreground" />
        </div>
      ) : match ? (
        <FitScreen><RummyMatch key={match.id} initial={match} onExit={exit} onAgain={again} api={rummyTourApi} tour /></FitScreen>
      ) : (
        <>
          <div className="mx-auto flex w-full max-w-4xl gap-2">
            {KINDS.map(([key, label]) => (
              <button key={key} type="button" onClick={() => setKind(key)} className={cn("shrink-0 rounded-full border px-4 py-1.5 text-sm font-bold transition-colors", kind === key ? "border-emerald-300 bg-emerald-600 text-white" : "border-border bg-secondary/40 hover:bg-secondary")}>
                {label}
              </button>
            ))}
          </div>
          <Lobby
            data={{ ...data, tables: data.tables.filter((t) => (kind === "pool" ? t.target : !t.target)) }}
            balance={balance}
            onJoin={(t) => join(t.id)}
            joining={joining}
            history={history}
            stakes={(t) => [
              { label: "Entry", value: money(t.entry) },
              { label: t.prizes.length > 1 ? "Prizes" : "Win", value: t.prizes.map((p) => money(p)).join(" / ") },
            ]}
            detailOf={(t) => `${t.format} · ${t.seats === 2 ? "2 players" : `2 to ${t.seats} players`} · ${t.turn_seconds}s turns`}
            hero={{ title: kind === "pool" ? "Pool Rummy" : "Deals Rummy", text: kind === "pool" ? "Deal after deal until one player is left under 101 (or 201): the last one standing takes the pool." : "A fixed number of deals with chips: win a deal and collect the others' points; the most chips at the end takes the pool.", art: "ru-hero-art", felt: "ru-felt" }}
            rules={
              <>
                <p>Every deal is 13-card rummy, as at the Rummy tables: draw, discard, group your cards into sequences and sets (two sequences, one pure) and declare. The winner of a deal scores 0; everyone else scores the points of their ungrouped cards (aces and court cards 10, the rest their number, jokers 0, at most 80).</p>
                <p>Pool 101: a drop costs 20 points before you draw, 40 after; Pool 201: 25 and 50. A wrong declaration costs 80. Reach 101 (201) and you&apos;re out; the last player in wins the pool less the fee.</p>
                <p>Deals: everyone starts with 80 chips per player at the table. Each deal the others pay their points in chips to its winner. After the last deal the most chips wins (level players share); run out of chips and you&apos;re out.</p>
                <p>Leaving (or missing three turns in a row) puts you out of the game and you forfeit your entry. Between deals the hands are shown and the next deal starts by itself.</p>
              </>
            }
          />
        </>
      )}
    </div>
  );
}
