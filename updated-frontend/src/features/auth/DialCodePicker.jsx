import { forwardRef, useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";

import { countries } from "@/features/auth/countries";
import { cn } from "@/lib/utils";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/popover";

// Searchable country dial-code select. `value` is the dial code ("+91").
export const DialCodePicker = forwardRef(({ value, onChange, className, ...props }, ref) => {
  const [open, setOpen] = useState(false);
  const [country, setCountry] = useState(() => countries.find((c) => c.dial_code === value)?.name);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          ref={ref}
          type="button"
          role="combobox"
          aria-expanded={open}
          className={cn(
            "flex h-11 w-full items-center justify-between gap-2 rounded-lg border border-input bg-background/60 px-3 text-sm shadow-sm transition-colors hover:border-muted-foreground/30 focus-visible:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 aria-[invalid=true]:border-destructive/70",
            className
          )}
          {...props}
        >
          <span className={cn("font-semibold tabular-nums", !value && "text-muted-foreground")}>
            {value || "Code"}
          </span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align="start">
        <Command>
          <CommandInput placeholder="Search country…" />
          <CommandList>
            <CommandEmpty>No country found.</CommandEmpty>
            <CommandGroup>
              {countries.map((item) => (
                <CommandItem
                  key={`${item.code}-${item.name}`}
                  value={`${item.name} ${item.dial_code}`}
                  onSelect={() => {
                    setCountry(item.name);
                    onChange(item.dial_code);
                    setOpen(false);
                  }}
                >
                  <span className="w-14 shrink-0 font-semibold tabular-nums text-muted-foreground">
                    {item.dial_code}
                  </span>
                  <span className="truncate">{item.name}</span>
                  <Check
                    className={cn(
                      "ml-auto size-4 text-primary",
                      country === item.name ? "opacity-100" : "opacity-0"
                    )}
                  />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
});
DialCodePicker.displayName = "DialCodePicker";
