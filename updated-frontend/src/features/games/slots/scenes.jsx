// Landscapes behind the reels of the "wild lands" machines (a theme's `scene`). Plain SVG
// silhouettes and light, drawn to fill the cabinet behind everything else.

const Scene = ({ children, sky }) => (
  <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
    <defs>{sky}</defs>
    {children}
  </svg>
);
const sky = (id, stops) => (
  <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
    {stops.map(([o, c]) => (
      <stop key={o} offset={o} stopColor={c} />
    ))}
  </linearGradient>
);
const sun = (id, inner, outer) => (
  <radialGradient id={id} cx="50%" cy="50%" r="50%">
    <stop offset="0" stopColor={inner} stopOpacity=".95" />
    <stop offset=".35" stopColor={inner} stopOpacity=".55" />
    <stop offset="1" stopColor={outer} stopOpacity="0" />
  </radialGradient>
);

/** Red rock mesas at sunset, dust in the air (Canyon Stampede, Bison Coin Rush at dusk). */
export function CanyonScene({ dusk = false }) {
  return (
    <Scene sky={[sky("sc-canyon", dusk ? [[0, "#2b1236"], [0.45, "#7a2e3a"], [0.75, "#d1683a"], [1, "#5a2410"]] : [[0, "#7c2d12"], [0.4, "#c2531b"], [0.7, "#f59e0b"], [1, "#7c2d12"]]), sun("sc-canyon-sun", "#fff1c2", "#f97316")]}>
      <rect width="400" height="300" fill="url(#sc-canyon)" />
      <circle cx="200" cy="150" r="120" fill="url(#sc-canyon-sun)" />
      <path d="M0 170h30v-40h26v-14h40v14h16v40h40l10-22h44l8 22h60v-58h20v-10h44v10h18v58h44v130H0z" fill="#8a3412" opacity=".75" />
      <path d="M0 210l40-8 30-30h50l14 24 60 6 40-36h40l20 22 50 4 26-26h30v144H0z" fill="#5c200a" opacity=".9" />
      <path d="M0 250c60-16 120-10 200-4s140-6 200-14v68H0z" fill="#2e0f04" />
      {Array.from({ length: 26 }, (_, i) => (
        <circle key={i} cx={(i * 97) % 400} cy={60 + ((i * 53) % 170)} r={0.8 + (i % 3) * 0.6} fill="#ffe2b0" opacity={0.25 + (i % 4) * 0.08} />
      ))}
    </Scene>
  );
}

/** A members' lounge: wood panels, heavy curtains, warm lamps (Velvet Bull). */
export function LoungeScene() {
  return (
    <Scene sky={[sky("sc-lounge", [[0, "#1d0d08"], [0.5, "#3a1a0e"], [1, "#120604"]]), sun("sc-lamp", "#ffd18a", "#7c2d12")]}>
      <rect width="400" height="300" fill="url(#sc-lounge)" />
      {[40, 120, 200, 280, 360].map((x) => (
        <g key={x}>
          <rect x={x - 30} y="40" width="60" height="150" rx="3" fill="#2b130a" stroke="#5a3016" strokeWidth="2" opacity=".85" />
          <rect x={x - 22} y="50" width="44" height="60" rx="2" fill="none" stroke="#7a4520" strokeWidth="1.2" opacity=".6" />
          <rect x={x - 22} y="120" width="44" height="60" rx="2" fill="none" stroke="#7a4520" strokeWidth="1.2" opacity=".6" />
        </g>
      ))}
      <path d="M0 0h70c-6 60-4 140 8 300H0z" fill="#5c0f22" />
      <path d="M400 0h-70c6 60 4 140-8 300h78z" fill="#5c0f22" />
      <path d="M14 0c4 80 6 180 2 300M34 0c6 90 8 190 4 300M54 0c6 90 10 190 10 300M386 0c-4 80-6 180-2 300M366 0c-6 90-8 190-4 300M346 0c-6 90-10 190-10 300" stroke="#2e0410" strokeWidth="4" opacity=".6" />
      <circle cx="100" cy="70" r="60" fill="url(#sc-lamp)" />
      <circle cx="300" cy="70" r="60" fill="url(#sc-lamp)" />
      <rect x="0" y="230" width="400" height="70" fill="#1a0a05" />
      <path d="M0 230h400" stroke="#8a5a20" strokeWidth="2" opacity=".6" />
    </Scene>
  );
}

/** Pyramids over the Nile at sunset (Sunfire Pharaoh). */
export function NileScene() {
  return (
    <Scene sky={[sky("sc-nile", [[0, "#1e2a6e"], [0.4, "#7a3b8a"], [0.65, "#f08a3a"], [1, "#6b2e10"]]), sun("sc-nile-sun", "#fff3c4", "#f59e0b")]}>
      <rect width="400" height="300" fill="url(#sc-nile)" />
      <circle cx="200" cy="170" r="110" fill="url(#sc-nile-sun)" />
      <path d="M40 210l70-90 70 90zM150 210l90-118 90 118zM290 210l50-62 50 62z" fill="#7a3a12" opacity=".85" />
      <path d="M110 120l70 90h-30zM240 92l90 118h-40zM340 148l50 62h-22z" fill="#3d1a06" opacity=".45" />
      <path d="M0 210c80-12 160-6 240-2s120 0 160-6v98H0z" fill="#4a1d07" />
      <path d="M0 236c70-6 150 4 220 2s120-8 180-4v66H0z" fill="#1e3a6e" opacity=".85" />
      <path d="M0 246c60 4 140-2 200 2s140 4 200-2" stroke="#ffd18a" strokeWidth="1.5" opacity=".5" fill="none" />
      <g fill="#1a0c04">
        <path d="M24 236c2-30 4-50 10-70 2 22 2 46 0 70z" />
        <path d="M34 168c-14-6-26-2-34 6 12-2 22-2 34-6zM34 168c-4-12-14-20-28-20 10 6 18 12 28 20zM34 168c10-12 22-16 34-12-12 0-24 6-34 12zM34 168c14-2 26 4 32 14-10-6-20-10-32-14z" />
        <path d="M372 236c-2-26-4-44-10-62-2 20-2 42 0 62z" />
        <path d="M362 174c14-6 26-2 34 6-12-2-22-2-34-6zM362 174c4-12 14-20 28-20-10 6-18 12-28 20zM362 174c-10-12-22-16-34-12 12 0 24 6 34 12z" />
      </g>
    </Scene>
  );
}

/** Golden grassland, acacias and a low sun (Golden Mane, Savanna Coins). */
export function SavannaScene() {
  return (
    <Scene sky={[sky("sc-savanna", [[0, "#7c2d12"], [0.45, "#d9661f"], [0.7, "#f6b23e"], [1, "#6b3409"]]), sun("sc-savanna-sun", "#fff7d6", "#f59e0b")]}>
      <rect width="400" height="300" fill="url(#sc-savanna)" />
      <circle cx="210" cy="170" r="130" fill="url(#sc-savanna-sun)" />
      <circle cx="210" cy="176" r="38" fill="#ffe7a6" opacity=".55" />
      <path d="M0 214c60-8 120-6 200-2s140 0 200-6v94H0z" fill="#8a4a10" />
      <path d="M0 238c70-8 140 2 220 0s120-10 180-6v68H0z" fill="#4a2406" />
      <g fill="#1f0e03">
        <path d="M70 214c2-24 2-40 0-56h6c-2 16-2 32 0 56z" />
        <path d="M30 160c20-14 70-14 96 0-26-4-70-4-96 0z" />
        <path d="M38 156c14-10 50-12 76-2-24-2-56-2-76 2z" />
        <path d="M318 216c2-20 2-34 0-48h5c-2 14-2 28 0 48z" />
        <path d="M286 170c16-12 56-12 76 0-20-4-56-4-76 0z" />
        <path d="M150 222c8-4 12-14 22-14s14 4 20 2c6 4 4 10 0 12h-6l-2 10h-4l0-8h-16l-2 8h-4l-1-10z" opacity=".9" />
      </g>
      <path d="M0 250c4-10 6-10 8 0 2-12 6-12 8 0 2-10 6-10 8 0M380 252c4-10 6-10 8 0 2-12 6-12 8 0" stroke="#2a1404" strokeWidth="2" fill="none" />
    </Scene>
  );
}

/** A snowy pine forest under the full moon (Winter Howl). */
export function WinterScene() {
  const pine = (x, h, fill) => <path key={`${x}-${h}`} d={`M${x} ${300 - h}l-${h * 0.18} ${h * 0.3}h${h * 0.08}l-${h * 0.14} ${h * 0.26}h${h * 0.09}l-${h * 0.16} ${h * 0.3}h${h * 0.5}l-${h * 0.16}-${h * 0.3}h${h * 0.09}l-${h * 0.14}-${h * 0.26}h${h * 0.08}z`} fill={fill} />;
  return (
    <Scene sky={[sky("sc-winter", [[0, "#050b1d"], [0.5, "#11264d"], [1, "#0a1428"]]), sun("sc-moon", "#e8f4ff", "#3b82f6")]}>
      <rect width="400" height="300" fill="url(#sc-winter)" />
      <circle cx="200" cy="80" r="90" fill="url(#sc-moon)" />
      <circle cx="200" cy="80" r="30" fill="#eef6ff" opacity=".85" />
      {Array.from({ length: 40 }, (_, i) => (
        <circle key={i} cx={(i * 71) % 400} cy={(i * 37) % 200} r={0.6 + (i % 3) * 0.5} fill="#fff" opacity={0.3 + (i % 5) * 0.1} />
      ))}
      {[10, 50, 90, 320, 360, 395].map((x, i) => pine(x, 150 + (i % 3) * 30, "#0d1d38"))}
      {[30, 70, 120, 280, 330, 375].map((x, i) => pine(x, 110 + (i % 2) * 30, "#081428"))}
      <path d="M0 262c80-10 160-4 220-2s120-6 180-2v42H0z" fill="#c9dcf2" opacity=".85" />
      <path d="M0 274c70-4 160 4 230 2s110-4 170 0v24H0z" fill="#e8f1fb" />
    </Scene>
  );
}
