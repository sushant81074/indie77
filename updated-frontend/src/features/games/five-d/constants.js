export const FIVE_D_ROOMS = [
  { type: "fiveD30sec", label: "30 sec" },
  { type: "fiveD1min", label: "1 min" },
  { type: "fiveD3min", label: "3 min" },
  { type: "fiveD5min", label: "5 min" },
];

export const FIVE_D_POSITIONS = ["A", "B", "C", "D", "E", "Sum"];

// What one placed bet was on, e.g. "A 7" or "Sum big".
export const describeFiveDBet = (option) => `${option?.option_name === "sum" ? "Sum" : option?.option_name ?? ""} ${option?.option_value ?? ""}`.trim();

// Big/small and odd/even on one position (or the sum) can't both be picked.
export const RIVAL_TYPES = { big: "small", small: "big", odd: "even", even: "odd" };

export const isNumericOption = (option) => !Number.isNaN(Number(option?.option_value));

// The five digits drawn in a round, A to E (stored on the round as `outcome`).
export const sumOfDigits = (digits) => (digits ?? []).reduce((total, digit) => total + Number(digit), 0);
