// Poker hand logs (Sit & Go matches and cash tables) as lines people read.
const SUIT = { S: "♠", H: "♥", D: "♦", C: "♣" };
/** A poker card as people write it: 10♥, A♠. */
const pokerCard = (c) => `${c[0] === "T" ? "10" : c[0]}${SUIT[c[1]] ?? ""}`;
/** A poker log entry (Sit & Go or cash) as a line; `amt` formats chip amounts. */
export const pokerMove = (e, nameOf, amt = (v) => v.toLocaleString("en-IN")) => {
  const parts = (e.events ?? []).map((x) =>
    x.type === "blinds"
      ? `blinds ${amt(x.small)}/${amt(x.big)} (${nameOf(x.sb)}, ${nameOf(x.bb)})`
      : x.type === "street"
        ? `${x.street}: ${x.cards.map(pokerCard).join(" ")}`
        : x.type === "end"
          ? `${x.showdown ? "showdown" : "uncontested"}: ${x.pots.map((p) => `${p.winners.map(nameOf).join(" & ")} ${amt(p.amount)}`).join(", ")}`
          : x.type === "busted"
            ? `${nameOf(x.seat)} out of chips`
            : x.seat != null && ["fold", "check", "call", "raise", "allin"].includes(x.type)
              ? `${nameOf(x.seat)} ${x.type === "allin" || (x.allin && x.type !== "fold" && x.type !== "check") ? "all in" : x.type}${x.type === "raise" || x.type === "call" || x.type === "allin" ? ` ${amt(x.to)}` : ""}${x.left ? " (left)" : ""}`
              : x.type,
  );
  return `${e.hand_no ? `#${e.hand_no} ` : ""}${parts.join(" · ") || e.type}${e.auto ? " (auto: time ran out)" : ""}`;
};
