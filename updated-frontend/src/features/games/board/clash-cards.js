// Colour Clash cards on the page: a face is "colour:kind" (the server sends
// only the faces a player may see). Colours, symbols and what each card does.
export const COLOURS = {
  r: ["#f87171", "#dc2626", "Red"],
  y: ["#fde047", "#eab308", "Yellow"],
  g: ["#4ade80", "#16a34a", "Green"],
  b: ["#60a5fa", "#2563eb", "Blue"],
  p: ["#f9a8d4", "#db2777", "Pink"],
  t: ["#5eead4", "#0d9488", "Teal"],
  o: ["#fdba74", "#ea580c", "Orange"],
  v: ["#c4b5fd", "#7c3aed", "Violet"],
  w: ["#475569", "#0f172a", "Wild"],
};
export const LIGHT = ["r", "y", "g", "b"];
export const DARK = ["p", "t", "o", "v"];

const SYMBOL = {
  skip: "⊘",
  rev: "⇄",
  d1: "+1",
  d2: "+2",
  d4: "+4",
  d5: "+5",
  skipall: "⊘⊘",
  discall: "ALL",
  flip: "FLIP",
  w: "W",
  wd2: "+2",
  wd4: "+4",
  wrd4: "⇄+4",
  wd6: "+6",
  wd10: "+10",
  wroul: "SPIN",
  wdc: "+?",
  wrev: "⇄",
  wskip: "⊘",
  wskip2: "⊘2",
  wtd2: "+2⇢",
  wswap: "⇆",
};
const NAME = {
  skip: "Skip",
  rev: "Reverse",
  d1: "Draw One",
  d2: "Draw Two",
  d4: "Draw Four",
  d5: "Draw Five",
  skipall: "Skip Everyone",
  discall: "Discard All",
  flip: "Flip",
  w: "Wild",
  wd2: "Wild Draw Two",
  wd4: "Wild Draw Four",
  wrd4: "Wild Reverse Draw Four",
  wd6: "Wild Draw Six",
  wd10: "Wild Draw Ten",
  wroul: "Colour Roulette",
  wdc: "Wild Draw Colour",
  wrev: "Wild Reverse",
  wskip: "Wild Skip",
  wskip2: "Wild Skip Two",
  wtd2: "Targeted Draw Two",
  wswap: "Forced Swap",
};

export const colourOf = (face) => face?.split(":")[0];
export const kindOf = (face) => face?.split(":")[1];
export const isWild = (face) => colourOf(face) === "w";
export const symbolOf = (face) => SYMBOL[kindOf(face)] ?? kindOf(face);
export const nameOf = (face) => {
  const k = kindOf(face);
  const colour = COLOURS[colourOf(face)]?.[2];
  return NAME[k] ? (isWild(face) ? NAME[k] : `${colour} ${NAME[k]}`) : `${colour} ${k}`;
};
/** What a card needs picked before it's played: a colour, a player, or nothing. */
export const needsColour = (face, variant) => isWild(face) && variant !== "allwild" && kindOf(face) !== "wroul";
export const needsTarget = (face, variant) => ["wtd2", "wswap"].includes(kindOf(face)) || (variant === "mayhem" && kindOf(face) === "7");
