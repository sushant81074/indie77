import { fx } from "@/features/games/art/kit";
import { shortINR } from "@/features/games/slots/themes";
import { formatINR } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { modalStyle } from "@/features/games/slots/slot-assets";
import { SymbolArt } from "@/features/games/slots/SymbolArt";

/** A payline as a small diagram. */
function LineMap({ line, index, color, rows }) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <div className="grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${line.length}, 7px)` }}>
        {Array.from({ length: rows * line.length }, (_, i) => {
          const row = Math.floor(i / line.length);
          const reel = i % line.length;
          return <span key={i} className="size-[7px] rounded-[2px]" style={{ background: line[reel] === row ? color : "rgba(255,255,255,.14)" }} />;
        })}
      </div>
      <span className="text-[9px] text-white/60">{index + 1}</span>
    </div>
  );
}

/** The machine's paytable: every prize for the bet in play, the lines and the features. */
export function Paytable({ open, onOpenChange, info, theme, art, pack, amount }) {
  if (!info) return null;
  const prize = (m) => formatINR(Math.floor(m * amount * 100 + 1e-6) / 100);
  const rows = [
    ...info.symbols.filter((s) => info.pays[s.id]).map((s) => ({ key: s.id, name: s.name, icons: [s.id], pays: info.pays[s.id] })),
    ...info.groups.map((group) => ({ key: group.key, name: group.name, icons: group.members, pays: group.pays })),
  ];
  const nameOf = (id) => info.symbols.find((symbol) => symbol.id === id)?.name ?? id;
  const scatter = info.scatter;
  // The scatter counts that award free spins (3, or 3, 4 and 5 when they award more).
  const freeCounts = scatter?.free ? Object.keys(scatter.free.spins).map(Number).sort((a, b) => a - b) : [];
  const special = [
    info.wild && { id: info.wild.id, title: "Wild", text: `Stands in for any paying symbol${info.wild.multiplier > 1 ? `; a win it completes pays x${info.wild.multiplier}` : ""}.` },
    info.mystery && { id: info.mystery.id, title: nameOf(info.mystery.id), text: "After the reels stop, every one on the screen turns into the same paying symbol, and then the lines are read." },
    scatter?.prizes && {
      id: scatter.id,
      title: nameOf(scatter.id),
      text:
        scatter.style === "pay"
          ? `Pays anywhere: ${Object.entries(scatter.boost ?? {}).map(([n, b]) => `${n} pay ${prize(scatter.prizes[0] * b)}`).join(", ")}.`
          : `${scatter.need} or more anywhere spin the wheel: ${scatter.prizes.map((m) => prize(m)).join(", ")}${scatter.boost ? `. ${Object.entries(scatter.boost).filter(([, b]) => b > 1).map(([n, b]) => `${n} of them x${b}`).join(", ")}` : ""}.`,
    },
    scatter?.free && {
      id: scatter.id,
      title: nameOf(scatter.id),
      text: `${freeCounts.length > 1 ? `${freeCounts.join(", ").replace(/, ([^,]*)$/, " or $1")} anywhere award ${freeCounts.map((n) => scatter.free.spins[n]).join(", ").replace(/, ([^,]*)$/, " or $1")}` : `${scatter.need} or more anywhere award ${scatter.free.spins[scatter.need]}`} free spins${scatter.free.multiplier > 1 ? `, every win paying x${scatter.free.multiplier}` : ""}${info.free_reels ? `, on reels with ${theme.freeNote ?? "richer symbols"}` : ""}${
        scatter.free.wild_multiplier > (info.wild?.multiplier ?? 1) ? `; a win a wild completes pays x${scatter.free.wild_multiplier}` : ""
      }. Free spins award nothing further.`,
    },
    info.respin && {
      key: "respin",
      id: info.wild?.id,
      title: "Second chance",
      text: "When every reel but one is full of one symbol (wilds count as any) and no line wins, that reel spins once more.",
    },
    info.full_wheel && {
      key: "wheel",
      id: info.wild?.id,
      title: theme.wheelName ?? "Prize wheel",
      text: `A whole screen of one symbol (wilds count as any) spins it, on top of the line wins: ${info.full_wheel.prizes
        .map((m, i) => (info.full_wheel.tags[i] ? `${info.full_wheel.tags[i]} ${prize(m)}` : prize(m)))
        .join(", ")}.`,
    },
    info.coin && {
      id: info.coin.id,
      title: nameOf(info.coin.id),
      text: `${info.coin.every_reel ? "One on every reel starts" : `${info.coin.need} or more start`} Hold & Win. They are worth ${info.coin.values.map((v) => `₹${shortINR(v * amount)}`).join(", ")}${
        info.coin.jackpots.length ? `, or a jackpot: ${info.coin.jackpots.map((j) => `${j.tag} ${prize(j.value)}`).join(", ")}` : ""
      }; a full screen adds ${prize(info.coin.grand)}.`,
    },
    info.coin?.collector && {
      id: "collector",
      title: theme.collector?.name ?? "Collector",
      text: `Lands only in Hold & Win${theme.boosters ? ", when its lamp is lit" : ""}. When the respins end, each one pays the total of everything else on the screen again.`,
    },
  ].filter(Boolean);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="slot-paytable max-h-[88dvh] max-w-lg overflow-y-auto text-white" style={modalStyle(theme)}>
        <DialogHeader>
          <DialogTitle className="ga-gold-text text-xl" style={{ fontFamily: theme.font }}>
            {theme.title} · paytable
          </DialogTitle>
          <DialogDescription className="text-white/60">
            Prizes for a bet of {formatINR(amount)}. The most one spin can pay is {fx(info.max_multiplier)} the bet.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {rows.map((row) => (
            <div key={row.key} className="slot-glass flex items-center gap-3 rounded-xl border border-white/10 p-2">
              <div className="flex shrink-0 -space-x-3">
                {row.icons.map((id) => (
                  <span key={id} className="size-12">
                    <SymbolArt art={art} pack={pack} id={id} />
                  </span>
                ))}
              </div>
              <div className="min-w-0 flex-1 text-xs">
                <p className="truncate font-semibold">{row.name}</p>
                {Object.entries(row.pays)
                  .sort((a, b) => b[0] - a[0])
                  .map(([n, m]) => (
                    <p key={n} className="flex justify-between tabular-nums text-white/60">
                      <span>{n} in a row</span>
                      <span className="font-semibold text-amber-100">{prize(m)}</span>
                    </p>
                  ))}
              </div>
            </div>
          ))}
        </div>
        {special.length > 0 && (
          <div className="space-y-2">
            {special.map((item) => {
              return (
                <div key={item.key ?? item.id} className="slot-glass flex items-center gap-3 rounded-xl border border-white/10 p-2">
                  <span className="size-12 shrink-0">
                    <SymbolArt art={art} pack={pack} id={item.id} />
                  </span>
                  <div className="text-xs">
                    <p className="font-semibold">{item.title}</p>
                    <p className="text-white/60">{item.text}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {info.multiplier_style === "reel" && <p className="text-xs text-white/60">The fourth reel multiplies the line wins of the spin: {info.multiplier_reel.map((m) => `x${m}`).join(", ")}.</p>}
        {info.multiplier_style === "wheel" && (
          <p className="text-xs text-white/60">
            On a winning spin the wheel may strike and multiply the line wins: {info.multiplier_reel.filter((m) => m > 1).map((m) => `x${m}`).join(", ")}.
          </p>
        )}
        {info.buy && (
          <p className="text-xs text-white/60">
            Buying the {info.buy.feature === "free" ? "free spins" : "Hold & Win"} costs {prize(info.buy.price)} at this bet and pays the feature alone.
          </p>
        )}
        <div className={info.lines.length ? undefined : "hidden"}>
          <p className="mb-2 text-xs font-semibold">
            The {info.lines.length} lines{info.reels.length > 3 ? " (wins run from the left reel)" : ""}
          </p>
          <div className="flex flex-wrap gap-3">
            {info.lines.map((line, i) => (
              <LineMap key={i} line={line} index={i} color={theme.accent} rows={info.rows} />
            ))}
          </div>
        </div>
        <div className="space-y-1.5 text-xs text-white/60">
          {theme.rules.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
