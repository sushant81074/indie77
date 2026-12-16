import * as React from "react";

import { useExchange } from "@/config/brand";
import { cn } from "@/lib/utils";

const Input = React.forwardRef(({ className, type, ...props }, ref) => {
  const exchange = useExchange();
  return (
    <input
      type={type}
      className={cn(
        "flex h-11 w-full rounded-lg border border-input bg-background/60 px-3.5 py-2 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground/70 hover:border-muted-foreground/30 focus-visible:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-destructive/70",
        // The exchange layout's fields: white, square-ish, a size up.
        exchange && "h-[38px] rounded-[4px] bg-background px-2 py-1.5 text-base text-foreground shadow-none hover:border-input focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-ring/40",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Input.displayName = "Input";

export { Input };
