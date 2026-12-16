import { useState } from "react";

import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";

// "Rules" on the exchange top bar: the house rules by section.
const SECTIONS = [
  {
    id: "general",
    label: "General",
    rules: [
      "All bets are accepted subject to these rules and to the markets' own terms shown with them.",
      "Bets placed at a wrong price because of an obvious error in the odds may be voided.",
      "Once a bet is accepted it can't be cancelled or changed by the player.",
      "If a match is abandoned or not completed, markets already decided stand; all other bets are void and stakes returned.",
      "Results are settled from the official result. Changes made later by the governing body do not change settled bets.",
      "Using more than one account, sharing an account, or any attempt to cheat ends the account and voids its bets.",
      "We may limit stakes or refuse a bet without giving a reason.",
    ],
  },
  {
    id: "matchodds",
    label: "Match Odds",
    rules: [
      "Back: you win if the selection wins. Lay: you win if it doesn't.",
      "Back profit is stake × (odds − 1). A lay bet risks stake × (odds − 1) to win the stake.",
      "Your exposure (Exp) is what you could lose on open bets; it is held from your balance until they settle.",
      "In play, bets are held for a few seconds before being accepted; if the price moves against you in that time the bet may be refused.",
    ],
  },
  {
    id: "fancy",
    label: "Fancy / Session",
    rules: [
      "Yes wins when the result reaches the line or goes above it; No wins when it stays below.",
      "Session markets are settled at the end of the stated over or event. If it isn't reached because of rain or a result, the bets are void unless the session was already decided.",
      "Lines may be suspended at any time (a ball in play, a wicket, a review); no bets are accepted while suspended.",
    ],
  },
  {
    id: "football",
    label: "Football",
    rules: [
      "All markets are on the 90 minutes and the stoppage time added by the referee. Extra time and penalty shoot-outs do not count.",
      "Match Odds has three outcomes: either team, or The Draw. If the match is drawn, bets on both teams lose.",
      "Over/Under goals counts both teams' goals. Over 2.5 wins with three goals or more; Under 2.5 wins with two or fewer.",
      "Draw no Bet: if the match is drawn, bets are void and stakes returned.",
      "Half Time is settled on the score when the first half ends.",
      "Betting is suspended while a goal, a penalty or a red card is checked. Goal markets can be settled during the match, as soon as they are decided.",
    ],
  },
  {
    id: "tennis",
    label: "Tennis",
    rules: [
      "Match Odds and Who Will Win are on the player who wins the match.",
      "If a player retires or is disqualified, bets follow the official result declared for the market; if it is declared void, stakes are returned.",
      "If a match is postponed or moved to another court or surface, bets stand until it is played or called off.",
    ],
  },
  {
    id: "vcricket",
    label: "Virtual Cricket",
    rules: [
      "Virtual cricket matches are computer-simulated. Every ball's result is decided by the match engine before it is bowled and shown when the ball lands; it cannot be changed after.",
      "Virtual cricket takes back bets only.",
      "Betting on a ball closes shortly before the bowler starts the run-up. A bet that has not been accepted by then is refused and the stake returned.",
      "Ball markets settle on that delivery of the innings: wides and no-balls count as deliveries. A wicket beats the runs on the same ball; a wide or no-ball beats the runs off it.",
      "A ball's runs include byes and leg-byes. A total with no selection of its own (5 runs, say) makes that ball market void and stakes are returned.",
      "Innings odd/even settles on the innings' final total, extras included. If the innings is not played, bets are void.",
      "Match result, toss and session markets follow the general and fancy rules.",
    ],
  },
  {
    id: "casino",
    label: "Casino",
    rules: [
      "Each casino table's own rules and payouts are shown on its page and apply to every round.",
      "A round's result is final once declared. If a round can't be completed, its bets are refunded.",
      "Leaving a live table during a round forfeits that round's stake.",
    ],
  },
];

export function RulesDialog({ open, onOpenChange, initial = SECTIONS[0].id }) {
  const [tab, setTab] = useState(initial);
  const section = SECTIONS.find((s) => s.id === tab);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-hidden p-0">
        <DialogHeader className="bg-exch-slate px-4 py-2 text-white">
          <DialogTitle className="text-lg font-normal text-white">Rules</DialogTitle>
          <DialogDescription className="sr-only">The house rules by section</DialogDescription>
        </DialogHeader>
        <div className="flex max-h-[70vh] flex-col sm:flex-row">
          <nav className="flex shrink-0 overflow-x-auto bg-sidebar-item sm:w-40 sm:flex-col" aria-label="Rule sections">
            {SECTIONS.map((s) => (
              <button key={s.id} type="button" onClick={() => setTab(s.id)} className={cn("shrink-0 border-b border-sidebar-border px-3 py-2 text-left text-sm", tab === s.id && "bg-primary text-primary-foreground")}>
                {s.label}
              </button>
            ))}
          </nav>
          <ol className="flex-1 list-decimal space-y-2 overflow-y-auto p-4 pl-8 text-sm">
            {section.rules.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ol>
        </div>
      </DialogContent>
    </Dialog>
  );
}
