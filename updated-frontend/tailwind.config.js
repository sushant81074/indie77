import animate from "tailwindcss-animate";
import plugin from "tailwindcss/plugin";

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // Design tokens (see src/index.css)
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        success: {
          DEFAULT: "hsl(var(--success))",
          foreground: "hsl(var(--success-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar))",
          foreground: "hsl(var(--sidebar-foreground))",
          border: "hsl(var(--sidebar-border))",
          item: "hsl(var(--sidebar-item))",
        },
        // The exchange look's colours (theme "saffron"; quiet stand-ins in the
        // other themes, see src/index.css).
        exch: {
          slate: "hsl(var(--slate))",
        },
        // Back / lay price tiles, each with the text colour that reads on it in that theme.
        back: { DEFAULT: "hsl(var(--back))", foreground: "hsl(var(--back-fg, var(--card-foreground)))" },
        lay: { DEFAULT: "hsl(var(--lay))", foreground: "hsl(var(--lay-fg, var(--card-foreground)))" },
        info: "hsl(var(--info))",
        row: "hsl(var(--row))",
        table: "hsl(var(--table))",
        tab: "hsl(var(--tab))",
        // The exchange skins' own surfaces (themes "onexbt" and "fairplay", light and dark; src/index.css).
        sk: {
          frame: "hsl(var(--sk-frame))",
          bar: "hsl(var(--sk-bar))",
          "bar-fg": "hsl(var(--sk-bar-fg))",
          panel: "hsl(var(--sk-panel))",
          "panel-fg": "hsl(var(--sk-panel-fg))",
          head: "hsl(var(--sk-head))",
          "head-fg": "hsl(var(--sk-head-fg))",
          row: "hsl(var(--sk-row))",
          "row-fg": "hsl(var(--sk-row-fg))",
          sub: "hsl(var(--sk-sub))",
          cell: "hsl(var(--sk-cell))",
          "cell-fg": "hsl(var(--sk-cell-fg))",
          line: "hsl(var(--sk-line))",
          go: "hsl(var(--sk-go))",
          "go-fg": "hsl(var(--sk-go-fg))",
          blue: "hsl(var(--sk-blue))",
          "blue-fg": "hsl(var(--sk-blue-fg))",
          muted: "hsl(var(--sk-muted))",
          tab: "hsl(var(--sk-tab))",
          "tab-fg": "hsl(var(--sk-tab-fg))",
          side: "hsl(var(--sk-side))",
          "side-fg": "hsl(var(--sk-side-fg))",
          count: "hsl(var(--sk-count))",
          "count-fg": "hsl(var(--sk-count-fg))",
          // Hyper.EX.69's own: the grey button, the edge line, the body text and the price blue.
          btn: "hsl(var(--sk-btn))",
          "btn-fg": "hsl(var(--sk-btn-fg))",
          edge: "hsl(var(--sk-edge))",
          text: "hsl(var(--sk-text))",
          odds: "hsl(var(--sk-odds))",
          // The casino skins' second colour (src/config/casino-skins.js).
          alt: "hsl(var(--sk-alt))",
          "alt-fg": "hsl(var(--sk-alt-fg))",
          ink: "hsl(var(--sk-ink))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      fontFamily: {
        // Set by the theme (src/index.css): Inter/Outfit, or Roboto Condensed for "saffron".
        sans: ["var(--font-sans)"],
        display: ["var(--font-display)"],
        brand: ["Cinzel", "Georgia", "serif"],
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        spinner: {
          from: { transform: "rotate(0deg)" },
          to: { transform: "rotate(360deg)" },
        },
        "caret-blink": {
          "0%,70%,100%": { opacity: "1" },
          "20%,50%": { opacity: "0" },
        },
        "aviator-sunburst": {
          from: { transform: "scale(4.2) rotate(0deg)" },
          to: { transform: "scale(2.2) rotate(360deg)" },
        },
        "aviator-dots-x": {
          from: { transform: "translateX(0)" },
          to: { transform: "translateX(-100%)" },
        },
        "aviator-dots-y": {
          from: { transform: "translateY(-100%)" },
          to: { transform: "translateY(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },

        "slide-in": {
          "0%": { transform: "translateX(-100%)" },
          "90%": { transform: "translateX(0%)" },
          "100%": { transform: "translateX(100%)" },
        },
        "pop-in": {
          "0%": { transform: "scale(0.6)", opacity: "0" },
          "60%": { transform: "scale(1.08)", opacity: "1" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        flash: {
          "0%, 50%, 100%": { opacity: "0.35" },
          "25%, 75%": { opacity: "1" },
        },
        "stage-in": {
          "0%": { transform: "translateY(10px) scale(0.94)", opacity: "0" },
          "100%": { transform: "translateY(0) scale(1)", opacity: "1" },
        },
        "crash-hit": {
          "0%": { transform: "scale(1.35)", opacity: "0" },
          "18%": { transform: "scale(0.96) translateX(-6px)", opacity: "1" },
          "30%": { transform: "scale(1.02) translateX(6px)" },
          "42%": { transform: "translateX(-4px)" },
          "54%": { transform: "translateX(3px)" },
          "100%": { transform: "scale(1) translateX(0)" },
        },
        "cashout-pulse": {
          "0%, 100%": { boxShadow: "0 0 0 0 rgba(251,191,36,0.55), 0 10px 30px -10px rgba(249,115,22,0.8)" },
          "50%": { boxShadow: "0 0 0 8px rgba(251,191,36,0), 0 10px 30px -10px rgba(249,115,22,0.8)" },
        },
        "history-in": {
          "0%": { transform: "translateX(-14px) scale(0.8)", opacity: "0" },
          "100%": { transform: "translateX(0) scale(1)", opacity: "1" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        spinner: "spinner 0.8s linear infinite",
        shimmer: "shimmer 2.4s linear infinite",
        "caret-blink": "caret-blink 1.25s ease-out infinite",

        "slide-in": "slide-in 2.5s ease-in-out infinite",
        "pop-in": "pop-in 0.6s ease-out both",
        flash: "flash 0.5s ease-out infinite",
        "stage-in": "stage-in 0.35s cubic-bezier(0.2, 0.9, 0.3, 1.2) both",
        "crash-hit": "crash-hit 0.6s ease-out both",
        "cashout-pulse": "cashout-pulse 1.2s ease-in-out infinite",
        "history-in": "history-in 0.4s cubic-bezier(0.2, 0.9, 0.3, 1.2) both",
      },
      boxShadow: {
        glow: "0 0 0 1px hsl(var(--primary) / 0.35), 0 8px 32px -8px hsl(var(--primary) / 0.45)",
        card: "var(--shadow-card)",
      },
    },
  },
  plugins: [
    animate,
    // `exch:` applies a class only in the exchange layout, `saffron:` only in
    // the saffron theme (the panel's brand sets both on <html>).
    plugin(({ addVariant }) => {
      addVariant("exch", ':root[data-layout="exchange"] &');
      // "reddyanna" is the saffron look in other colours, so it shares the variant.
      addVariant("saffron", ':root:is([data-theme="saffron"], [data-theme="reddyanna"], [data-theme="royalwin"], [data-theme="onexbt"], [data-theme="fairplay"], [data-theme="hyper"], [data-family="casino"]) &');
      // `onex:` / `fp:` apply only in that exchange skin (brand layout "onex" / "fairplay"), and
      // `night:` only in a skin theme's dark mode (data-mode="dark").
      addVariant("onex", ':root[data-skin="onex"] &');
      addVariant("fp", ':root[data-skin="fairplay"] &');
      // `hyp:` only in the Hyper.EX.69 skin (brand layout "hyper").
      addVariant("hyp", ':root[data-skin="hyper"] &');
      // `ck:` in every casino-style skin (Hyper.EX.69 and the casino family, src/config/casino-skins.js);
      // `pm:` `jss:` `gb:` `rl:` in one of them (parimth, jetsetspn, goldenbt, rolletto).
      addVariant("ck", ':root:is([data-skin="hyper"], [data-family="casino"]) &');
      addVariant("pm", ':root[data-skin="parimth"] &');
      addVariant("jss", ':root[data-skin="jetsetspn"] &');
      addVariant("gb", ':root[data-skin="goldenbt"] &');
      addVariant("rl", ':root[data-skin="rolletto"] &');
      addVariant("night", ':root[data-mode="dark"] &');
    }),
  ],
};
