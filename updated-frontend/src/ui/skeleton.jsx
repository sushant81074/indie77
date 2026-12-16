import { useExchange } from "@/config/brand";
import { cn } from "@/lib/utils";

function Skeleton({ className, ...props }) {
  const exchange = useExchange();
  return <div className={cn("animate-pulse rounded-md bg-muted", className, exchange && "rounded-none")} {...props} />;
}

export { Skeleton };
