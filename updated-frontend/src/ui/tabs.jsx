import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";

import { useExchange } from "@/config/brand";
import { cn } from "@/lib/utils";

const Tabs = TabsPrimitive.Root;

const TabsList = React.forwardRef(({ className, ...props }, ref) => {
  const exchange = useExchange();
  return (
    <TabsPrimitive.List
      ref={ref}
      className={cn(
        "inline-flex h-11 items-center gap-1 rounded-xl border bg-card/70 p-1 text-muted-foreground",
        // The exchange's tabs: grey squares in a row, the open one slate.
        exchange && "h-auto items-stretch gap-0 rounded-none border-0 bg-transparent p-0 text-foreground",
        className
      )}
      {...props}
    />
  );
});
TabsList.displayName = TabsPrimitive.List.displayName;

const TabsTrigger = React.forwardRef(({ className, ...props }, ref) => {
  const exchange = useExchange();
  return (
    <TabsPrimitive.Trigger
      ref={ref}
      className={cn(
        "inline-flex h-full items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-medium transition-all hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow",
        exchange && "h-8 rounded-none border-r border-exch-slate bg-tab px-4 text-base font-normal text-foreground hover:text-foreground hover:brightness-95 data-[state=active]:bg-exch-slate data-[state=active]:text-white data-[state=active]:shadow-none",
        className
      )}
      {...props}
    />
  );
});
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName;

const TabsContent = React.forwardRef(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn("mt-4 focus-visible:outline-none", className)}
    {...props}
  />
));
TabsContent.displayName = TabsPrimitive.Content.displayName;

export { Tabs, TabsList, TabsTrigger, TabsContent };
