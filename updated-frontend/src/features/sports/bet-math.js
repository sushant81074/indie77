// What a bet costs and can win — the same rules the sportsbook applies
// (it is the authority; this is only so the slip can show the numbers).
//
//   BACK at price p : risk the stake to win stake × (p − 1)
//   LAY  at price p : risk stake × (p − 1) to win the stake
//   YES  at rate r  : risk the stake to win stake × r / 100
//   NO   at rate r  : risk stake × r / 100 to win the stake
const round2 = (n) => Math.round(n * 100) / 100;

export const betMoney = ({ side, price, rate }, stake) => {
  const amount = Number(stake) || 0;
  const edge = side === "BACK" || side === "LAY" ? round2(amount * (price - 1)) : round2((amount * rate) / 100);
  return side === "BACK" || side === "YES" ? { liability: amount, profit: edge } : { liability: edge, profit: amount };
};

export const SIDE_LABEL = { BACK: "Back", LAY: "Lay", YES: "Yes", NO: "No" };
/** Back/Yes are the "for" side, Lay/No the "against" side (the usual blue and pink). */
export const sideTone = (side) => (side === "BACK" || side === "YES" ? "for" : "against");
