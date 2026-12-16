// K3: three dice. Option ids (k3lotreoptions):
//   1-16  total 3-18          17 big (11-18)   18 small (3-10)
//   19    odd total           20 even total
//   21    a chosen pair (11-66) appears exactly twice (a triple doesn't count)
//   22    a chosen pair plus a chosen other face (e.g. 112)
//   23    a chosen triple (111-666)              24 any triple
//   25    three chosen different faces           26 three consecutive faces
//   27    two chosen different faces both appear
const TWO_SAME_ANY = 21;
const TWO_SAME_UNIQUE = 22;
const THREE_SAME_SPECIFIC = 23;
const THREE_SAME_ANY = 24;
const THREE_DIFFERENT = 25;
const THREE_CONTINUOUS = 26;
const TWO_DIFFERENT = 27;
const TOTAL_IDS = Array.from({ length: 20 }, (_, i) => i + 1);
const OPTION_IDS = [...TOTAL_IDS, 21, 22, 23, 24, 25, 26, 27];

const OUTCOMES = [];
for (let a = 1; a <= 6; a += 1) for (let b = 1; b <= 6; b += 1) for (let c = 1; c <= 6; c += 1) OUTCOMES.push([a, b, c]);

const FACES = [1, 2, 3, 4, 5, 6];
const isFace = (value) => FACES.includes(value);

const describe = (outcome) => {
  const total = outcome[0] + outcome[1] + outcome[2];
  const counts = outcome.reduce((acc, face) => ({ ...acc, [face]: (acc[face] ?? 0) + 1 }), {});
  const sorted = [...outcome].sort((x, y) => x - y);
  return {
    total,
    counts,
    distinct: Object.keys(counts).length,
    continuous: sorted[0] + 1 === sorted[1] && sorted[1] + 1 === sorted[2],
  };
};

// Total-type options carry their meaning in option_value ("big", "small",
// "odd", "even" or a sum).
const totalMatches = (optionValue, { total }) => {
  if (optionValue === "big") return total >= 11;
  if (optionValue === "small") return total <= 10;
  if (optionValue === "odd") return total % 2 === 1;
  if (optionValue === "even") return total % 2 === 0;
  return parseInt(optionValue, 10) === total;
};

/** Option ids an outcome "hits" (stored as the round's winner_option). */
const optionsHit = (outcome, options) => {
  const facts = describe(outcome);
  const hasPair = Object.values(facts.counts).includes(2);
  const hasTriple = facts.distinct === 1;
  return options
    .filter((option) => {
      if (option.option_name === "total") return totalMatches(option.option_value, facts);
      if (option.id === TWO_SAME_ANY || option.id === TWO_SAME_UNIQUE) return hasPair;
      if (option.id === THREE_SAME_SPECIFIC || option.id === THREE_SAME_ANY) return hasTriple;
      if (option.id === THREE_DIFFERENT) return facts.distinct === 3;
      if (option.id === THREE_CONTINUOUS) return facts.continuous;
      if (option.id === TWO_DIFFERENT) return facts.distinct >= 2;
      return false;
    })
    .map((option) => option.id);
};

// The individual selections an option's `select_format` entries stand for,
// one bet each. Placeholder entries (e.g. the option id itself) and invalid
// picks are dropped; totals give one empty selection.
const selectionsFor = (optionId, formats) => {
  const entries = (formats ?? []).flatMap((format) => (Array.isArray(format) && Array.isArray(format[0]) ? format : [format]));
  switch (optionId) {
    case TWO_SAME_ANY:
      return entries.flatMap((entry) => (Array.isArray(entry) ? entry : [entry])).filter((pair) => isFace(pair / 11)).map((pair) => [pair]);
    case TWO_SAME_UNIQUE:
      return entries.filter((entry) => Array.isArray(entry) && isFace(entry[0] / 11) && isFace(entry[1]) && entry[0] / 11 !== entry[1]);
    case THREE_SAME_SPECIFIC:
      return entries.filter((triple) => isFace(triple / 111)).map((triple) => [triple]);
    case THREE_DIFFERENT:
      return entries.filter((entry) => Array.isArray(entry) && entry.length === 3 && entry.every(isFace) && new Set(entry).size === 3);
    case TWO_DIFFERENT:
      return entries.filter((entry) => Array.isArray(entry) && entry.length === 2 && entry.every(isFace) && entry[0] !== entry[1]);
    case THREE_SAME_ANY:
    case THREE_CONTINUOUS:
      // Picked or not: one bet when ticked.
      return entries.length > 0 ? [[]] : [];
    default:
      // Totals are one bet each.
      return [[]];
  }
};

/** Whether one bet (option + selection) wins on a roll (`describe(outcome)`). */
const betWins = (option, selection, facts) => {
  switch (option.id) {
    case TWO_SAME_ANY:
      return facts.counts[selection[0] / 11] === 2;
    case TWO_SAME_UNIQUE:
      return facts.counts[selection[0] / 11] === 2 && facts.counts[selection[1]] === 1;
    case THREE_SAME_SPECIFIC:
      return facts.counts[selection[0] / 111] === 3;
    case THREE_SAME_ANY:
      return facts.distinct === 1;
    case THREE_DIFFERENT:
      return facts.distinct === 3 && selection.every((face) => facts.counts[face] === 1);
    case THREE_CONTINUOUS:
      return facts.continuous;
    case TWO_DIFFERENT:
      return selection.every((face) => (facts.counts[face] ?? 0) >= 1);
    default:
      return option.option_name === "total" && totalMatches(option.option_value, facts);
  }
};

// A representative selection per option: every selection of an option has
// the same chance (by symmetry of the faces), so one stands for all.
const SAMPLE_SELECTION = { 21: [11], 22: [11, 2], 23: [111], 25: [1, 2, 3], 27: [1, 2] };

/** The exact chance (out of 216 rolls) that a bet on `option` wins. */
const winChance = (option) => {
  const selection = SAMPLE_SELECTION[option.id] ?? [];
  return OUTCOMES.filter((outcome) => betWins(option, selection, describe(outcome))).length / OUTCOMES.length;
};

module.exports = { OUTCOMES, OPTION_IDS, TOTAL_IDS, describe, optionsHit, selectionsFor, betWins, winChance };
