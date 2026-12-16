// The casino family's colours, shared by the build script (scripts/make-casino-skins.mjs) and the
// running site (config/brand.js), so a client's colours can come from either:
//   - scripts/casino-palettes.mjs, built into the stylesheet (each client's own theme), or
//   - the brand's `colors` field (the control panel), laid over the theme while the site runs.
//
// A palette has these colours (#rrggbb); derivePalette() fills in any that are missing from the
// two that matter most, `page` and `primary`, so a new client can start from just those:
//   page     the page             bar / barFg   the top bar and its text
//   panel    cards, side menus    head          active rows, card heads, hover
//   btn/btnFg  the plain button   edge          outlines, input edges
//   line     dividers             cell          wells (inputs, price boxes on dark)
//   text     body text            heading       titles and strong text      sub   quiet text
//   primary/primaryFg  the brand's main colour (Sign Up / Log In, tabs)
//   alt/altFg          its second colour (live badges, the second button)
//   odds     prices               back / lay    exchange back and lay boxes
//   ink      the primary as text on the page (darkened in light mode when the primary is pale)
//   success / danger

const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));

export function hexHsl(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return { h, s, l };
}

export function hslHex({ h, s, l }) {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
  return `#${[f(0), f(8), f(4)].map((x) => x.toString(16).padStart(2, "0")).join("")}`;
}

/** "h s% l%", the form the stylesheet's variables take. */
export const hslVar = (hex) => {
  const { h, s, l } = hexHsl(hex);
  return `${Math.round(h)} ${Math.round(s * 1000) / 10}% ${Math.round(l * 1000) / 10}%`;
};

const isHex = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

/** Relative luminance (WCAG), for picking text that reads on a colour. */
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const onColour = (hex, dark = "#0b0b0c") => (luminance(hex) > 0.4 ? dark : "#ffffff");

/** Every colour of a palette for `mode`, from the ones given (at least page and primary). */
export function derivePalette(given, mode = "dark") {
  const dark = mode === "dark";
  const primary = isHex(given.primary) ? given.primary : "#f5b400";
  const page0 = isHex(given.page) ? given.page : dark ? "#0c0d10" : "#f4f5f7";
  const P = hexHsl(page0);
  const s = P.s;
  // In light mode a dark page colour gives its hue to a pale page.
  const page = dark ? page0 : P.l > 0.8 ? page0 : hslHex({ h: P.h, s: clamp(s, 0, 0.3), l: 0.96 });
  const at = (dl, sat = s) => hslHex({ h: P.h, s: sat, l: clamp((dark ? P.l : 0.96) + dl, 0.02, 1) });
  const ink = (l) => hslHex({ h: P.h, s: clamp(s, 0, 0.12), l });
  const Q = hexHsl(primary);
  const out = dark
    ? {
        page,
        bar: at(0.035),
        panel: at(0.06),
        head: at(0.1),
        btn: at(0.13),
        edge: at(0.22),
        line: at(0.09),
        cell: at(0.015),
        text: ink(0.84),
        heading: ink(0.96),
        sub: ink(0.58),
        odds: luminance(primary) < 0.12 ? hslHex({ ...Q, l: 0.62 }) : primary,
        back: "#8fc3ea",
        lay: "#f0a9b6",
        success: "#2fb36b",
        danger: "#ef4444",
      }
    : {
        page,
        bar: "#ffffff",
        panel: "#ffffff",
        head: at(-0.045),
        btn: at(-0.06),
        edge: at(-0.17),
        line: at(-0.07),
        cell: at(0.02),
        text: ink(0.26),
        heading: ink(0.09),
        sub: ink(0.48),
        odds: luminance(primary) > 0.3 ? hslHex({ ...Q, l: 0.34 }) : primary,
        back: "#a9d3f2",
        lay: "#f6bcc6",
        success: "#1f9d55",
        danger: "#dc2626",
      };
  out.primary = primary;
  out.alt = isHex(given.alt) ? given.alt : dark ? "#ef4444" : "#dc2626";
  out.ink = dark ? (luminance(primary) < 0.12 ? hslHex({ ...Q, l: 0.62 }) : primary) : luminance(primary) > 0.3 ? hslHex({ ...Q, s: Math.min(Q.s, 0.9), l: 0.28 }) : primary;
  // The colours given win, except a page colour for the other mode (it only gave its hue).
  const keep = ([key, v]) => isHex(v) && !(key === "page" && (dark ? hexHsl(v).l > 0.5 : hexHsl(v).l < 0.5));
  Object.assign(out, Object.fromEntries(Object.entries(given).filter(keep)));
  out.barFg = isHex(given.barFg) ? given.barFg : luminance(out.bar) > 0.4 ? ink(0.09) : ink(0.93);
  out.btnFg = isHex(given.btnFg) ? given.btnFg : luminance(out.btn) > 0.4 ? ink(0.12) : ink(0.92);
  out.primaryFg = isHex(given.primaryFg) ? given.primaryFg : onColour(out.primary, dark ? out.page : "#0b0b0c");
  out.altFg = isHex(given.altFg) ? given.altFg : onColour(out.alt);
  return out;
}

const contrast = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

/**
 * The light look made from the dark one by swapping its two main colours: the accent (primary)
 * becomes the top bar and the tint of the page, and the dark main colour becomes the buttons
 * and strong text, with the accent on them. E.g. black + yellow → yellow bar, black buttons with
 * yellow type on a pale yellow page; navy + gold → gold bar, navy buttons. `given` overrides.
 */
export function swapLight(d, given = {}) {
  const A = hexHsl(d.primary);
  const M = hexHsl(d.page);
  // The main colour as a button: a near-black page is lifted a little so it reads as a button.
  const main = hslHex({ h: M.h, s: M.s, l: clamp(M.l, 0.1, 0.32) });
  // A pale tint of the accent for the page and its parts (greys stay grey).
  const sat = clamp(A.s, 0, A.s > 0.15 ? 0.55 : 0.08);
  const tint = (l) => hslHex({ h: A.h, s: sat, l });
  const ink = (l) => hslHex({ h: M.h, s: clamp(M.s, 0, 0.35), l });
  // The accent as the bar; text on it is the main colour when that reads, else white.
  const barFg = contrast(d.primary, main) >= 4 ? main : onColour(d.primary, ink(0.08));
  // On the main-colour buttons the accent, when it reads there; otherwise white.
  const primaryFg = contrast(d.primary, main) >= 4.5 ? d.primary : "#ffffff";
  const out = {
    page: tint(0.955),
    bar: d.primary,
    barFg,
    panel: "#ffffff",
    head: tint(0.91),
    btn: tint(0.89),
    btnFg: ink(0.14),
    edge: tint(0.78),
    line: tint(0.9),
    cell: tint(0.975),
    text: ink(0.24),
    heading: ink(0.1),
    sub: ink(0.45),
    primary: main,
    primaryFg,
    alt: d.alt,
    altFg: d.altFg ?? onColour(d.alt),
    ink: main,
    odds: luminance(d.odds ?? d.primary) > 0.3 ? hslHex({ ...hexHsl(d.odds ?? d.primary), l: 0.34 }) : d.odds ?? d.primary,
    back: "#a9d3f2",
    lay: "#f6bcc6",
    success: "#1f9d55",
    danger: "#dc2626",
  };
  return { ...out, ...Object.fromEntries(Object.entries(given).filter(([, v]) => isHex(v))) };
}

/** The stylesheet variables for a palette `p` in `mode`; `base` gives radius and fonts. */
export function casinoVars(p, mode, base = {}) {
  const dark = mode === "dark";
  const v = hslVar;
  const shade = (hex, dl) => {
    const c = hexHsl(hex);
    return hslVar(hslHex({ ...c, l: clamp(c.l + dl, 0.03, 0.95) }));
  };
  const out = {
    "--background": v(p.page),
    "--foreground": v(p.heading),
    "--card": v(p.panel),
    "--card-foreground": v(p.heading),
    "--popover": v(p.panel),
    "--popover-foreground": v(p.heading),
    "--primary": v(p.primary),
    "--primary-foreground": v(p.primaryFg),
    "--saffron-soft": v(p.primary),
    "--saffron-edge": shade(p.primary, -0.08),
    "--saffron-light": shade(p.primary, 0.08),
    "--secondary": v(p.btn),
    "--secondary-foreground": v(p.btnFg),
    "--slate": v(dark ? p.head : p.panel),
    "--slate-foreground": v(p.heading),
    "--muted": v(p.head),
    "--muted-foreground": v(p.sub),
    "--accent": v(p.head),
    "--accent-foreground": v(p.heading),
    "--destructive": v(p.danger),
    "--destructive-foreground": "0 0% 100%",
    "--success": v(p.success),
    "--success-foreground": dark ? v(p.page) : "0 0% 100%",
    "--border": v(p.line),
    "--input": v(p.edge),
    "--ring": v(p.primary),
    "--sidebar": v(p.panel),
    "--sidebar-foreground": v(p.heading),
    "--sidebar-border": v(p.line),
    "--sidebar-item": v(p.panel),
    "--back": v(p.back),
    // The price boxes are pale in every palette and mode, so their text is always dark.
    "--back-fg": "0 0% 7%",
    "--lay": v(p.lay),
    "--lay-fg": "0 0% 7%",
    "--info": v(p.odds),
    "--row": v(p.panel),
    "--table": v(p.page),
    "--tab": v(p.head),
    "--auth-start": v(p.panel),
    "--auth-end": v(p.page),
    "--sk-frame": v(p.page),
    "--sk-bar": v(p.bar),
    "--sk-bar-fg": v(p.barFg),
    "--sk-panel": v(p.panel),
    "--sk-panel-fg": v(p.heading),
    "--sk-head": v(p.head),
    "--sk-head-fg": v(p.heading),
    "--sk-row": v(p.panel),
    "--sk-row-fg": v(p.heading),
    "--sk-sub": v(p.sub),
    "--sk-cell": v(p.cell),
    "--sk-cell-fg": v(p.heading),
    "--sk-line": v(p.line),
    "--sk-go": v(p.primary),
    "--sk-go-fg": v(p.primaryFg),
    "--sk-blue": v(p.primary),
    "--sk-blue-fg": v(p.primaryFg),
    "--sk-muted": v(p.sub),
    "--sk-tab": v(p.head),
    "--sk-tab-fg": v(p.heading),
    "--sk-side": v(p.panel),
    "--sk-side-fg": v(p.heading),
    "--sk-count": v(p.primary),
    "--sk-count-fg": v(p.primaryFg),
    "--sk-btn": v(p.btn),
    "--sk-btn-fg": v(p.btnFg),
    "--sk-edge": v(p.edge),
    "--sk-text": v(p.text),
    "--sk-odds": v(p.odds),
    "--sk-alt": v(p.alt),
    "--sk-alt-fg": v(p.altFg),
    "--sk-ink": v(p.ink),
  };
  if (base.radius) out["--radius"] = base.radius;
  if (base.font) out["--font-sans"] = base.font;
  if (base.display) out["--font-display"] = base.display;
  if (base.font || base.radius) out["--shadow-card"] = dark ? "0 1px 3px 0 hsl(0 0% 0% / 0.3), 0 1px 2px 0 hsl(0 0% 0% / 0.2)" : "0 1px 3px 0 hsl(0 0% 0% / 0.08), 0 1px 2px 0 hsl(0 0% 0% / 0.05)";
  return out;
}

/**
 * The palette a brand's `colors` field asks for in `mode`, or null. The field is either one set
 * for both modes ({ page, primary, alt, … }) or one per mode ({ dark: {…}, light: {…} }); a set
 * for one mode alone gives the other mode its primary and alt.
 */
export function brandPalette(colors, mode) {
  if (!colors || typeof colors !== "object") return null;
  const split = colors.dark || colors.light;
  const own = split ? colors[mode] : colors;
  const other = split ? colors[mode === "dark" ? "light" : "dark"] : null;
  // Light mode with only dark colours given: the swapped look of those (swapLight).
  if (mode === "light" && !own && other && Object.values(other).some(isHex)) return swapLight(derivePalette(other, "dark"));
  if (mode === "light" && !split && Object.values(colors).some(isHex)) return swapLight(derivePalette(colors, "dark"));
  const given = own ?? (other ? { primary: other.primary, alt: other.alt } : null);
  if (!given || !Object.values(given).some(isHex)) return null;
  // A page colour meant for the other mode is dropped (it would turn a dark site light).
  const seed = { ...given };
  if (!own && seed.page) delete seed.page;
  return derivePalette(seed, mode);
}
