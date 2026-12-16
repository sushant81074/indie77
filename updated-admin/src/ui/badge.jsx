import { cva } from "class-variance-authority";

import { useExchange } from "@/config/brand";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide transition-colors",
  {
    variants: {
      variant: {
        default: "border-primary/30 bg-primary/10 text-primary",
        secondary: "border-transparent bg-secondary text-secondary-foreground",
        success: "border-success/30 bg-success/10 text-success",
        destructive: "border-destructive/30 bg-destructive/10 text-destructive",
        outline: "text-muted-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Badge({ className, variant, ...props }) {
  // The exchange layout's badges are square and plain.
  const exchange = useExchange();
  return <span className={cn(badgeVariants({ variant }), exchange && "rounded-sm px-2 font-bold tracking-normal", className)} {...props} />;
}

export { Badge, badgeVariants };
