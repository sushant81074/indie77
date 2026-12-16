// Car Roulette's cars (option ids and names as the server has them) and the
// 40 slots of the track that runs round the board.
export const CARS = {
  Mercedis: { option: 5, label: "Mercedis", tint: "#e2e8f0", style: "sedan" },
  Bugatti: { option: 7, label: "Bugatti", tint: "#3b82f6", style: "hyper" },
  Porsche: { option: 6, label: "Porsche", tint: "#facc15", style: "coupe" },
  "Range Rover": { option: 2, label: "Range Rover", tint: "#10b981", style: "suv" },
  Audi: { option: 3, label: "Audi", tint: "#ef4444", style: "sedan" },
  Jaguar: { option: 4, label: "Jaguar", tint: "#f97316", style: "coupe" },
  Lamborghini: { option: 8, label: "Lamborghini", tint: "#a855f7", style: "hyper" },
  Mahindra: { option: 1, label: "Mahindra", tint: "#ec4899", style: "suv" },
};

// The betting tiles, two rows of four.
export const BET_LAYOUT = ["Range Rover", "Mercedis", "Mahindra", "Audi", "Lamborghini", "Porsche", "Bugatti", "Jaguar"];

// The board: 14 x 8 cells on wide screens, 8 x 14 on phones; either way
// the track is its 40 edge cells.
export const WIDE = { cols: 14, rows: 8 };
export const TALL = { cols: 8, rows: 14 };

const SEQUENCE = [
  "Mercedis", "Bugatti", "Porsche", "Range Rover", "Audi", "Jaguar", "Lamborghini", "Mahindra",
  "Audi", "Lamborghini", "Range Rover", "Audi", "Porsche", "Bugatti", "Jaguar", "Range Rover",
  "Jaguar", "Mercedis", "Range Rover", "Lamborghini", "Audi", "Lamborghini", "Jaguar", "Porsche",
  "Mercedis", "Audi", "Range Rover", "Bugatti", "Bugatti", "Lamborghini", "Jaguar", "Jaguar",
  "Range Rover", "Porsche", "Mahindra", "Audi", "Bugatti", "Range Rover", "Audi", "Mahindra",
];

export const TRACK = SEQUENCE.map((car, index) => ({ id: index + 1, car }));
