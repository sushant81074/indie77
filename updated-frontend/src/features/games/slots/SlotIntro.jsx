import { useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";

import { Logo } from "@/features/games/art/kit";
import { packUrls, preloadImages } from "@/features/games/slots/slot-assets";
import { SymbolArt } from "@/features/games/slots/SymbolArt";

/** Feature cards from the machine's own rules, for machines whose theme has none. */
function cardsFor(info, art) {
  if (!info) return [];
  const name = (id) => info.symbols.find((s) => s.id === id)?.name ?? "symbols";
  const cards = [];
  if (info.wild && art[info.wild.id]) {
    cards.push({ id: info.wild.id, title: "Wild", note: info.wild.multiplier > 1 ? `Stands in for any pay symbol and multiplies the win x${info.wild.multiplier}` : "Stands in for any pay symbol to complete a line" });
  }
  if (info.scatter && art[info.scatter.id]) {
    const { need, free, prizes } = info.scatter;
    if (free) {
      const spins = typeof free.spins === "object" ? [...new Set(Object.values(free.spins))] : [free.spins];
      cards.push({ id: info.scatter.id, title: "Free spins", note: `${need} or more ${name(info.scatter.id)} award ${spins.join(", ")} free spins` });
    } else if (prizes) cards.push({ id: info.scatter.id, title: "Prize wheel", note: `${need} or more ${name(info.scatter.id)} spin the prize wheel` });
  }
  if (info.coin && art[info.coin.id]) {
    cards.push({ id: info.coin.id, title: "Hold & Win", note: `${info.coin.need} or more coins start ${info.coin.respins} respins; fill the screen for the Grand` });
  }
  if (info.coin?.collector && art.collector) cards.push({ id: "collector", title: "Collector", note: "Lands in Hold & Win and collects every coin on screen" });
  if (info.multiplier_reel) {
    const top = Math.max(...info.multiplier_reel);
    cards.push({ id: "multiplier", glyph: `x${top}`, title: "Multiplier", note: `Every line win is multiplied, up to x${top}` });
  }
  if (info.full_wheel) cards.push({ id: "wheel", glyph: "★", title: "Jackpot wheel", note: "A full screen spins the wheel for a named jackpot" });
  if (info.mystery && art[info.mystery.id]) cards.push({ id: info.mystery.id, title: "Mystery", note: "Every mystery symbol turns into the same pay symbol" });
  if (cards.length < 2 && info.symbols[0] && art[info.symbols[0].id]) cards.unshift({ id: info.symbols[0].id, title: info.symbols[0].name, note: "The top symbol: five on a line pays the most" });
  return cards.slice(0, 3);
}

const MIN_LOAD_MS = 1300;

/**
 * Slots V2 opening: a loader (the machine's name animating in over its
 * landscape, and a progress bar that tracks the config, fonts and textures),
 * then the splash (feature cards, the top win, Play). Shown once per visit.
 */
export function SlotIntro({ theme, art, info, pack, onClose }) {
  const [phase, setPhase] = useState("load");
  const [target, setTarget] = useState(0);
  const barRef = useRef(null);
  const pctRef = useRef(null);
  const logoRef = useRef(null);
  const loadRef = useRef(null);
  const splashRef = useRef(null);
  const shown = useRef({ v: 0 });
  const started = useRef(performance.now());
  const parts = useRef({ images: 0, fonts: 0 });

  // What has to arrive: every texture of the pack, the fonts, and the machine's config.
  useEffect(() => {
    const urls = packUrls(pack);
    const total = urls.length;
    if (!total) parts.current.images = 1;
    preloadImages(urls, (done) => {
      parts.current.images = done / total;
      setTarget((t) => t + 0.0001); // re-run the sum below
    });
    (document.fonts?.ready ?? Promise.resolve()).then(() => {
      parts.current.fonts = 1;
      setTarget((t) => t + 0.0001);
    });
  }, [pack]);
  const progress = Math.min(1, parts.current.images * 0.55 + parts.current.fonts * 0.2 + (info ? 0.25 : 0));

  // The logo's entrance and its shine.
  useLayoutEffect(() => {
    const tl = gsap.timeline();
    tl.fromTo(logoRef.current, { scale: 0.45, opacity: 0, y: 24, filter: "blur(10px)" }, { scale: 1, opacity: 1, y: 0, filter: "blur(0px)", duration: 0.9, ease: "back.out(1.7)" }).to(logoRef.current, { scale: 1.04, duration: 1.2, yoyo: true, repeat: -1, ease: "sine.inOut" });
    return () => tl.kill();
  }, []);

  // The bar eases toward what has loaded; at 100% (and the minimum time) the splash comes in.
  useEffect(() => {
    if (phase !== "load") return undefined;
    const tween = gsap.to(shown.current, {
      v: progress,
      duration: 0.5,
      ease: "power1.out",
      onUpdate: () => {
        if (barRef.current) barRef.current.style.transform = `scaleX(${shown.current.v})`;
        if (pctRef.current) pctRef.current.textContent = `${Math.round(shown.current.v * 100)}%`;
      },
    });
    if (progress < 1) return () => tween.kill();
    const wait = Math.max(0, MIN_LOAD_MS - (performance.now() - started.current)) + 350;
    const timer = setTimeout(() => setPhase("splash"), wait);
    return () => {
      tween.kill();
      clearTimeout(timer);
    };
  }, [progress, phase, target]);

  // Splash entrance: cards rise one after another.
  useLayoutEffect(() => {
    if (phase !== "splash" || !splashRef.current) return undefined;
    const tl = gsap.timeline();
    tl.fromTo(splashRef.current.querySelectorAll("[data-card]"), { y: 40, opacity: 0, rotateX: -35 }, { y: 0, opacity: 1, rotateX: 0, duration: 0.55, stagger: 0.12, ease: "back.out(1.6)" }).fromTo(
      splashRef.current.querySelectorAll("[data-after]"),
      { y: 16, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.4, stagger: 0.08 },
      "-=0.2",
    );
    return () => tl.kill();
  }, [phase]);

  const close = () => {
    if (phase !== "splash") return;
    gsap.to(loadRef.current, { opacity: 0, scale: 1.04, duration: 0.35, ease: "power2.in", onComplete: onClose });
  };
  useEffect(() => {
    if (phase !== "splash") return undefined;
    const key = (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), close());
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const cards = theme.intro ?? cardsFor(info, art);
  const tex = pack?.textures ?? {};
  const backdrop = tex.bg_loading ?? tex.bg_main;
  const backdropPortrait = tex.bg_loading_portrait ?? tex.bg_main_portrait;
  const logoArt = tex.logo;

  return (
    <div ref={loadRef} className="absolute inset-0 z-40 flex flex-col items-center justify-center overflow-hidden px-3 text-center" style={{ background: theme.bg, containerType: "size" }}>
      {backdrop || backdropPortrait ? (
        <picture>
          {backdropPortrait && <source media="(orientation: portrait)" srcSet={backdropPortrait} />}
          <img src={backdrop ?? backdropPortrait} alt="" className="absolute inset-0 size-full object-cover" />
        </picture>
      ) : (
        theme.scene
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/5 to-black/75" />

      <div ref={logoRef} className={phase === "splash" ? "relative mb-[clamp(8px,2.5vh,22px)] transition-[font-size] duration-500" : "relative"}>
        {logoArt ? (
          <img src={logoArt} alt={theme.title} className={phase === "splash" ? "w-[min(62cqw,420px)]" : "w-[min(78cqw,560px)]"} />
        ) : (
          <Logo font={theme.font} finish={theme.finish} className={phase === "splash" ? "slot-logo-shine text-[clamp(28px,8cqw,60px)]" : "slot-logo-shine text-[clamp(36px,11cqw,84px)]"}>
            <span style={{ filter: theme.titleGlow || undefined }}>{theme.title}</span>
          </Logo>
        )}
      </div>

      {phase === "load" ? (
        <div className="relative mt-[clamp(18px,6vh,48px)] w-[min(70cqw,440px)]">
          {tex.loader_bar_frame ? (
            // The pack's bar: a 900 x 60 frame with the 880 x 40 fill growing inside it.
            <div className="relative aspect-[900/60] w-full bg-[length:100%_100%] bg-no-repeat px-[1.1%] py-[1.1%]" style={{ backgroundImage: `url(${tex.loader_bar_frame})` }}>
              <div ref={barRef} className="h-full origin-left bg-[length:100%_100%] bg-no-repeat" style={{ transform: "scaleX(0)", backgroundImage: tex.loader_bar_fill ? `url(${tex.loader_bar_fill})` : undefined, background: tex.loader_bar_fill ? undefined : theme.accent }} />
            </div>
          ) : (
            <div className="slot-loader-frame relative h-3.5 overflow-hidden rounded-full p-[3px]" style={{ "--edge": theme.edge ?? "#fbbf24" }}>
              <div ref={barRef} className="slot-loader-fill h-full origin-left rounded-full" style={{ transform: "scaleX(0)", "--fill": theme.accent ?? "#fbbf24" }} />
            </div>
          )}
          <p className="mt-2 flex justify-between text-[11px] font-bold uppercase tracking-[.25em] text-white/70">
            <span>Loading</span>
            <span ref={pctRef} className="tabular-nums">
              0%
            </span>
          </p>
        </div>
      ) : (
        <div ref={splashRef} className="relative flex w-full flex-col items-center [perspective:800px]">
          <div className="flex w-full max-w-[640px] flex-wrap items-stretch justify-center gap-[clamp(8px,2vw,16px)]">
            {cards.map((card) => (
              <div key={card.id} data-card className="flex w-[clamp(96px,28cqw,190px)] flex-col rounded-2xl p-[2px] shadow-[0_10px_30px_rgba(0,0,0,.45)]" style={{ background: theme.frame }}>
                <div className="slot-glass flex size-full flex-col items-center gap-1 rounded-[14px] px-2 pb-2.5 pt-3">
                  <div className="size-[clamp(58px,16cqw,110px)]">
                    {card.glyph ? (
                      <div className="flex size-full items-center justify-center rounded-full border-4 border-amber-100/80 bg-[radial-gradient(circle_at_35%_30%,#fff7c2,#f59e0b_55%,#92400e)] font-['Lilita_One'] text-[clamp(22px,6cqw,42px)] text-amber-950 shadow-[0_0_24px_rgba(251,191,36,.6)]">{card.glyph}</div>
                    ) : (
                      <SymbolArt art={art} pack={pack} id={card.id} />
                    )}
                  </div>
                  <p className="ga-gold-text font-['Cinzel'] text-[clamp(11px,2.6cqw,16px)] font-black uppercase leading-tight">{card.title}</p>
                  <p className="text-[clamp(9px,2.1cqw,12px)] font-semibold leading-snug text-amber-50/85">{card.note}</p>
                </div>
              </div>
            ))}
          </div>
          {info?.max_multiplier > 0 && (
            <p data-after className="slot-maxwin mt-[clamp(10px,2.6vh,22px)] font-['Lilita_One'] text-[clamp(18px,5cqw,34px)] uppercase leading-none">
              Win up to {Math.floor(info.max_multiplier).toLocaleString("en-IN")}x
            </p>
          )}
          {tex.btn_play ? (
            <button type="button" data-after onClick={close} autoFocus aria-label="Play" className="slot-art slot-art-bare mt-[clamp(12px,3vh,26px)] aspect-[240/240] h-[clamp(64px,14cqw,110px)]" style={{ "--art": `url(${tex.btn_play})` }}>
              <span>Play</span>
            </button>
          ) : (
            <button type="button" data-after onClick={close} autoFocus className="slot-play-btn mt-[clamp(12px,3vh,26px)] rounded-full px-12 py-3 font-['Lilita_One'] text-xl uppercase tracking-wider text-amber-950 sm:text-2xl">
              Play
            </button>
          )}
        </div>
      )}
    </div>
  );
}
