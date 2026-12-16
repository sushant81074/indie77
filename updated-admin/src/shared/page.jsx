import { useExchange } from "@/config/brand";
import { cn } from "@/lib/utils";

// Each block has the classic look and the exchange one (brand layout
// "exchange": an accent rule under page titles, slate bars over panels).

export function PageHeader({ title, description, actions }) {
  const ex = useExchange();
  return (
    <div className={cn("mb-6 flex flex-wrap items-end justify-between gap-4", ex && "mb-3 gap-3 border-b-2 border-primary pb-2")}>
      <div className={cn("min-w-0 space-y-1", ex && "space-y-0.5")}>
        <h2 className={ex ? "text-xl font-bold text-exch-slate" : "text-2xl font-semibold"}>{title}</h2>
        {description && <p className="max-w-3xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

// A titled card section.
export function Panel({ title, description, actions, children, className, bodyClassName }) {
  const ex = useExchange();
  return (
    <section className={cn("surface-panel", className)}>
      {(title || actions) && (
        <div className={cn("flex flex-wrap items-center justify-between gap-3", ex ? "bg-exch-slate px-3 py-2 text-white" : "border-b px-5 py-4")}>
          <div className="min-w-0">
            {title && <h3 className={ex ? "text-[15px] font-bold" : "font-semibold"}>{title}</h3>}
            {description && <p className={ex ? "text-xs text-white/75" : "text-xs text-muted-foreground"}>{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={cn(ex ? "p-3" : "p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

export function StatCard({ label, value, hint, tone = "default", icon: Icon }) {
  const ex = useExchange();
  const tones = {
    default: "text-foreground",
    success: "text-success",
    warning: "text-primary",
    danger: "text-destructive",
  };
  return (
    <div className={cn("surface-panel flex items-start justify-between gap-3 p-5", ex && "border-t-4 border-t-primary p-4")}>
      <div className="min-w-0 space-y-1.5">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
        <p className={cn("font-display text-2xl font-semibold tabular-nums", tones[tone])}>{value}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {Icon && (
        <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl border bg-secondary text-muted-foreground", ex && "rounded-none border-0 bg-primary text-primary-foreground")}>
          <Icon className="size-5" />
        </span>
      )}
    </div>
  );
}

// Label + control + optional hint/error, for forms not using react-hook-form.
export function Field({ label, hint, error, children, className }) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <span className="text-sm font-medium">{label}</span>
      {children}
      {error ? <span className="block text-xs text-destructive">{error}</span> : hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}
