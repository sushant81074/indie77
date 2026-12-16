import { Hash, Wallet } from "lucide-react";

import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { cn, formatINR } from "@/lib/utils";

const ratioOf = (aspect) => {
  const [width, height] = String(aspect).split("/").map(Number);
  return height ? width / height : width;
};

function InfoChip({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-card/70 px-4 py-2">
      <Icon className="size-4 text-primary" />
      <div className="leading-tight">
        <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
        <p className="font-display text-sm font-semibold tabular-nums">{value}</p>
      </div>
    </div>
  );
}

/**
 * Frame for the art-based table games: an info bar, then the table stage
 * (scales with its width; children position themselves in % of the stage
 * and size text in `cqw`) and an optional rail beside it.
 */
export function TableGameLayout({ roomId, status, stageClassName, background, aspect = "16/9", rail, footer, children }) {
  const { data } = useBalancePolling();

  return (
    <div className={cn("grid gap-6", rail && "2xl:grid-cols-[minmax(0,1fr)_340px]")}>
      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <InfoChip icon={Hash} label="Room Id" value={roomId ?? "—"} />
          <InfoChip icon={Wallet} label="Wallet" value={formatINR(data?.user?.wallet_balance)} />
          {status && <div className="ml-auto">{status}</div>}
        </div>
        <div
          className={cn(
            "relative mx-auto select-none overflow-hidden rounded-2xl border bg-black bg-cover bg-center shadow-card [container-type:inline-size]",
            stageClassName
          )}
          style={{
            aspectRatio: aspect,
            // Fit the whole table on screen: never taller than the viewport
            // below the top bar and the info row.
            width: `min(100%, calc((100vh - var(--shell-topbar-height) - ${footer ? 14 : 9.5}rem) * ${ratioOf(aspect)}))`,
            backgroundImage: background ? `url(${background})` : undefined,
          }}
        >
          {children}
        </div>
        {footer}
      </div>
      {rail && <aside className="min-w-0 space-y-4">{rail}</aside>}
    </div>
  );
}

export function RoundStatus({ betOpen, seconds }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold",
        betOpen ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive"
      )}
    >
      <span className={cn("size-2 rounded-full", betOpen ? "bg-success" : "bg-destructive")} />
      {betOpen ? "Bets open" : "Bets closed"}
      {seconds != null && <span className="tabular-nums opacity-80">· {seconds}s</span>}
    </span>
  );
}
