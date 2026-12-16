import { create } from "zustand";

// The casino skins' bet slip, shared by every sports screen: a price tapped in a list, on the home
// page or on a match page goes here, and the slip column (or the phone's slip sheet) shows it.
// `pick` is { fixtureId, marketId, side, selectionId, price } (or line / rate for a Yes / No market).
export const useSlip = create((set) => ({
  pick: null,
  setPick: (pick) => set({ pick }),
  clear: () => set({ pick: null }),
}));

/** Whether a price is the one on the slip. */
export const isPicked = (pick, marketId, side, selectionId) => Boolean(pick) && pick.marketId === marketId && pick.side === side && (pick.selectionId ?? null) === (selectionId ?? null);
