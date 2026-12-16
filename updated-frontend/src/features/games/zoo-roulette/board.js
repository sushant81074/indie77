// Zoo Roulette's options (backend values; "pegeon" is the backend's
// spelling) and the 28 slots of the track round the board.
export const ANIMALS = {
  pegeon: { option: 1, label: "Pigeon" },
  parrot: { option: 2, label: "Parrot" },
  eagle: { option: 3, label: "Eagle" },
  peacock: { option: 4, label: "Peacock" },
  monkey: { option: 5, label: "Monkey" },
  rabbit: { option: 6, label: "Rabbit" },
  tiger: { option: 7, label: "Tiger" },
  panda: { option: 8, label: "Panda" },
  shark: { option: 9, label: "Shark" },
  beast: { option: 10, label: "Beast" },
  bird: { option: 11, label: "Bird" },
};

export const animalByOption = (option) => Object.keys(ANIMALS).find((animal) => ANIMALS[animal].option === option);

// Group bets with no track slot of their own: beasts (monkey, rabbit,
// tiger, panda, shark) and birds (pigeon, parrot, eagle, peacock).
export const GROUP_BETS = ["bird", "beast"];
export const BEASTS = ["monkey", "rabbit", "tiger", "panda"];
export const BIRDS = ["peacock", "pegeon", "parrot", "eagle"];

// The board: 9 x 7 cells on wide screens, 7 x 9 on phones; the track is
// its 28 edge cells.
export const WIDE = { cols: 9, rows: 7 };
export const TALL = { cols: 7, rows: 9 };

const SEQUENCE = [
  "monkey", "eagle", "shark", "peacock", "pegeon", "parrot", "panda",
  "monkey", "pegeon", "tiger", "parrot", "pegeon", "rabbit", "peacock",
  "panda", "eagle", "rabbit", "monkey", "parrot", "peacock", "tiger",
  "pegeon", "rabbit", "eagle", "pegeon", "panda", "peacock", "shark",
];

export const TRACK = SEQUENCE.map((animal, index) => ({ id: index + 1, animal }));
