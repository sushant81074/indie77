import { forwardRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

import { cn } from "@/lib/utils";
import { Input } from "@/ui/input";

/** A password field with a show/hide button; `addon` puts an icon box on its right (the exchange layout's sign-in). */
export const PasswordInput = forwardRef(({ className, addon, ...props }, ref) => {
  const [visible, setVisible] = useState(false);
  if (addon) {
    return (
      <div className="flex">
        <div className="relative flex-1">
          <Input ref={ref} type={visible ? "text" : "password"} className={cn("rounded-r-none pr-10", className)} {...props} />
          <button
            type="button"
            onClick={() => setVisible((value) => !value)}
            aria-label={visible ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
          >
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        <InputAddon>{addon}</InputAddon>
      </div>
    );
  }
  return (
    <div className="relative">
      <Input
        ref={ref}
        type={visible ? "text" : "password"}
        className={cn("pr-11", className)}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((value) => !value)}
        aria-label={visible ? "Hide password" : "Show password"}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
      >
        {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
});
PasswordInput.displayName = "PasswordInput";

/** The grey icon box at the right end of a field (the exchange layout's sign-in). */
export function InputAddon({ children }) {
  return <span className="flex w-[34px] shrink-0 items-center justify-center rounded-r-[4px] border border-l-0 border-input bg-muted text-foreground">{children}</span>;
}
