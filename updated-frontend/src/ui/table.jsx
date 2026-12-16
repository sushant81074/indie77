import * as React from "react";

import { useExchange } from "@/config/brand";
import { cn } from "@/lib/utils";

// The exchange layout's tables: ruled cells on a light grey sheet.
const Table = React.forwardRef(({ className, ...props }, ref) => {
  const exchange = useExchange();
  return (
    <div className="relative w-full overflow-x-auto scrollbar-thin">
      <table ref={ref} className={cn("w-full caption-bottom text-sm", exchange && "border border-border/60 bg-table text-card-foreground", className)} {...props} />
    </div>
  );
});
Table.displayName = "Table";

const TableHeader = React.forwardRef(({ className, ...props }, ref) => (
  <thead ref={ref} className={cn("[&_tr]:border-b [&_tr]:hover:bg-transparent", className)} {...props} />
));
TableHeader.displayName = "TableHeader";

const TableBody = React.forwardRef(({ className, ...props }, ref) => (
  <tbody ref={ref} className={cn("[&_tr:last-child]:border-0", className)} {...props} />
));
TableBody.displayName = "TableBody";

const TableRow = React.forwardRef(({ className, ...props }, ref) => {
  const exchange = useExchange();
  return <tr ref={ref} className={cn("border-b border-border/60 transition-colors hover:bg-accent/40", exchange && "odd:bg-black/[.03] hover:bg-accent", className)} {...props} />;
});
TableRow.displayName = "TableRow";

const TableHead = React.forwardRef(({ className, ...props }, ref) => {
  const exchange = useExchange();
  return (
    <th
      ref={ref}
      className={cn(
        "h-11 whitespace-nowrap px-4 text-left align-middle text-[11px] font-semibold uppercase tracking-wider text-muted-foreground",
        exchange && "h-[33px] border-r border-border/60 px-2 text-sm font-bold normal-case tracking-normal text-card-foreground",
        className
      )}
      {...props}
    />
  );
});
TableHead.displayName = "TableHead";

const TableCell = React.forwardRef(({ className, ...props }, ref) => {
  const exchange = useExchange();
  return <td ref={ref} className={cn("whitespace-nowrap px-4 py-3 align-middle", exchange && "border-r border-border/60 px-2 py-1", className)} {...props} />;
});
TableCell.displayName = "TableCell";

export { Table, TableHeader, TableBody, TableRow, TableHead, TableCell };
