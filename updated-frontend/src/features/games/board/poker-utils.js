// Poker on the page: where each seat sits round the table, the raise
// presets, and the Sit & Go and cash views turned into one shape for the table.

/** Seat positions (percent of the table box), the player's own seat at the bottom. */
export const seatSpots = (count) => {
  const spots = [];
  for (let k = 0; k < count; k += 1) {
    const angle = Math.PI / 2 + (k * 2 * Math.PI) / count;
    spots.push({ x: 50 + 44 * Math.cos(angle), y: 50 + 40 * Math.sin(angle) });
  }
  return spots;
};

/** Raise targets: the minimum, half the pot, the pot, all in (each within what's allowed). */
export const presets = ({ options, pot, myBet, step }) => {
  if (!options?.raise) return [];
  const { min, max } = options.raise;
  const call = options.call ?? 0;
  const potAfterCall = pot + call;
  const round = (v) => Math.round(v / step) * step;
  const clamp = (v) => Math.min(max, Math.max(min, round(v)));
  const out = [
    ["Min", min],
    ["½ pot", clamp(myBet + call + potAfterCall / 2)],
    ["Pot", clamp(myBet + call + potAfterCall)],
    [options.limit === "pot" ? "Pot max" : "All in", max],
  ];
  return out.filter(([, v], i) => i === 0 || i === out.length - 1 || (v > min && v < max));
};

/** A Sit & Go match as the table draws it. */
export const fromSng = (m) => {
  const h = m.hand;
  return {
    seats: m.players.map((p, i) => ({
      seat: i,
      name: p.name,
      color: p.color,
      chips: p.chips ?? 0,
      bet: h && !h.done ? h.bets[i] : 0,
      dealt: Boolean(h?.dealt[i]),
      folded: Boolean(h?.folded[i]),
      allin: Boolean(h && !h.done && h.allin[i]),
      out: p.state !== "active",
      outText: p.state === "active" ? null : p.busted ? `Out · ${p.rank}${p.rank === 2 ? "nd" : p.rank === 3 ? "rd" : "th"}` : p.state === "left" ? "Left" : "Out",
      player: p,
    })),
    my_seat: m.my_seat,
    hand: h,
    hole: m.hole,
    shown: m.shown ?? {},
    options: m.options,
    turn_ends_at: m.turn_ends_at,
    turn_seconds: m.turn_seconds,
    between: m.between,
    blinds: m.blinds,
    game: m.game ?? "holdem",
    money: false,
  };
};

/** A cash table as the table draws it. */
export const fromCash = (t) => ({
  seats: t.seats.map((s, i) =>
    s
      ? {
          seat: i,
          name: s.name,
          color: ["red", "green", "yellow", "blue", "purple", "orange"][i % 6],
          chips: s.stack,
          bet: s.bet,
          dealt: s.dealt,
          folded: s.folded,
          allin: s.allin,
          out: s.state !== "playing",
          outText: s.state === "sitting_out" ? "Sitting out" : s.state === "leaving" ? "Leaving" : null,
          player: { name: s.name, color: ["red", "green", "yellow", "blue", "purple", "orange"][i % 6] },
        }
      : null
  ),
  my_seat: t.my_seat,
  hand: t.hand,
  hole: t.hole,
  shown: t.shown ?? {},
  options: t.options,
  turn_ends_at: t.turn_ends_at,
  turn_seconds: t.turn_seconds,
  between: !t.hand || t.hand.done,
  blinds: { small: t.small, big: t.big },
  game: t.game ?? "holdem",
  money: true,
});
