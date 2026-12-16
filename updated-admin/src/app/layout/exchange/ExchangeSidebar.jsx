import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Link, NavLink, useLocation } from "react-router-dom";

import { useNavSections } from "@/config/navigation";
import { cn } from "@/lib/utils";
import { LogoMark } from "@/ui/logo-mark";

// The exchange layout's left column: each section is a coloured header that
// folds, with grey rows under it.
const row = ({ isActive }) =>
  cn(
    "flex h-[28px] items-center gap-2 border-b border-sidebar-border bg-sidebar-item px-3 text-sm text-sidebar-foreground transition-colors onex:h-9 onex:border-sk-line onex:bg-sk-side onex:text-sk-side-fg fp:h-9 fp:border-transparent fp:bg-transparent fp:text-sk-side-fg ck:h-10 ck:rounded-full ck:border-0 ck:bg-transparent ck:px-3 ck:text-[15px] ck:font-semibold ck:text-sk-side-fg",
    isActive ? "font-bold brightness-[.88] onex:text-sk-panel-fg onex:brightness-100 fp:text-primary fp:brightness-100 ck:bg-sk-head ck:brightness-100" : "hover:brightness-90 onex:hover:bg-sk-head/60 onex:hover:brightness-100 fp:hover:text-primary fp:hover:brightness-100 ck:hover:bg-sk-head ck:hover:brightness-100",
  );

function Section({ section, onNavigate }) {
  const { pathname } = useLocation();
  // Short sections start open; long game lists start folded unless one of their pages is open.
  const [open, setOpen] = useState(() => section.items.length <= 6 || section.items.some((item) => item.to !== "/" && pathname.startsWith(item.to)));
  return (
    <div>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex h-[30px] w-full items-center justify-between bg-primary px-[6px] text-left text-base text-primary-foreground onex:h-9 onex:bg-sk-bar onex:px-3 onex:text-sm onex:font-medium onex:uppercase onex:text-sk-bar-fg fp:h-9 fp:bg-transparent fp:px-3 fp:text-[15px] fp:font-bold fp:text-sk-side-fg ck:mt-1 ck:h-8 ck:rounded-full ck:bg-transparent ck:px-3 ck:text-xs ck:font-semibold ck:text-sk-sub">
        <span className="fp:border-b-2 fp:border-primary fp:pb-0.5">{section.title}</span>
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
      </button>
      {open &&
        section.items.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} onClick={onNavigate} className={row}>
            <Icon className="size-[15px] shrink-0" />
            <span className="truncate">{label}</span>
          </NavLink>
        ))}
    </div>
  );
}

/** `withLogo` heads it with the logo bar (the phone drawer). */
export function ExchangeSidebar({ onNavigate, withLogo = false }) {
  const sections = useNavSections();
  return (
    <div className="flex h-full flex-col overflow-hidden bg-sidebar onex:rounded-lg onex:bg-sk-panel fp:rounded-[15px] fp:border-[1.5px] fp:border-primary fp:bg-sk-side ck:rounded-2xl ck:border-t ck:border-sk-edge ck:bg-sk-panel ck:shadow-card">
      {withLogo && (
        <Link to="/" onClick={onNavigate} className="flex h-[54px] shrink-0 items-center gap-2 bg-primary px-3 onex:bg-sk-frame fp:bg-sk-frame ck:bg-sk-panel">
          <LogoMark size="sm" />
        </Link>
      )}
      <nav className="flex-1 overflow-y-auto scrollbar-thin ck:p-2" aria-label="Admin sections">
        {sections.map((section) => (
          <Section key={section.title} section={section} onNavigate={onNavigate} />
        ))}
      </nav>
    </div>
  );
}
