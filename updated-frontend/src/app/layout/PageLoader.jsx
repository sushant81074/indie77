import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { LogoMark } from "@/ui/logo-mark";

export function PageLoader({ className, fullscreen = false }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={cn(
        "flex flex-col items-center justify-center gap-4",
        fullscreen ? "min-h-screen bg-background" : "min-h-[50vh]",
        className
      )}
    >
      <LogoMark size="lg" tone="dark" />
      <Loader2 className="size-5 animate-spinner text-primary" />
    </div>
  );
}
