import dice1 from "@assets/games/k3/dice-1.png";
import dice2 from "@assets/games/k3/dice-2.png";
import dice3 from "@assets/games/k3/dice-3.png";
import dice4 from "@assets/games/k3/dice-4.png";
import dice5 from "@assets/games/k3/dice-5.png";
import dice6 from "@assets/games/k3/dice-6.png";

export const K3_ROOMS = [
  { type: "k3lotre30sec", label: "30 sec" },
  { type: "k3lotre1min", label: "1 min" },
  { type: "k3lotre3min", label: "3 min" },
  { type: "k3lotre5min", label: "5 min" },
];

export const diceImages = { 1: dice1, 2: dice2, 3: dice3, 4: dice4, 5: dice5, 6: dice6 };

// Fixed option ids used by the "2 same", "3 same" and "different" bets.
export const K3_OPTION = {
  TWO_SAME_ANY: 21,
  TWO_SAME_UNIQUE: 22,
  THREE_DIFFERENT: 25,
  THREE_CONTINUOUS: 26,
  TWO_DIFFERENT: 27,
};

export const DOUBLE_PAIRS = [11, 22, 33, 44, 55, 66];

// A roll's sum with its Big (11-18) / Small and Odd / Even labels.
export const rollSummary = (outcome) => {
  if (!outcome?.length) return null;
  const sum = outcome.reduce((total, face) => total + face, 0);
  return { sum, size: sum >= 11 ? "Big" : "Small", parity: sum % 2 ? "Odd" : "Even" };
};

// What one placed bet was on, from its option and `select_format`.
export const describeK3Bet = (option, selectFormat) => {
  const picks = (selectFormat ?? []).filter((value) => value != null);
  switch (option?.id) {
    case K3_OPTION.TWO_SAME_ANY:
      return `2 same ${picks[0] ?? ""}`;
    case K3_OPTION.TWO_SAME_UNIQUE:
      return `Pair ${picks[0] ?? ""} + ${picks[1] ?? ""}`;
    case 23:
      return `Triple ${picks[0] ?? ""}`;
    case 24:
      return "Any triple";
    case K3_OPTION.THREE_DIFFERENT:
      return `3 different ${picks.join(" ")}`;
    case K3_OPTION.THREE_CONTINUOUS:
      return "3 continuous";
    case K3_OPTION.TWO_DIFFERENT:
      return `2 different ${picks.join(" ")}`;
    default: {
      const value = option?.option_value ?? "";
      return Number.isNaN(Number(value)) ? value.charAt(0).toUpperCase() + value.slice(1) : `Sum ${value}`;
    }
  }
};
export const TRIPLES = [111, 222, 333, 444, 555, 666];
export const FACES = [1, 2, 3, 4, 5, 6];

// All `size`-length combinations of `items`, in order.
export function combinations(items, size) {
  const results = [];
  const walk = (current, start) => {
    if (current.length === size) {
      results.push([...current]);
      return;
    }
    for (let i = start; i < (items?.length ?? 0); i += 1) {
      current.push(items[i]);
      walk(current, i + 1);
      current.pop();
    }
  };
  walk([], 0);
  return results;
}
