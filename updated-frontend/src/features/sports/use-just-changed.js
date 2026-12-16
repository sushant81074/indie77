import { useEffect, useRef, useState } from "react";

/** True for a moment after `value` changes to a new one: the cue that a price, or the amount at it, has just moved. */
export function useJustChanged(value, ms = 900) {
  const last = useRef(value);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const before = last.current;
    last.current = value;
    if (before == null || value == null || before === value) return undefined;
    setOn(true);
    const timer = setTimeout(() => setOn(false), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return on;
}

/** The exchange's yellow, and the same on the casino skins, whose tiles colour each piece of text themselves. */
export const EXCHANGE_FLASH = "!bg-[#ffc01a] text-black duration-0";
export const CASINO_FLASH = "!bg-[#ffc01a] !opacity-100 [&_*]:!text-black";
