import { Link, Outlet } from "react-router-dom";
import { Gift, Gamepad2, Wallet } from "lucide-react";

import { Footer } from "@/app/layout/exchange/Footer";
import { useExchange, useSkin } from "@/config/brand";
import { FairplayAuthFrame } from "@/features/auth/FairplayAuth";
import { HyperAuthFrame } from "@/features/auth/HyperAuth";
import { CasinoAuthFrame } from "@/features/auth/CasinoAuth";
import { isCasinoSkin } from "@/config/casino-skins";
import { brand, findGame } from "@/config/catalog";
import { cn } from "@/lib/utils";
import { LogoMark } from "@/ui/logo-mark";

// Missing ids are skipped so a catalog change can never break the sign-in pages.
const showcase = ["aviator", "table-dragontiger", "table-andarbahar", "jetx"].map(findGame).filter(Boolean);

const highlights = [
  { icon: Gamepad2, label: "Lottery, crash, card and instant games" },
  { icon: Wallet, label: "Deposit and withdraw from one wallet" },
  { icon: Gift, label: "Invite friends from Promotions" },
];

// Split screen: brand showcase on wide screens, form card on the right.
// The exchange layout: an accent page, the wordmark, a white card with the
// form, and the coloured bar at the foot. The skins: 1xbt a rounded card on its navy page,
// Fairplay its own frame (FairplayAuth.jsx): the top bar, a stadium and a dark card with an orange edge;
// Hyper.EX.69 its sign-in box over the dimmed page (HyperAuth.jsx).
export function AuthLayout() {
  const exchange = useExchange();
  const skin = useSkin();
  if (skin === "fairplay") return <FairplayAuthFrame />;
  if (skin === "hyper") return <HyperAuthFrame />;
  if (isCasinoSkin(skin)) return <CasinoAuthFrame />;
  if (exchange) {
    return (
      <div className="flex min-h-screen flex-col bg-[linear-gradient(hsl(var(--auth-start,var(--primary))),hsl(var(--auth-end,var(--saffron-light))))]">
        <main className="flex flex-1 flex-col items-center px-4 pb-10 pt-6 sm:pt-4">
          <Link to="/" className="mb-6 mt-2">
            <LogoMark size="xl" className="h-[62px] max-w-[260px] text-[34px] sm:h-[80px] sm:max-w-[320px] sm:text-[56px]" />
          </Link>
          <div className="w-full max-w-[350px] rounded-[4px] bg-background p-4 text-foreground shadow-[0_0_5px_0_#fff] onex:max-w-[380px] onex:rounded-lg onex:bg-sk-row onex:p-5 onex:text-sk-row-fg onex:shadow-[0_8px_30px_rgba(0,0,0,.25)]">
            <Outlet />
          </div>
        </main>
        <Footer />
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 min-h-screen bg-background lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <aside className="relative hidden overflow-hidden border-r bg-sidebar lg:flex lg:flex-col">
        <div className="absolute inset-0 bg-felt" />
        <div className="absolute -left-40 top-1/3 size-[520px] rounded-full bg-primary/10 blur-[120px]" />

        <div className="relative flex h-full flex-col justify-between p-12 xl:p-16">
          <Link to="/" className="flex items-center gap-3">
            <LogoMark size="lg" />
          </Link>

          <div className="space-y-10">
            <div className="max-w-lg space-y-4">
              <h2 className="text-4xl font-bold leading-[1.1] xl:text-5xl">
                Every table, <span className="text-gold-gradient">one lobby.</span>
              </h2>
              <ul className="space-y-3">
                {highlights.map(({ icon: Icon, label }) => (
                  <li key={label} className="flex items-center gap-3 text-sm text-muted-foreground">
                    <span className="flex size-8 items-center justify-center rounded-lg border bg-card text-primary">
                      <Icon className="size-4" />
                    </span>
                    {label}
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid max-w-xl grid-cols-4 gap-3">
              {showcase.map((game, index) => (
                <div key={game.id} className="overflow-hidden rounded-xl border shadow-card" style={{ transform: `translateY(${index % 2 ? 18 : 0}px)` }}>
                  <img src={game.art} alt={game.name} className="aspect-[3/4] w-full object-cover" />
                </div>
              ))}
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} {brand.name}
          </p>
        </div>
      </aside>

      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-[440px]">
          <Link to="/" className="mb-8 flex items-center justify-center gap-3 lg:hidden">
            <LogoMark size="lg" />
          </Link>
          <Outlet />
        </div>
      </main>
    </div>
  );
}

/** The form's heading. In the exchange layout it is centred in the accent, with an optional icon after it. */
export function AuthHeader({ title, description, icon: Icon, iconClassName }) {
  const exchange = useExchange();
  if (exchange) {
    return (
      <div className="mb-4 space-y-1 text-center">
        <h1 className="flex items-center justify-center gap-1.5 font-sans text-[22px] font-normal text-primary">
          {title}
          {Icon && <Icon className={cn("size-5 fill-current", iconClassName)} />}
        </h1>
        {description && <div className="text-[13px] text-muted-foreground">{description}</div>}
      </div>
    );
  }
  return (
    <div className="mb-8 space-y-2">
      <h1 className="text-3xl font-bold">{title}</h1>
      {description && <div className="text-sm text-muted-foreground">{description}</div>}
    </div>
  );
}
