import { formatINR } from "@/lib/utils";

// Small helpers the multiplayer board pages share.
export const START_MS = 3500;
export const money = (v) => formatINR(Math.round((v ?? 0) * 100) / 100);
export const mmss = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
export const place = (n) => (n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`);
export const SEAT_COLORS = ["red", "green", "yellow", "blue", "purple", "orange"];
