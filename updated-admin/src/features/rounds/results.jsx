import { assetUrl } from "@/config/env";

const DIE = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];

// How a settled round's result reads, per game.
export function RoundResult({ game, round, optionsById }) {
  if (!round) return null;
  if (game.multiWinner) {
    if (!round.outcome?.length) return <span className="text-muted-foreground">Pending</span>;
    return game.id === "k3" ? (
      <span className="text-lg leading-none" title={round.outcome.join(", ")}>
        {round.outcome.map((face, i) => (
          <span key={i}>{DIE[face]}</span>
        ))}{" "}
        <span className="text-sm text-muted-foreground">= {round.outcome.reduce((a, b) => a + b, 0)}</span>
      </span>
    ) : (
      <span className="font-mono tracking-[0.3em]">{round.outcome.join("")}</span>
    );
  }

  const declared = game.roundsDeclaredOnly ? round.is_declared !== false : Number(round.winner_option) > 0;
  if (!declared) return <span className="text-muted-foreground">Pending</span>;
  const option = round.result ?? optionsById.get(round.winner_option);
  const label = option?.option_name ?? String(round.winner_option);

  if (game.id === "seven-up-down" && round.winner_cards?.[0]?.firstDice) {
    const { firstDice, secondDice } = round.winner_cards[0];
    return (
      <span>
        <span className="text-lg">
          {DIE[firstDice]}
          {DIE[secondDice]}
        </span>{" "}
        {label}
      </span>
    );
  }
  const cards = round.winner_cards?.length ? round.winner_cards : round.winner_detail?.match_card ? [round.winner_detail.match_card] : [];
  return (
    <span className="flex items-center gap-2">
      {cards.slice(0, 2).map((card, i) => (
        <img key={i} src={assetUrl(`playcards/${card.rank}-${card.suit_text}.png`)} alt="" className="h-7 rounded-sm" />
      ))}
      <span className="font-medium capitalize">{label}</span>
    </span>
  );
}
