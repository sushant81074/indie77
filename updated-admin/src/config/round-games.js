// Round-based games and their admin API prefixes. `typed` games run several
// rooms at once (one per room type, from the game settings); K3 and 5D have
// several winning options per round, and their override draws a fair
// roll/result among those that hit the chosen option.

const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// K3 options an override can target (the rest hit on the same rolls as one of these).
const K3_TARGETS = { 21: "A pair (exactly 2 same)", 23: "A triple", 25: "3 different numbers", 26: "3 consecutive numbers" };
const k3Label = (option) => {
  if (K3_TARGETS[option.id]) return K3_TARGETS[option.id];
  const value = option.option_value ?? "";
  if (option.option_name === "total") return Number.isNaN(Number(value)) ? capitalise(value) : `Sum ${value}`;
  return capitalise(value);
};
export const ROUND_GAMES = [
  {
    id: "win-go",
    name: "Win Go",
    prefix: "color",
    slug: "color_game",
    typed: true,
    chooseWinner: true,
    winGo: true,
  },
  {
    id: "k3",
    name: "K3",
    prefix: "k3",
    slug: "k3lotre",
    typed: true,
    multiWinner: true,
    chooseWinner: true,
    winnerFilter: (option) => option.id <= 20 || Boolean(K3_TARGETS[option.id]),
    label: k3Label,
  },
  {
    id: "5d",
    name: "5D",
    prefix: "fived",
    slug: "fived",
    typed: true,
    multiWinner: true,
    chooseWinner: true,
    label: (option) => `${option.option_name === "sum" ? "Sum" : option.option_name} ${option.option_value}`,
  },
  {
    id: "dragon-tiger",
    name: "Dragon Tiger",
    prefix: "dragon-tiger",
    slug: "dragon_tiger",
    chooseWinner: true,
  },
  {
    id: "andar-bahar",
    name: "Andar Bahar",
    prefix: "andar-bhar",
    slug: "andar_bahar",
    chooseWinner: true,
  },
  {
    id: "seven-up-down",
    name: "7 Up Down",
    prefix: "seven_up_down",
    slug: "seven_up_and_down",
    chooseWinner: true,
  },
  {
    id: "car-roulette",
    name: "Car Roulette",
    prefix: "car-roulette",
    slug: "car_roulette",
    chooseWinner: true,
  },
  {
    id: "zoo-roulette",
    name: "Zoo Roulette",
    prefix: "zoo",
    slug: "zoo_roulette",
    chooseWinner: true,
    // Only the animals can be a result (10 and 11 are group bets).
    winnerFilter: (option) => option.id <= 9,
  },
  {
    id: "roulette",
    name: "Roulette",
    prefix: "roulette",
    slug: "roulette_game",
    chooseWinner: true,
    // Pockets 0-36; this game has no options endpoint.
    staticOptions: Array.from({ length: 37 }, (_, n) => ({
      id: n,
      option_name: String(n),
    })),
    roundsDeclaredOnly: true,
  },
  {
    id: "fortune-wheel",
    name: "Fortune Wheel",
    prefix: "fourtune",
    slug: "fortune_wheel_game",
    chooseWinner: true,
  },
];

export const roundGame = (id) => ROUND_GAMES.find((game) => game.id === id);

// How an option reads in the admin panel (stored names spell violet "voilet").
export const optionLabel = (game, option) => {
  if (!option) return "—";
  if (game?.label) return game.label(option);
  return (option.option_name ?? "—").replace(/^voilet$/i, "violet");
};
