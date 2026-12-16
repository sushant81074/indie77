import { cn } from "@/lib/utils";

// The winstler layout's pill buttons, shared by its shell and its home page.

/** A pill button with the skin's gradient (`tone` "plain" for the dark one, "go" for the brand colour). */
export const pill = (tone) =>
  cn(
    "inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-black uppercase tracking-wide transition-[filter] hover:brightness-110",
    tone === "go"
      ? "bg-[linear-gradient(hsl(var(--saffron-light)),hsl(var(--primary)))] text-primary-foreground"
      : "bg-[linear-gradient(hsl(var(--sk-head)),hsl(var(--sk-btn)))] text-foreground",
  );
