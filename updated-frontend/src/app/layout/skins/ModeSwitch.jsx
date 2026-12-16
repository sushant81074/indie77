import { Moon, Sun } from "lucide-react";

import { toggleMode, useMode } from "@/config/brand";
import { cn } from "@/lib/utils";

/** Light / dark, for the themes that come in both (nothing otherwise). */
export function ModeSwitch({ className, label = false }) {
  const mode = useMode();
  if (!mode) return null;
  const dark = mode === "dark";
  const Icon = dark ? Sun : Moon;
  const text = dark ? "Light mode" : "Dark mode";
  return (
    <button type="button" onClick={toggleMode} aria-label={text} title={text} className={cn("flex shrink-0 items-center justify-center gap-1.5", className)}>
      <Icon className="size-[18px]" strokeWidth={2.2} />
      {label && <span>{text}</span>}
    </button>
  );
}
