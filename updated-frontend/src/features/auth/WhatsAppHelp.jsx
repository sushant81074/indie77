import { MessageCircle } from "lucide-react";

import { useBrand } from "@/config/brand";
import { brand } from "@/config/catalog";
import { useSite } from "@/config/site";
import { waLink } from "@/features/auth/FairplayAuth";
import { cn } from "@/lib/utils";

// When a code can't be sent, the player gets an ID from an agent on the site's WhatsApp instead.
// The number is set in the admin panel (Player site → Player accounts → WhatsApp for IDs and
// help); without one, the brand's support WhatsApp (super admin → client → Brand). An agent then
// makes the account in the admin panel. Nothing shows when neither is set.

/** WhatsApp fallback box; `mobile` is put in the ready-made message. `help`: for login, not a new ID. */
export function WhatsAppHelp({ title, text, mobile, help = false, className }) {
  const own = useSite((site) => site.help_whatsapp);
  const support = useBrand((b) => b.support?.whatsapp);
  const whatsapp = own || support;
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

