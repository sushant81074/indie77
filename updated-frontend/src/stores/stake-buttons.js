import { create } from "zustand";

import { storage } from "@/lib/storage";

// The quick-stake buttons on the exchange bet slip ("Set Button Values"): ten
// label/value pairs each player sets for themselves, remembered on this device.
const KEY = "stakeButtons";

export const DEFAULT_STAKE_BUTTONS = [1000, 2000, 5000, 10000, 20000, 25000, 50000, 75000, 90000, 95000].map((value) => ({ label: `+${value >= 1000 ? `${value / 1000}k` : value}`, value }));

const valid = (list) => Array.isArray(list) && list.length > 0 && list.every((b) => b && typeof b.label === "string" && Number(b.value) > 0);

export const useStakeButtons = create((set) => ({
  buttons: valid(storage.get(KEY)) ? storage.get(KEY) : DEFAULT_STAKE_BUTTONS,
  save: (buttons) => {
    storage.set(KEY, buttons);
    set({ buttons });
  },
}));
