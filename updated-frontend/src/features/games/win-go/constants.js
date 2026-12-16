import colorGreen from "@assets/games/win-go/color-green.png";
import colorRed from "@assets/games/win-go/color-red.png";
import colorViolet from "@assets/games/win-go/color-violet.png";
import number0 from "@assets/games/win-go/number-0.png";
import number1 from "@assets/games/win-go/number-1.png";
import number2 from "@assets/games/win-go/number-2.png";
import number3 from "@assets/games/win-go/number-3.png";
import number4 from "@assets/games/win-go/number-4.png";
import number5 from "@assets/games/win-go/number-5.png";
import number6 from "@assets/games/win-go/number-6.png";
import number7 from "@assets/games/win-go/number-7.png";
import number8 from "@assets/games/win-go/number-8.png";
import number9 from "@assets/games/win-go/number-9.png";
import bigImage from "@assets/games/win-go/big.png";
import smallImage from "@assets/games/win-go/small.png";

export const WIN_GO_ROOMS = [
  { type: "wingo30sec", label: "30 sec" },
  { type: "wingo1min", label: "1 min" },
  { type: "wingo3min", label: "3 min" },
  { type: "wingo5min", label: "5 min" },
];

export const numberImages = [number0, number1, number2, number3, number4, number5, number6, number7, number8, number9];

// Backend option ids: 1-3 colours, 4-13 the numbers 0-9, 14 Small, 15 Big.
export const OPTION = { GREEN: 1, RED: 2, VIOLET: 3, SMALL: 14, BIG: 15, numberToId: (n) => n + 4 };

const optionTable = {
  1: { name: "Green", image: colorGreen },
  2: { name: "Red", image: colorRed },
  3: { name: "Violet", image: colorViolet },
  ...Object.fromEntries(numberImages.map((image, n) => [n + 4, { name: String(n), image }])),
  14: { name: "Small", image: smallImage },
  15: { name: "Big", image: bigImage },
};

export const getWinGoOption = (id) => optionTable[id];

// Big/Small have no colour chip.
export const hasColourChip = (id) => id !== OPTION.SMALL && id !== OPTION.BIG;
