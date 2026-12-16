import { timerDigits } from "@/lib/format";
import { cn } from "@/lib/utils";

function CountdownDigits({ seconds, className }) {
  const [m1, m2, s1, s2] = timerDigits(seconds);
  const box = "flex h-12 w-10 items-center justify-center rounded-lg bg-background font-display text-2xl font-bold tabular-nums shadow-inner";
  return (
    <div className={cn("flex items-center gap-1.5", className)} aria-label={`${m1}${m2}:${s1}${s2} remaining`}>
      <span className={box}>{m1}</span>
      <span className={box}>{m2}</span>
      <span className="px-0.5 font-display text-2xl font-bold text-primary">:</span>
      <span className={box}>{s1}</span>
      <span className={box}>{s2}</span>
    </div>
  );
}

export function RoundCard({ title, period, seconds, bettingClosed, children }) {
  return (
    <section className="surface-panel space-y-4 p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">{title}</p>
        <span
          className={cn(
            "rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide",
            bettingClosed ? "bg-destructive/15 text-destructive" : "bg-success/15 text-success"
          )}
        >
          {bettingClosed ? "Bets closed" : "Bets open"}
        </span>
      </div>
      <div>
        <p className="text-xs text-muted-foreground">Time Remaining</p>
        <CountdownDigits seconds={seconds} className="mt-1.5" />
      </div>
      <div>
        <p className="text-xs text-muted-foreground">Period</p>
        <p className="font-mono text-sm font-semibold">{period ?? "—"}</p>
      </div>
      {children}
    </section>
  );
}

// Shown over the betting board for the last five seconds of a round.
export function LastCallOverlay({ seconds }) {
  if (!(seconds >= 1 && seconds < 6)) return null;
  const [, , s1, s2] = timerDigits(seconds);
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center gap-4 rounded-[inherit] bg-black/70 backdrop-blur-sm">
      {[s1, s2].map((digit, index) => (
        <span
          key={index}
          className="flex h-40 w-32 items-center justify-center rounded-2xl border border-primary/40 bg-card font-display text-[110px] font-bold leading-none text-primary shadow-glow"
        >
          {digit}
        </span>
      ))}
    </div>
  );
}
