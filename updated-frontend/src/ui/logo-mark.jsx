import { useBrand, useExchange, useMode } from "@/config/brand";
import { cn } from "@/lib/utils";

const sizes = {
  xs: "h-6 px-1.5 text-[9px] tracking-[0.18em]",
  sm: "h-8 px-2.5 text-[11px] tracking-[0.2em]",
  md: "h-10 px-3 text-sm tracking-[0.22em]",
  lg: "h-12 px-4 text-base tracking-[0.24em]",
  xl: "h-14 px-5 text-lg tracking-[0.26em]",
};
const imageHeights = { xs: "h-6", sm: "h-8", md: "h-10", lg: "h-12", xl: "h-14" };
const wordmarkSizes = { xs: "text-sm", sm: "text-lg", md: "text-[26px]", lg: "text-4xl", xl: "text-5xl" };

/**
 * The exchange layout's wordmark: the name in capitals with its last word in
 * the accent ("Saffron Exch" → SAFFRON + EXCH). `tone="light"` is for the
 * coloured bars, `tone="dark"` for white pages.
 */
function Wordmark({ name, size, tone, className }) {
  const words = String(name).toUpperCase().split(/\s+/).filter(Boolean);
  const last = words.length > 1 ? words.pop() : null;
  return (
    <span
      role="img"
      aria-label={name}
      className={cn(
        "inline-flex shrink-0 select-none items-baseline whitespace-nowrap font-brand font-black leading-none tracking-wide",
        tone === "light" ? "text-white" : "text-exch-slate",
        wordmarkSizes[size],
        className
      )}
    >
      {words.join(" ")}
      {last && <span className={tone === "light" ? "text-[#ffd9a8]" : "text-primary"}>{last}</span>}
    </span>
  );
}

// The panel's logo (from its brand). Without one: its short name in a box, or
// in the exchange layout its name as a wordmark.
// `onDark`: the spot is dark in light mode too (a banner), so the dark bars' logo is always the right one.
export function LogoMark({ size = "md", tone = "light", onDark = false, className }) {
  const { name, short_name: shortName, logo_url: darkLogo, logo_light_url: lightLogo } = useBrand();
  const exchange = useExchange();
  // A two-mode theme may bring a second logo for its light bars (dark letters).
  const logoUrl = useMode() === "light" && lightLogo && !onDark ? lightLogo : darkLogo;
  if (logoUrl) {
    const img = <img src={logoUrl} alt={name} className={cn("w-auto max-w-[10rem] shrink-0 select-none object-contain", imageHeights[size], className)} draggable={false} />;
    // The exchange's logos are white, made for its saffron bars: on a white page they sit on a saffron tile.
    if (exchange && tone === "dark") return <span className="inline-flex shrink-0 rounded-[4px] bg-primary px-2 py-1">{img}</span>;
    return img;
  }
  if (exchange) return <Wordmark name={name || shortName} size={size} tone={tone} className={className} />;
  return (
    <span
      role="img"
      aria-label={name}
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center rounded-lg border border-primary/40 bg-primary/10 font-display font-bold uppercase leading-none text-primary",
        sizes[size],
        className
      )}
    >
      {shortName || name}
    </span>
  );
}
