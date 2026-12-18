import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ArrowLeft, CircleUserRound, Headset, Loader2, Lock, ScrollText, Wallet } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";

import { authApi } from "@/api/auth";
import { ExchangeUserMenu } from "@/app/layout/exchange/ExchangeUserMenu";
import { useAuthBackdrop } from "@/app/layout/skins/auth-backdrop";
import { ModeSwitch } from "@/app/layout/skins/ModeSwitch";
import { money, useFunds } from "@/app/layout/skins/parts";
import { usePhoneBar } from "@/app/layout/skins/phone-bar";
import { hrefOf, isOpen } from "@/app/layout/skins/skin-links";
import { useShell } from "@/app/layout/use-shell";
import { useBrand } from "@/config/brand";
import { useWhatsApp } from "@/config/site";
import { exchangeTitle } from "@/config/exchange-nav";
import { TargetLink, useRegisterTarget, waLink } from "@/features/auth/FairplayAuth";
import { sanitizeMobile } from "@/features/auth/schemas";
import { signIn } from "@/features/auth/session";
import { GameMusic } from "@/features/games/music/GameMusic";
import { NativeBack } from "@/features/games/shared/NativeBack";
import { isGameRoute, isGameScreen } from "@/features/games/shared/exit-guard";
import { GameDownNotice } from "@/features/games/shared/game-switch";
import { useLeaveGame } from "@/features/games/shared/use-leave-game";
import { NoticePopup } from "@/features/notice/SiteNotice";
import { notifyInfo } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/ui/sheet";

const HomePage = lazy(() => import("@/features/home/HomePage"));

// Pieces the casino skins' shells share (src/config/casino-skins.js): the header's buttons, the
// balance, the account menu, a sign-in row for the header, the menu drawer's rows, the bar at the
// foot on phones and the page frame. Each shell passes its own classes, so the look stays its own.

export const NO_SUPPORT = "Live support isn't set up for this site yet. Ask your agent.";

/** The drawer and the page's state: the drawer closes whenever the page changes. */
export function useCasinoFrame() {
  const { pathname } = useLocation();
  const [navOpen, setNavOpen] = useShell();
  const [rules, setRules] = useState(false);
  useEffect(() => setNavOpen(false), [pathname, setNavOpen]);
  const game = isGameScreen(pathname);
  const title = exchangeTitle(pathname);
  const bare = /^\/(casino-list|game-list)(\/|$)/.test(pathname) || pathname === "/sports";
  const framed = pathname !== "/" && !bare && !game && !/^\/sports\/[^/]+/.test(pathname) && Boolean(title);
  return { pathname, navOpen, setNavOpen, rules, setRules, game, title, framed };
}

/** Sign in and register, in the skin's own buttons. Register goes to sign-up, WhatsApp, or is left out. */
export function AuthButtons({ loginClass, signupClass, loginLabel = "Log in", signupLabel = "Sign up", className }) {
  const navigate = useNavigate();
  const register = useRegisterTarget();
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <button type="button" onClick={() => navigate("/login")} className={cn("shrink-0 whitespace-nowrap", loginClass)}>
        {loginLabel}
      </button>
      {register && (
        <TargetLink target={register} missing="" className={cn("flex shrink-0 items-center justify-center whitespace-nowrap", signupClass)}>
          {signupLabel}
        </TargetLink>
      )}
    </div>
  );
}

/** Register alone (sign-up, WhatsApp, or nothing when neither is set). */
export function RegisterLink({ className, label = "Sign up" }) {
  const register = useRegisterTarget();
  if (!register) return null;
  return (
    <TargetLink target={register} missing="" className={cn("flex items-center justify-center", className)}>
      {label}
    </TargetLink>
  );
}

/** The balance (to the wallet) and a deposit button beside it. */
export function BalanceDeposit({ boxClass, depositClass, depositLabel: label = "Deposit", compact = false }) {
  const { balance } = useFunds();
  const depositLabel = label;
  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      <Link to="/wallet" className={cn("flex min-w-0 items-center gap-1 whitespace-nowrap tabular-nums", boxClass, "max-[419px]:px-2.5 max-[419px]:text-[13px]")}>
        <span className="opacity-70">₹</span>
        {money(balance)}
      </Link>
      <Link to="/wallet/fund-req" aria-label={depositLabel} className={cn("flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap", depositClass, !compact && "max-[419px]:aspect-square max-[419px]:px-0")}>
        {compact ? (
          <Wallet className="size-[18px]" />
        ) : (
          // Narrow phones: the wallet icon, so the top bar fits beside the logo and balance.
          <>
            <Wallet className="size-[18px] min-[420px]:hidden" />
            <span className="max-[419px]:hidden">{depositLabel}</span>
          </>
        )}
      </Link>
    </div>
  );
}

/** The account icon and its menu (statement, bets, wallet, sound, sign out). */
export function AccountMenu({ className, contentClassName, itemClassName }) {
  return (
    <ExchangeUserMenu
      trigger={
        <button type="button" aria-label="Account" className={cn("flex items-center justify-center", className)}>
          <CircleUserRound className="size-5" />
        </button>
      }
      contentClassName={cn("mt-1 w-52 border-sk-line bg-popover p-1", contentClassName)}
      itemClassName={cn("px-3 py-2 font-semibold", itemClassName)}
    />
  );
}

/** The game's back button, shown in the header while a game is open. */
export function GameBack({ className }) {
  const { pathname } = useLocation();
  const { leave, leaving } = useLeaveGame();
  if (!isGameRoute(pathname)) return null;
  return (
    <button type="button" onClick={leave} disabled={leaving} aria-label="Back to the lobby" className={cn("flex size-10 shrink-0 items-center justify-center disabled:opacity-60", className)}>
      {leaving ? <Loader2 className="size-5 animate-spin" /> : <ArrowLeft className="size-5" />}
    </button>
  );
}

/** Sign in from the header (one field for the mobile number or the user ID, and the password). */
export function InlineLogin({ inputClass, buttonClass, buttonLabel = "Log in", className }) {
  const navigate = useNavigate();
  const form = useForm({ defaultValues: { id: "", password: "" } });
  const submit = async ({ id, password }) => {
    const user = id.trim();
    if (!user || !password) {
      navigate("/login");
      return;
    }
    try {
      const res = /^\d+$/.test(user) ? await authApi.loginWithMobile({ mobile: user, password }) : await authApi.loginWithEmail({ email: user, password });
      if (res.status) {
        signIn(res.access_token, res.referesh_token);
        navigate("/");
      }
    } catch {
      // The API client has already shown the error.
    }
  };
  return (
    <form onSubmit={form.handleSubmit(submit)} noValidate className={cn("flex items-center gap-2", className)}>
      <input
        {...form.register("id", { setValueAs: (value) => (/^[\d\s+-]*$/.test(value) ? sanitizeMobile(value) : value) })}
        placeholder="Mobile or User ID"
        autoComplete="username"
        aria-label="Mobile number or user ID"
        className={inputClass}
      />
      <span className="relative">
        <input {...form.register("password")} type="password" placeholder="Password" autoComplete="current-password" aria-label="Password" className={cn(inputClass, "pr-8")} />
        <Lock className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 opacity-60" />
      </span>
      <button type="submit" disabled={form.formState.isSubmitting} className={buttonClass}>
        {form.formState.isSubmitting ? <Loader2 className="mx-auto size-4 animate-spin" /> : buttonLabel}
      </button>
    </form>
  );
}

/** A menu link: its icon and label, open when it is the page shown. */
export function MenuLink({ link, className, activeClass, iconClass, children, onNavigate }) {
  const { pathname, search } = useLocation();
  const isAuthenticated = useIsAuthenticated();
  const Icon = link.icon;
  const open = isOpen(link, pathname, search);
  return (
    <Link to={hrefOf(link, isAuthenticated)} onClick={onNavigate} aria-current={open ? "page" : undefined} className={cn(className, open && activeClass)}>
      {Icon && <Icon className={cn("size-4 shrink-0", iconClass)} />}
      {children ?? link.label}
      {link.badge && <span className="ml-1 rounded-sm bg-sk-alt px-1 text-[10px] font-bold uppercase leading-4 text-sk-alt-fg">{link.badge}</span>}
    </Link>
  );
}

/** The live support link (the site's WhatsApp, or a note that it isn't set up). */
export function SupportLink({ className, children, onNavigate }) {
  const whatsapp = useWhatsApp();
  if (whatsapp)
    return (
      <a href={waLink(whatsapp)} target="_blank" rel="noreferrer" onClick={onNavigate} className={className}>
        {children ?? (
          <>
            <Headset className="size-4" /> Live Support
          </>
        )}
      </a>
    );
  return (
    <button type="button" onClick={() => notifyInfo(NO_SUPPORT)} className={className}>
      {children ?? (
        <>
          <Headset className="size-4" /> Live Support
        </>
      )}
    </button>
  );
}

/**
 * The menu drawer's body: the skin's menu, then the account's pages (signed in), the rules,
 * support and the light / dark switch.
 */
export function DrawerMenu({ links, rowClass, activeClass, headClass, onNavigate, onRules }) {
  const isAuthenticated = useIsAuthenticated();
  const account = [
    { label: "Wallet", to: "/wallet", icon: Wallet },
    { label: "Statement", to: "/transactions", icon: ScrollText },
    { label: "My Bets", to: "/sports?tab=bets", icon: ScrollText },
  ];
  return (
    <nav aria-label="Menu" className="flex flex-col">
      {links.map((link) => (
        <MenuLink key={link.label} link={link} className={rowClass} activeClass={activeClass} onNavigate={onNavigate} />
      ))}
      {isAuthenticated && (
        <>
          <p className={headClass}>My Account</p>
          {account.map((link) => (
            <MenuLink key={link.label} link={link} className={rowClass} activeClass={activeClass} onNavigate={onNavigate} />
          ))}
        </>
      )}
      <p className={headClass}>Help</p>
      <button type="button" onClick={onRules} className={rowClass}>
        <ScrollText className="size-4 shrink-0" /> Rules
      </button>
      <SupportLink className={rowClass} onNavigate={onNavigate} />
      <ModeSwitch label className={cn(rowClass, "justify-start")} />
    </nav>
  );
}

/** The menu drawer (phones, and wherever the skin has a menu button). */
export function MenuSheet({ open, onOpenChange, side = "left", className, children }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={side} className={cn("w-[290px] overflow-y-auto border-0 p-0", className)} onOpenAutoFocus={(event) => event.preventDefault()}>
        <SheetTitle className="sr-only">Menu</SheetTitle>
        <SheetDescription className="sr-only">Casino, sports and your account</SheetDescription>
        {children}
      </SheetContent>
    </Sheet>
  );
}

/** The bar at the foot on phones: each item is a link, a button (`onClick`) or the raised centre (`center`). */
export function PhoneTabBar({ items, className, itemClass, activeClass, centerClass }) {
  const { pathname, search } = useLocation();
  const isAuthenticated = useIsAuthenticated();
  // The bar's height as --phone-bar, so the bet slips sit above it instead of under it.
  const bar = useRef(null);
  usePhoneBar(bar);
  return (
    <nav ref={bar} aria-label="Quick links" className={cn("fixed inset-x-0 bottom-0 z-40 flex items-end pb-[env(safe-area-inset-bottom)] md:hidden", className)}>
      {items.map((item) => {
        const Icon = item.icon;
        const open = item.to && isOpen(item, pathname, search);
        const body = (
          <>
            <Icon className={cn("size-[22px]", item.center && "size-7")} />
            <span className="text-[11px] leading-none">{item.label}</span>
          </>
        );
        const cls = cn("flex flex-1 flex-col items-center justify-center gap-1", itemClass, open && activeClass, item.center && centerClass);
        if (item.onClick)
          return (
            <button key={item.label} type="button" onClick={item.onClick} className={cls}>
              {body}
            </button>
          );
        return (
          <Link key={item.label} to={hrefOf(item, isAuthenticated)} className={cls}>
            {body}
          </Link>
        );
      })}
    </nav>
  );
}

/** The page: framed under its title on the inner pages, as is on the home, lists and games. */
export function CasinoOutlet({ framed, title, game, className, titleClass, boxClass }) {
  const backdrop = useAuthBackdrop();
  if (backdrop) {
    // Sign-in / register (features/auth/CasinoAuth.jsx): the home under a dialog, or the auth page.
    return (
      <main className={cn("w-full min-w-0 flex-1", className)}>
        <Suspense fallback={null}>{backdrop.kind === "page" ? backdrop.node : <HomePage />}</Suspense>
      </main>
    );
  }
  return (
    <main className={cn("w-full min-w-0 flex-1", game ? "max-w-none overflow-x-clip p-0" : className)}>
      <NoticePopup />
      <GameMusic />
      <NativeBack />
      {framed ? (
        <section className="space-y-3">
          <h1 className={cn("text-xl font-bold text-foreground", titleClass)}>{title}</h1>
          <div className={cn("bg-sk-panel p-2 text-foreground sm:p-4", boxClass)}>
            <Outlet />
          </div>
        </section>
      ) : (
        <Outlet />
      )}
      <GameDownNotice />
    </main>
  );
}

/** The footer: four columns of links, the 18+ line and the copyright (`pills`: Info, Help, Contact above). */
export function ColumnsFooter({ onRules, pills = false, headClass, className }) {
  const { domain, name } = useBrand();
  const cols = [
    ["About Us", [["Promotions", "/promotion"], ["Rules", null], ["Responsible Gaming", null]]],
    ["Help", [["Wallet", "/wallet"], ["Deposit", "/wallet/fund-req"], ["Withdraw", "/wallet/withdraw-req"], ["Statement", "/transactions"]]],
    ["Our Products", [["Sports Betting", "/sports"], ["Virtual Sports", "/sports?sport=VCRICKET"], ["Casino", "/casino-list"], ["Live Casino", "/game-list/live"]]],
    ["Contact Us", [["Live Support", "support"]]],
  ];
  return (
    <footer className={cn("mt-12 border-t border-sk-line pb-24 pt-8 md:pb-10", className)}>
      {pills && (
        <div className="mx-auto mb-8 flex max-w-[1300px] flex-wrap justify-center gap-3 px-4">
          <button type="button" onClick={onRules} className="h-10 rounded-[5px] bg-sk-panel px-6 text-sm font-bold text-foreground hover:brightness-125">
            Info
          </button>
          <Link to="/promotion" className="flex h-10 items-center rounded-[5px] bg-sk-panel px-6 text-sm font-bold text-foreground hover:brightness-125">
            Help
          </Link>
          <SupportLink className="flex h-10 items-center gap-2 rounded-[5px] bg-sk-panel px-6 text-sm font-bold text-foreground hover:brightness-125">
            <Headset className="size-4 text-sk-ink" /> Contact
          </SupportLink>
        </div>
      )}
      <div className="mx-auto grid max-w-[1080px] grid-cols-2 gap-x-6 gap-y-6 px-4 sm:grid-cols-4">
        {cols.map(([title, links]) => (
          <div key={title}>
            <h3 className={cn("mb-2 text-sm font-bold text-foreground", headClass)}>{title}</h3>
            <ul className="space-y-1">
              {links.map(([label, to]) => (
                <li key={label} className="text-xs text-sk-text">
                  {to === "support" ? (
                    <SupportLink className="hover:text-sk-ink">{label}</SupportLink>
                  ) : to ? (
                    <Link to={to} className="hover:text-sk-ink">
                      {label}
                    </Link>
                  ) : label === "Rules" ? (
                    <button type="button" onClick={onRules} className="hover:text-sk-ink">
                      {label}
                    </button>
                  ) : (
                    label
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mx-auto mt-8 flex max-w-[1080px] items-center gap-4 px-4 text-sm font-semibold text-foreground">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-sk-text text-xs font-bold text-sk-text">18+</span>
        <p>Gaming can be addictive. Play for fun and within your limits. Players must be 18 or over.</p>
      </div>
      <p className="mx-auto mt-6 max-w-[1080px] px-4 text-xs uppercase text-sk-text">
        © {new Date().getFullYear()} {name} | {domain || window.location.hostname}. All rights reserved
      </p>
    </footer>
  );
}
