// Number-and-colour wheel shared by Win Go and Fortune Wheel. Option ids:
// 1 Green, 2 Red, 3 Violet, 4-13 the numbers 0-9 (each option lists its
// colours in `color_values`); Win Go adds 14 Small (0-4) and 15 Big (5-9).
const GREEN = 1;
const RED = 2;
const VIOLET = 3;
const COLORS = [GREEN, RED, VIOLET];
const NUMBERS = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
const SMALL = 14;
const BIG = 15;
const SIZES = { [SMALL]: [4, 5, 6, 7, 8], [BIG]: [9, 10, 11, 12, 13] };

const NUMBER_TIMES = 9;
const SIZE_TIMES = 2;
// 0 and 5 are two-colour numbers: their Green/Red bets pay 1.5x.
const DUAL_COLOR_NUMBERS = [4, 9];

const colorOptionOf = (color) => (color === "Green" ? GREEN : color === "Red" ? RED : VIOLET);

/**
 * Multiplier per option id when `numberId` comes up, from that number's
 * colours. `withSizes` adds Small/Big (Win Go).
 */
const payoutTable = (numberOption, { withSizes = false } = {}) => {
  const numberId = numberOption.id;
  const table = new Map([[numberId, NUMBER_TIMES]]);
  for (const color of numberOption.color_values ?? []) {
    const colorId = colorOptionOf(color);
    const times = colorId === VIOLET ? 4.5 : DUAL_COLOR_NUMBERS.includes(numberId) ? 1.5 : 2;
    table.set(colorId, times);
  }
  if (withSizes) {
    for (const [sizeId, numbers] of Object.entries(SIZES)) if (numbers.includes(numberId)) table.set(Number(sizeId), SIZE_TIMES);
  }
  return table;
};

/**
 * What every possible number would pay out on a round, given the stakes per
 * option: `[{ option_id, total_bet_amount, total_win_amount }]`.
 */
const numberPayouts = (numberOptions, stakeOf, options) =>
  numberOptions.map((numberOption) => {
    let total_bet_amount = 0;
    let total_win_amount = 0;
    for (const [optionId, times] of payoutTable(numberOption, options)) {
      const stake = stakeOf.get(optionId) ?? 0;
      total_bet_amount += stake;
      total_win_amount += stake * times;
    }
    return { option_id: numberOption.id, total_bet_amount, total_win_amount };
  });

// Numbers a colour or size pick allows.
const numbersFor = (optionId, numberOptions) => {
  if (SIZES[optionId]) return SIZES[optionId];
  if (COLORS.includes(optionId)) return numberOptions.filter((option) => payoutTable(option).has(optionId)).map((option) => option.id);
  return NUMBERS.includes(optionId) ? [optionId] : [];
};

module.exports = { GREEN, RED, VIOLET, COLORS, NUMBERS, SMALL, BIG, SIZES, payoutTable, numberPayouts, numbersFor };
