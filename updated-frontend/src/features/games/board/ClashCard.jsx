import { COLOURS, colourOf, isWild, kindOf, nameOf, symbolOf } from "@/features/games/board/clash-cards";
import { cn } from "@/lib/utils";

// A Colour Clash card: its colour, a tilted oval with the big symbol, small
// symbols in two corners. Wilds are black with a four-colour ring; the back
// is a dark tile with the CC mark. `w` is the width in px.
export function ClashCard({ face, w = 56, lifted, dim, glow, onClick, className, style, label }) {
  const h = Math.round(w * 1.5);
  const Tag = onClick ? "button" : "div";
  const common = { type: onClick ? "button" : undefined, onClick, style: { width: w, height: h, ...style }, "aria-label": label ?? (face ? nameOf(face) : "Card back") };
  if (!face) {
    return (
      <Tag {...common} className={cn("relative shrink-0 overflow-hidden rounded-[14%/10%] border-2 border-white/80 bg-[radial-gradient(circle_at_50%_40%,#334155,#020617)] shadow-[0_4px_10px_rgba(0,0,0,.45)]", className)}>
        <span className="absolute inset-[14%] flex items-center justify-center rounded-[40%] border-2 border-amber-300/70 bg-[conic-gradient(#dc2626_0_25%,#eab308_0_50%,#16a34a_0_75%,#2563eb_0)] opacity-90">
          <span className="rounded-full bg-slate-950 px-1 font-['Lilita_One'] leading-none text-amber-200" style={{ fontSize: w * 0.22 }}>
            CC
          </span>
        </span>
      </Tag>
    );
  }
  const wild = isWild(face);
  const [light, main] = COLOURS[colourOf(face)] ?? COLOURS.w;
  const symbol = symbolOf(face);
  const long = symbol.length > 2;
  return (
    <Tag
      {...common}
      className={cn(
        "relative shrink-0 select-none overflow-hidden rounded-[14%/10%] border-2 border-white shadow-[0_4px_10px_rgba(0,0,0,.45)] transition-all duration-150",
        lifted && "-translate-y-3",
        glow && "ring-2 ring-amber-300 ring-offset-1 ring-offset-transparent",
        dim && "opacity-45 saturate-50",
        onClick && "cursor-pointer enabled:hover:-translate-y-2",
        className
      )}
      style={{ ...common.style, background: wild ? "linear-gradient(160deg,#1e293b,#020617)" : `linear-gradient(160deg, ${light}, ${main})` }}
    >
      {/* The oval. */}
      <span
        className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 -rotate-[24deg] items-center justify-center rounded-[50%] border-2 border-white/80"
        style={{ width: w * 0.86, height: h * 0.62, background: wild ? "conic-gradient(#dc2626 0 25%, #eab308 0 50%, #16a34a 0 75%, #2563eb 0)" : "rgba(255,255,255,.92)" }}
      >
        <span
          className="rotate-[24deg] font-['Lilita_One'] leading-none [text-shadow:0_1px_0_rgba(0,0,0,.25)]"
          style={{ color: wild ? "#fff" : main, fontSize: w * (long ? 0.26 : 0.46), WebkitTextStroke: wild ? `${Math.max(1, w / 50)}px #020617` : undefined }}
        >
          {symbol}
        </span>
      </span>
      <span className="absolute left-[8%] top-[4%] font-['Lilita_One'] leading-none text-white [text-shadow:0_1px_1px_rgba(0,0,0,.6)]" style={{ fontSize: w * (long ? 0.17 : 0.24) }}>
        {symbol}
      </span>
      <span className="absolute bottom-[4%] right-[8%] rotate-180 font-['Lilita_One'] leading-none text-white [text-shadow:0_1px_1px_rgba(0,0,0,.6)]" style={{ fontSize: w * (long ? 0.17 : 0.24) }}>
        {symbol}
      </span>
      {kindOf(face) === "flip" && <span className="absolute inset-0 bg-[linear-gradient(135deg,transparent_45%,rgba(255,255,255,.35)_50%,transparent_55%)]" />}
    </Tag>
  );
}
