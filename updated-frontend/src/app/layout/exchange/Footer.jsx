import { useBrand } from "@/config/brand";

/** The coloured bar at the foot of every page (and of the sign-in pages) in the exchange layout. */
export function Footer() {
  const { name, domain } = useBrand();
  return (
    <footer className="flex flex-wrap items-center gap-x-6 gap-y-1 bg-primary px-2 py-1 text-primary-foreground onex:bg-sk-bar onex:text-sk-bar-fg fp:border-t fp:border-primary fp:bg-sk-frame fp:text-sk-bar-fg sm:px-3">
      <nav className="flex gap-4 text-sm font-bold">
        <span>Terms and Conditions</span>
        <span>Responsible Gaming</span>
      </nav>
      <p className="flex-1 text-center text-2xl font-bold">24X7 Support</p>
      <p className="w-full text-center text-xs opacity-90 sm:w-auto">
        © {new Date().getFullYear()} {domain || window.location.hostname || name}
      </p>
    </footer>
  );
}
