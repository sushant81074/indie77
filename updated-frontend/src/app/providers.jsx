import { QueryClientProvider } from "@tanstack/react-query";

import "@/features/auth/session";
import { AppUpdate } from "@/app/AppUpdate";
import { AccountWatch } from "@/features/auth/AccountWatch";
import { PanelGate } from "@/features/panel/PanelGate";
import { queryClient } from "@/lib/query-client";
import { Toaster } from "@/ui/sonner";
import { TooltipProvider } from "@/ui/tooltip";

export function AppProviders({ children }) {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={200}>
        {children}
        <AccountWatch />
        <Toaster />
        <PanelGate />
        <AppUpdate />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
