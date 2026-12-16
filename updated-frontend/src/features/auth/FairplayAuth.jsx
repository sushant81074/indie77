import { useEffect, useState } from "react";
import { ChevronDown, Menu, RefreshCw, ScrollText } from "lucide-react";
import { Link, Outlet } from "react-router-dom";

import stadium from "@/assets/auth/fairplay-stadium.svg";
import { holdMode, useBrand } from "@/config/brand";
import { useSignupOpen } from "@/config/site";
import { RulesDialog } from "@/features/sports/RulesDialog";
import { notifyInfo } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { LogoMark } from "@/ui/logo-mark";

// Fairplay's sign-in pages, after the reference's: a black top bar (menu, wordmark, Refresh and
// Rules pills; language and country, an orange LOGIN and a green REGISTER on the right), a
// floodlit stadium behind (our own drawing, `assets/auth/fairplay-stadium.svg`), and a dark card
// with an orange edge holding the wordmark and the form. Always dark, as the reference is; the
// player's light/dark choice comes back on leaving.

/** A wa.me chat link, optionally with a message ready to send. */
export const waLink = (number, text) => `https://wa.me/${String(number).replace(/\D/g, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

/**
 * Where "Register" goes: the sign-up page when sign-up is open, else the brand's WhatsApp, else
 * the sign-up page all the same (it says sign-up is closed and how to get an account), so every
 * panel has its Register button, as its reference does.
 */
export function useRegisterTarget() {
  const signupOpen = useSignupOpen();
  const whatsapp = useBrand((brand) => brand.support?.whatsapp);
  if (!signupOpen && whatsapp) return { href: waLink(whatsapp) };
  return { to: "/register" };
}

/** A link to a page or an outside address; with no target, a button that says what is missing. */
export function TargetLink({ target, missing, className, children, ...rest }) {
  if (target?.to) {
    return (
      <Link to={target.to} className={className} {...rest}>
        {children}
      </Link>
    );
  }
  if (target?.href) {
    return (
      <a href={target.href} target="_blank" rel="noreferrer" className={className} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" onClick={() => notifyInfo(missing)} className={className} {...rest}>
      {children}
    </button>
  );
}

const PILL = "flex h-9 items-center gap-1.5 rounded-full border border-primary px-4 text-[13px] font-semibold uppercase tracking-wide text-white transition-colors hover:bg-primary/15";
const SELECT = "h-10 appearance-none rounded-[4px] border border-white/60 bg-black pl-3 pr-8 text-[15px] text-white outline-none focus:border-primary";

function Picker({ label, options }) {
  return (
    <label className="relative hidden lg:block">
      <span className="sr-only">{label}</span>
      <select aria-label={label} className={SELECT} defaultValue={options[0]}>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 size-4 -translate-y-1/2 text-white" />
    </label>
  );
}

export function FairplayAuthFrame() {
  const register = useRegisterTarget();
  const [rules, setRules] = useState(false);
  useEffect(() => holdMode("dark"), []);

  return (
    <div className="flex min-h-screen flex-col bg-black text-white">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-2 bg-black px-2 sm:px-4 md:h-16">
        <Link to="/" aria-label="Back to the lobby" className="flex size-9 items-center justify-center">
          <Menu className="size-7" />
        </Link>
        <Link to="/" className="flex shrink-0 items-center">
          <LogoMark size="md" className="h-7 max-w-[104px] text-[18px] sm:h-9 sm:max-w-[140px]" />
        </Link>
        <div className="ml-2 hidden items-center gap-2 md:flex">
          <button type="button" onClick={() => window.location.reload()} className={PILL}>
            <RefreshCw className="size-3.5" />
            Refresh
          </button>
          <button type="button" onClick={() => setRules(true)} className={PILL}>
            <ScrollText className="size-3.5" />
            Rules
          </button>
        </div>
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2.5">
          <Picker label="Language" options={["English"]} />
          <Picker label="Country" options={["IN"]} />
          <Link to="/login" className="flex h-9 items-center rounded-full bg-primary px-4 text-[13px] font-bold uppercase text-white hover:brightness-110 sm:h-11 sm:px-7 sm:text-base">
            Login
          </Link>
          <TargetLink target={register} missing="Ask your admin or agent for an account." className="flex h-9 items-center rounded-full bg-[#4caf50] px-4 text-[13px] font-bold uppercase text-white hover:brightness-110 sm:h-11 sm:px-6 sm:text-base">
            Register
          </TargetLink>
        </div>
      </header>
      <main className="relative flex flex-1 justify-center bg-[#0b1530] bg-cover bg-center px-3 pb-10 pt-3 sm:pt-3" style={{ backgroundImage: `url(${stadium})` }}>
        <div className="h-fit w-full max-w-[470px] rounded-[4px] border border-primary bg-black/80 px-5 pb-7 pt-5 shadow-[0_10px_40px_rgba(0,0,0,.55)] sm:px-7">
          <Link to="/" className="mb-6 flex justify-center">
            <LogoMark size="xl" className="h-[60px] max-w-[260px] text-[40px] sm:h-[72px] sm:max-w-[290px]" />
          </Link>
          <Outlet />
        </div>
      </main>
      <RulesDialog open={rules} onOpenChange={setRules} />
    </div>
  );
}

// Small round marks of our own for the "Or Login With" row (a plain "f", a paper plane, a camera).
const SOCIALS = [
  {
    key: "facebook",
    label: "Facebook",
    className: "bg-[#3b5bdb]",
    icon: <path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H8v3h2.5V21z" fill="#fff" />,
  },
  {
    key: "telegram",
    label: "Telegram",
    className: "bg-[#2aa3df]",
    icon: <path d="M4.5 11.6 18.6 6c.7-.3 1.3.2 1.1 1.2l-2.4 11.3c-.2.8-.7 1-1.4.6l-3.6-2.7-1.8 1.7c-.2.2-.4.4-.8.4l.3-3.7 6.6-6c.3-.3-.1-.4-.4-.2l-8.2 5.2-3.5-1.1c-.8-.2-.8-.8.2-1.1z" fill="#fff" />,
  },
  {
    key: "instagram",
    label: "Instagram",
    className: "bg-[radial-gradient(circle_at_30%_110%,#fdd04b_0%,#f56040_35%,#c13584_65%,#5851db_100%)]",
    icon: (
      <g fill="none" stroke="#fff" strokeWidth="1.9">
        <rect x="5" y="5" width="14" height="14" rx="4" />
        <circle cx="12" cy="12" r="3.3" />
        <circle cx="16.4" cy="7.6" r=".6" fill="#fff" stroke="none" />
      </g>
    ),
  },
];

/** The "Or Login With" row: each mark opens the brand's own page there, when it has one. */
export function SocialRow() {
  const support = useBrand((brand) => brand.support ?? {});
  const urlOf = (key) => {
    const value = support[key];
    if (!value) return null;
    if (/^https?:\/\//i.test(value)) return value;
    return key === "telegram" ? `https://t.me/${String(value).replace(/^@/, "")}` : null;
  };
  return (
    <div className="flex justify-center gap-3">
      {SOCIALS.map(({ key, label, className, icon }) => (
        <TargetLink key={key} target={urlOf(key) && { href: urlOf(key) }} missing={`${label} isn't set up for this site yet.`} aria-label={label} className={cn("flex size-8 items-center justify-center rounded-full transition hover:brightness-110", className)}>
          <svg viewBox="0 0 24 24" className="size-[22px]" aria-hidden="true">
            {icon}
          </svg>
        </TargetLink>
      ))}
    </div>
  );
}
