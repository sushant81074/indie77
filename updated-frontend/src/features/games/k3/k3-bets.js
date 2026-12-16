import { K3_OPTION, combinations } from "@/features/games/k3/constants";

export const BET_TYPES = ["Total", "2 Same", "3 Same", "Different"];

export const emptySelection = () => ({
  total: [],
  twoSameAny: [],
  twoSameMain: [],
  twoSameNest: [],
  threeSame: {},
  different: {},
});

const toggle = (list, value) => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

const toggleIn = (map, key, value) => ({ ...map, [key]: toggle(map[key] ?? [], value) });

// Total bets: big/small and odd/even are mutually exclusive pairs.
const EXCLUSIVE = { odd: "even", even: "odd", big: "small", small: "big" };

export const selectionReducers = {
  toggleTotal: (selection, option) => {
    const rival = EXCLUSIVE[option.option_value];
    let total = rival ? selection.total.filter((item) => item.option_value !== rival) : selection.total;
    total = total.some((item) => item.id === option.id)
      ? total.filter((item) => item.id !== option.id)
      : [...total, { id: option.id, option_name: option.option_name, option_value: option.option_value }];
    return { ...selection, total };
  },
  toggleTwoSameAny: (selection, pair) => ({ ...selection, twoSameAny: toggle(selection.twoSameAny, pair) }),
  // A pair (e.g. 33) and its own face (3) cannot both be part of a unique-number bet.
  toggleTwoSameMain: (selection, pair) => {
    const adding = !selection.twoSameMain.includes(pair);
    return {
      ...selection,
      twoSameMain: toggle(selection.twoSameMain, pair),
      twoSameNest: adding ? selection.twoSameNest.filter((face) => face !== pair % 10) : selection.twoSameNest,
    };
  },
  toggleTwoSameNest: (selection, face) => {
    const adding = !selection.twoSameNest.includes(face);
    return {
      ...selection,
      twoSameNest: toggle(selection.twoSameNest, face),
      twoSameMain: adding ? selection.twoSameMain.filter((pair) => pair !== face * 11) : selection.twoSameMain,
    };
  },
  toggleThreeSame: (selection, optionId, value) => ({ ...selection, threeSame: toggleIn(selection.threeSame, optionId, value) }),
  toggleDifferent: (selection, optionId, value) => ({ ...selection, different: toggleIn(selection.different, optionId, value) }),
};

const uniquePairs = ({ twoSameMain, twoSameNest }) =>
  twoSameMain.flatMap((pair) => twoSameNest.map((face) => [pair, face]));

const { THREE_DIFFERENT, THREE_CONTINUOUS, TWO_DIFFERENT } = K3_OPTION;

// Whether the current selection forms a placeable bet.
export const isComplete = (betType, selection) => {
  switch (betType) {
    case 0:
      return selection.total.length > 0;
    case 1:
      return (selection.twoSameMain.length > 0 && selection.twoSameNest.length > 0) || selection.twoSameAny.length > 0;
    case 2:
      return Object.values(selection.threeSame).some((values) => values.length > 0);
    default:
      return (
        (selection.different[THREE_DIFFERENT]?.length ?? 0) >= 3 ||
        (selection.different[THREE_CONTINUOUS]?.length ?? 0) > 0 ||
        (selection.different[TWO_DIFFERENT]?.length ?? 0) >= 2
      );
  }
};

// Number of individual bets the selection places (for the displayed total).
export const betCount = (betType, selection) => {
  switch (betType) {
    case 0:
      return selection.total.length;
    case 1:
      return selection.twoSameAny.length + uniquePairs(selection).length;
    case 2:
      return Object.values(selection.threeSame).reduce((sum, values) => sum + values.length, 0);
    default:
      return (
        combinations(selection.different[THREE_DIFFERENT], 3).length +
        (selection.different[THREE_CONTINUOUS]?.length ?? 0) +
        combinations(selection.different[TWO_DIFFERENT], 2).length
      );
  }
};

// Request body for k3lotre/betting: each option with its choices; every
// choice is one bet of `stake` (totals, "any triple" and "continuous" are one
// bet each).
export const buildBetPayload = ({ betType, selection, stake, roomType, roomId }) => {
  const base = { amount: stake, room_type: roomType, room: roomId };
  const formats = {};
  const add = (optionId, choices) => {
    if (choices.length > 0) formats[optionId] = choices;
  };

  if (betType === 0) {
    for (const option of selection.total) formats[option.id] = [];
  } else if (betType === 1) {
    add(K3_OPTION.TWO_SAME_ANY, [...selection.twoSameAny]);
    add(K3_OPTION.TWO_SAME_UNIQUE, uniquePairs(selection));
  } else if (betType === 2) {
    for (const [optionId, values] of Object.entries(selection.threeSame)) add(optionId, values);
  } else {
    add(THREE_DIFFERENT, combinations(selection.different[THREE_DIFFERENT], 3));
    add(THREE_CONTINUOUS, selection.different[THREE_CONTINUOUS]?.length ? [THREE_CONTINUOUS] : []);
    add(TWO_DIFFERENT, combinations(selection.different[TWO_DIFFERENT], 2));
  }

  return { ...base, option: Object.keys(formats).map(Number), select_format: [formats] };
};
