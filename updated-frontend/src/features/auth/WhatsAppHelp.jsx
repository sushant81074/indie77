import { MessageCircle } from "lucide-react";

import { brand } from "@/config/catalog";
import { useWhatsApp } from "@/config/site";
import { waLink } from "@/features/auth/FairplayAuth";
import { cn } from "@/lib/utils";

// When a code can't be sent, the player gets an ID from an agent on the site's WhatsApp instead.
// The number is set in the admin panel (Player site → Player accounts → WhatsApp for IDs and
// help); without one, the brand's support WhatsApp (super admin → client → Brand). An agent then
// makes the account in the admin panel. Nothing shows when neither is set.

/** WhatsApp fallback box; `mobile` is put in the ready-made message. `help`: for login, not a new ID. */
export function WhatsAppHelp({ title, text, mobile, help = false, className }) {
  const whatsapp = useWhatsApp();
  if (!whatsapp) return null;
  const ask = help ? `Hi, I need help logging in to ${brand.name}.` : `Hi, I'd like a ${brand.name} ID.`;
  const message = `${ask}${mobile ? ` My mobile number is ${mobile}.` : ""}`;
  return (
    <div role="status" className={cn("rounded-lg border border-[#25d366]/40 bg-[#25d366]/10 p-4 text-center", className)}>
      <p className="text-sm font-semibold text-foreground">{title}</p>
      {text && <p className="mt-1 text-xs text-muted-foreground">{text}</p>}
      <a
        href={waLink(whatsapp, message)}
        target="_blank"
        rel="noreferrer"
        className="mt-3 flex h-11 items-center justify-center gap-2 rounded-lg bg-[#25d366] text-sm font-bold uppercase text-white hover:brightness-110"
      >
        <MessageCircle className="size-5" />
        {help ? "Get help on WhatsApp" : "Get your ID on WhatsApp"}
      </a>
    </div>
  );
}


/**
 * "Get your ready-made ID from WhatsApp" and a green Whatsapp Now button, on the login and register
 * screens of every layout (the admin's number, else the brand's). Nothing when neither is set.
 */
export function WhatsAppNow({ className, rounded = "rounded-lg" }) {
  const whatsapp = useWhatsApp();
  if (!whatsapp) return null;
  return (
    <div className={cn("mt-5", className)}>
      <p className="text-center text-sm text-muted-foreground">Get your ready-made ID from WhatsApp</p>
      <a
        href={waLink(whatsapp, `Hi, I'd like a ${brand.name} ID.`)}
        target="_blank"
        rel="noreferrer"
        className={cn("mt-2 flex h-11 w-full items-center justify-center gap-2 bg-[#25d366] text-sm font-bold uppercase text-white transition-[filter] hover:brightness-110", rounded)}
      >
        <MessageCircle className="size-5" />
        Whatsapp Now
      </a>
    </div>
  );
}
