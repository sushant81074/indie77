import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { assetUrl } from "@/config/env";
import { useBanners } from "@/config/site";
import { cn } from "@/lib/utils";

// The home banners the admin uploads (admin panel → Player site → Banners; the images live in
// S3). Every skin's home puts its banner spot in a <BannerSlot>: with uploaded banners they are
// shown there, turning every six seconds; with none, the skin's own drawn banner is.

const ROTATE_MS = 6000;

/** Opens a banner's link: a site path ("/casino-list") in the app, a web address in a new tab. */
function useOpen() {
  const navigate = useNavigate();
  return (link) => {
    if (!link) return;
    if (link.startsWith("/")) navigate(link);
    else window.open(link, "_blank", "noopener,noreferrer");
  };
}

export function SiteBanners({ banners, className }) {
  const open = useOpen();
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (banners.length < 2) return undefined;
    const id = setInterval(() => setAt((i) => (i + 1) % banners.length), ROTATE_MS);
    return () => clearInterval(id);
  }, [banners.length]);
  const shown = at % banners.length;
  return (
    <section aria-label="Offers" className={cn("relative overflow-hidden rounded-lg bg-black/20", className)}>
      <div className="flex h-full transition-transform duration-700 ease-out" style={{ transform: `translateX(-${shown * 100}%)` }}>
        {banners.map((banner, i) => (
          <button
            key={banner.id}
            type="button"
            onClick={() => open(banner.link)}
            disabled={!banner.link}
            aria-hidden={i !== shown}
            tabIndex={i === shown ? 0 : -1}
            className="relative block h-full w-full shrink-0 disabled:cursor-default"
          >
            <img src={assetUrl(banner.image)} alt={banner.title || ""} loading={i === 0 ? "eager" : "lazy"} className="h-full w-full object-cover" />
          </button>
        ))}
      </div>
      {banners.length > 1 && (
        <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1.5">
          {banners.map((banner, i) => (
            <button key={banner.id} type="button" aria-label={`Show banner ${i + 1}`} onClick={() => setAt(i)} className={cn("h-1.5 rounded-full bg-white/50 shadow transition-all", i === shown ? "w-5 bg-white" : "w-1.5")} />
          ))}
        </div>
      )}
    </section>
  );
}

/**
 * A skin's banner spot: the uploaded banners when there are any (sized by `className`, e.g. the
 * skin's own height and corners), else `children` (the skin's drawn banner).
 */
export function BannerSlot({ className, children }) {
  const banners = useBanners();
  if (banners.length === 0) return children ?? null;
  return <SiteBanners banners={banners} className={className} />;
}
