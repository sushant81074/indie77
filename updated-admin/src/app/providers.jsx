import { QueryClientProvider } from "@tanstack/react-query";

import { AppUpdate } from "@/app/AppUpdate";
import { ConfirmProvider } from "@/app/confirm";
import { PanelGate } from "@/features/panel/PanelGate";
import { queryClient } from "@/lib/query-client";
import { Toaster } from "@/ui/sonner";
import { TooltipProvider } from "@/ui/tooltip";

export function AppProviders({ children }) {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={200}>
        <ConfirmProvider>{children}</ConfirmProvider>
        <Toaster />
        <PanelGate />
        <AppUpdate />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
