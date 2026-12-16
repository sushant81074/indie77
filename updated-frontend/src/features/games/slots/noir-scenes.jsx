// Backdrops for the 25 machines of 7 Dec 2026 (a theme's `scene`): layered SVG silhouettes, a
// sky, a light source, haze and weather, drawn behind the cabinet like scenes.jsx.

const R = (seed) => {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
};

function Frame({ id, sky, light, haze = "#000", draw, stars = true, glowAt = [200, 80], glowR = 110 }) {
  const rnd = R(id.length * 97);
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
      <defs>
        <linearGradient id={`ns-sky-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky[0]} />
          <stop offset=".55" stopColor={sky[1]} />
          <stop offset="1" stopColor={sky[2]} />
        </linearGradient>
        <radialGradient id={`ns-glow-${id}`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={light} stopOpacity=".9" />
          <stop offset=".3" stopColor={light} stopOpacity=".35" />
          <stop offset="1" stopColor={light} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`ns-haze-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={haze} stopOpacity="0" />
          <stop offset="1" stopColor={haze} stopOpacity=".75" />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill={`url(#ns-sky-${id})`} />
      {stars
        ? Array.from({ length: 50 }, (_, i) => <circle key={i} cx={rnd() * 400} cy={rnd() * 170} r={0.4 + rnd() * 1.1} fill="#fff" opacity={0.2 + rnd() * 0.6} />)
        : null}
      <circle cx={glowAt[0]} cy={glowAt[1]} r={glowR} fill={`url(#ns-glow-${id})`} />
      {draw(rnd)}
      <rect y="180" width="400" height="120" fill={`url(#ns-haze-${id})`} />
    </svg>
  );
}

const Moon = ({ x = 200, y = 80, r = 28, c = "#f1f5f9" }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill={c} opacity=".92" />
    <circle cx={x - r * 0.3} cy={y - r * 0.2} r={r * 0.18} fill="#000" opacity=".08" />
    <circle cx={x + r * 0.25} cy={y + r * 0.3} r={r * 0.12} fill="#000" opacity=".08" />
  </g>
);
const windows = (rnd, x, y, w, h, cols, rows, lit, dark = "#000") =>
  Array.from({ length: cols * rows }, (_, i) => {
    const cx = x + (i % cols) * (w / cols) + 2;
    const cy = y + Math.floor(i / cols) * (h / rows) + 2;
    return <rect key={i} x={cx} y={cy} width={w / cols - 4} height={h / rows - 4} fill={rnd() > 0.45 ? lit : dark} opacity={0.85} />;
  });
const pine = (x, h, fill, k) => <path key={k ?? `${x}-${h}`} d={`M${x} ${300 - h}l-${h * 0.2} ${h * 0.35}h${h * 0.1}l-${h * 0.16} ${h * 0.3}h${h * 0.1}l-${h * 0.18} ${h * 0.35}h${h * 0.54}l-${h * 0.18}-${h * 0.35}h${h * 0.1}l-${h * 0.16}-${h * 0.3}h${h * 0.1}z`} fill={fill} />;
const deadTree = (x, base, h, fill, flip = 1) => (
  <path key={`t${x}`} d={`M${x} ${base}c2-${h * 0.4} 0-${h * 0.7} ${flip * 6}-${h}M${x + flip * 2} ${base - h * 0.5}c${flip * 10}-6 ${flip * 18}-6 ${flip * 26}-18M${x + flip * 3} ${base - h * 0.75}c-${flip * 10}-4-${flip * 16}-12-${flip * 20}-22`} stroke={fill} strokeWidth="4" fill="none" strokeLinecap="round" />
);
const rain = (rnd, colour, n = 70) =>
  Array.from({ length: n }, (_, i) => {
    const x = rnd() * 420;
    const y = rnd() * 300;
    return <path key={`r${i}`} d={`M${x} ${y}l-6 16`} stroke={colour} strokeWidth="1" opacity=".35" />;
  });
const fog = (y, colour = "#cbd5e1", o = 0.18) => <path d={`M0 ${y}c60-14 120 8 200-4s140 10 200-2v${300 - y}H0z`} fill={colour} opacity={o} />;
const ground = (y, fill) => <path d={`M0 ${y}c80-8 160 4 240 0s120-6 160-2v${302 - y}H0z`} fill={fill} />;

const KINDS = {
  manor: ({ rnd }) => (
    <g>
      <Moon x={300} y={70} r={30} />
      <path d="M100 300V170l20-30 20 30v-20h80v-30l25-35 25 35v30h30v20l20-30 20 30v130z" fill="#0b0618" />
      {windows(rnd, 150, 165, 70, 60, 4, 3, "#fbbf24")}
      {windows(rnd, 245, 130, 30, 60, 2, 3, "#fbbf24")}
      {deadTree(40, 300, 120, "#07040f")}
      {deadTree(370, 300, 110, "#07040f", -1)}
      {fog(250, "#a78bfa", 0.22)}
    </g>
  ),
  mine: ({ rnd }) => (
    <g>
      <path d="M0 210l60-60 50 30 70-80 80 70 60-40 80 60v110H0z" fill="#2a1a0b" />
      <path d="M260 300V150h50v150M262 160l46 40M308 160l-46 40M262 200l46 40M308 200l-46 40" stroke="#120b05" strokeWidth="4" fill="none" />
      <circle cx="285" cy="140" r="14" fill="none" stroke="#120b05" strokeWidth="4" />
      <path d="M90 300l40-60h40l40 60z" fill="#0b0603" />
      <path d="M118 250h44" stroke="#f59e0b" strokeWidth="6" opacity=".6" />
      {Array.from({ length: 30 }, (_, i) => <circle key={i} cx={rnd() * 400} cy={150 + rnd() * 150} r={rnd() * 1.4} fill="#fbbf24" opacity=".5" />)}
      {ground(275, "#120b05")}
      <path d="M0 290h400M0 284h400" stroke="#6b5a3a" strokeWidth="1.5" />
    </g>
  ),
  swamp: ({ rnd }) => (
    <g>
      <Moon x={110} y={70} r={24} c="#ecfccb" />
      {[30, 90, 300, 360].map((x, i) => (
        <g key={x}>
          <path d={`M${x} 300V${140 + i * 10}c-30 0-40 20-50 40M${x} ${170 + i * 10}c30 0 40 20 50 40`} stroke="#04130a" strokeWidth={10 - i} fill="none" />
          <path d={`M${x - 40} ${150 + i * 10}c20-20 60-20 80 0`} fill="#04130a" />
          {Array.from({ length: 6 }, (_, k) => <path key={k} d={`M${x - 30 + k * 12} ${155 + i * 10}v${16 + rnd() * 20}`} stroke="#3f6212" strokeWidth="1.4" opacity=".6" />)}
        </g>
      ))}
      <rect y="250" width="400" height="50" fill="#0b2a18" />
      <path d="M0 252h400" stroke="#84cc16" strokeOpacity=".25" />
      {Array.from({ length: 24 }, (_, i) => <circle key={i} cx={rnd() * 400} cy={140 + rnd() * 110} r={1 + rnd()} fill="#d9f99d" opacity={0.4 + rnd() * 0.5} />)}
      {fog(240, "#bef264", 0.12)}
    </g>
  ),
  marsh: ({ rnd }) => (
    <g>
      <path d="M0 230c60-30 140-40 200-30s140 20 200 0v100H0z" fill="#3a2c12" />
      <path d="M300 240v-40l20-14 20 14v40z" fill="#1a1308" />
      <rect x="312" y="210" width="14" height="10" fill="#fdba74" />
      {Array.from({ length: 60 }, (_, i) => {
        const x = rnd() * 400;
        return <path key={i} d={`M${x} 300c-2-20 2-40 ${rnd() * 8 - 4}-${50 + rnd() * 30}`} stroke="#1f1606" strokeWidth="2" fill="none" />;
      })}
      {[80, 130, 170].map((x) => (
        <path key={x} d={`M${x} ${90 + (x % 30)}q6-6 12 0q6-6 12 0`} stroke="#1f1606" strokeWidth="2" fill="none" />
      ))}
    </g>
  ),
  graveyard: ({ rnd }) => (
    <g>
      <Moon x={200} y={75} r={34} />
      <path d="M150 300V200l50-40 50 40v100z" fill="#090c12" />
      <path d="M195 160v-30M188 140h14" stroke="#090c12" strokeWidth="4" />
      {Array.from({ length: 14 }, (_, i) => {
        const x = 10 + i * 30 + rnd() * 8;
        const h = 18 + rnd() * 16;
        return i % 3 ? <path key={i} d={`M${x} 290v-${h}a10 10 0 0 1 20 0v${h}z`} fill="#0f141c" /> : <path key={i} d={`M${x + 8} 290v-${h + 10}M${x} ${290 - h}h16`} stroke="#0f141c" strokeWidth="4" />;
      })}
      {Array.from({ length: 40 }, (_, i) => <path key={`f${i}`} d={`M${i * 10} 300v-26`} stroke="#05070a" strokeWidth="2" />)}
      <path d="M0 278h400" stroke="#05070a" strokeWidth="2" />
      {fog(255, "#cbd5e1", 0.25)}
    </g>
  ),
  city: ({ rnd, light }) => (
    <g>
      {[
        [0, 120, 50],
        [45, 90, 40],
        [80, 150, 60],
        [135, 70, 45],
        [175, 130, 50],
        [220, 100, 40],
        [255, 160, 55],
        [305, 85, 50],
        [350, 140, 50],
      ].map(([x, h, w]) => (
        <g key={x}>
          <rect x={x} y={300 - h - 40} width={w} height={h + 40} fill="#050b12" />
          {windows(rnd, x + 4, 300 - h - 34, w - 8, h + 20, Math.max(2, Math.floor(w / 12)), Math.floor(h / 14), light, "#0b1a26")}
        </g>
      ))}
      {rain(rnd, "#bae6fd", 60)}
      {ground(282, "#02060a")}
    </g>
  ),
  airport: ({ rnd }) => (
    <g>
      <path d="M60 300V170h20l6-30h28l6 30h20v130z" fill="#071318" />
      <rect x="86" y="148" width="28" height="14" fill="#67e8f9" opacity=".8" />
      <path d="M220 110l60-6 30-14h10l-12 16 50-4 10 6-50 8 20 14h-10l-30-10-60 4z" fill="#0b1f26" />
      {Array.from({ length: 20 }, (_, i) => <circle key={i} cx={10 + i * 20} cy={272} r="2" fill={i % 2 ? "#fde047" : "#22d3ee"} opacity=".9" />)}
      <path d="M0 280h400" stroke="#0e2a33" strokeWidth="14" />
      <path d="M0 280h400" stroke="#cffafe" strokeWidth="1.5" strokeDasharray="14 10" opacity=".5" />
      {Array.from({ length: 10 }, (_, i) => <circle key={`s${i}`} cx={rnd() * 400} cy={rnd() * 120} r="1" fill="#f87171" />)}
    </g>
  ),
  sea: ({ rnd }) => (
    <g>
      <Moon x={290} y={70} r={26} />
      <path d="M60 240l10-70h6l4 70zM90 240l8-60h5l4 60z" fill="#120507" />
      <path d="M40 240h90l-12 20H52z" fill="#120507" />
      <path d="M76 176c16 4 26 18 24 40-10-6-20-8-28-8zM100 186c14 4 22 16 20 34-8-4-16-6-22-6z" fill="#1e0b10" />
      <rect y="250" width="400" height="50" fill="#0a0d1f" />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d={`M${rnd() * 380} ${255 + rnd() * 40}q10-4 20 0`} stroke="#fda4af" strokeWidth="1" fill="none" opacity=".4" />
      ))}
      <path d="M270 255h40" stroke="#fff" strokeWidth="2" opacity=".5" />
    </g>
  ),
  war: ({ rnd }) => (
    <g>
      <path d="M60 300L20 40M340 300l40-260" stroke="#fef9c3" strokeWidth="18" opacity=".07" />
      <path d="M0 300V200h30v-20h20v40h30v-60h14l10 30v110zM260 300V170h20l10 20h20v-30h30v40h20v-20h40v120z" fill="#141804" />
      {Array.from({ length: 26 }, (_, i) => <path key={i} d={`M${i * 16} 270l8-8 8 8`} stroke="#0a0c02" strokeWidth="2" fill="none" />)}
      {Array.from({ length: 20 }, (_, i) => <circle key={`e${i}`} cx={rnd() * 400} cy={120 + rnd() * 150} r={rnd() * 1.6} fill="#fb923c" opacity=".6" />)}
      {ground(272, "#0a0c02")}
      {fog(230, "#a3a3a3", 0.16)}
    </g>
  ),
  western: ({ rnd }) => (
    <g>
      <circle cx="200" cy="170" r="60" fill="#f59e0b" opacity=".5" />
      <path d="M0 200h40v-30h60v30h30l10-40h50l10 40h260v100H0z" fill="#3b1606" opacity=".85" />
      <path d="M20 300V230h50v-12h40v12h20v70zM150 300v-60h70v-12h50v12h20v60zM300 300v-50h80v50z" fill="#1a0a03" />
      {[40, 180, 320].map((x) => (
        <rect key={x} x={x} y="250" width="18" height="12" fill="#fde68a" opacity=".85" />
      ))}
      <path d="M360 300v-50m0 20c-8 0-10-8-10-14m10 4c8 0 10-6 10-12" stroke="#1a0a03" strokeWidth="6" fill="none" strokeLinecap="round" />
      {Array.from({ length: 30 }, (_, i) => <circle key={i} cx={rnd() * 400} cy={180 + rnd() * 120} r={rnd() * 1.2} fill="#fdba74" opacity=".4" />)}
    </g>
  ),
  prison: ({ rnd, light }) => (
    <g>
      <path d="M70 140L-30 40M330 140L430 30" stroke={light} strokeWidth="26" opacity=".08" />
      <rect y="190" width="400" height="110" fill="#0a0e14" />
      {Array.from({ length: 20 }, (_, i) => <path key={i} d={`M${i * 20} 190v110`} stroke="#141b25" strokeWidth="1" />)}
      {[60, 340].map((x) => (
        <g key={x}>
          <path d={`M${x - 14} 190V130h28v60`} fill="#070a0f" />
          <path d={`M${x - 22} 130h44l-8-16h-28z`} fill="#070a0f" />
          <rect x={x - 10} y="118" width="20" height="8" fill={light} opacity=".8" />
        </g>
      ))}
      {windows(rnd, 140, 210, 120, 50, 8, 3, light, "#05070a")}
      <path d="M0 186h400" stroke="#475569" strokeWidth="1.5" strokeDasharray="4 3" />
      {Array.from({ length: 40 }, (_, i) => <path key={`c${i}`} d={`M${i * 10} 186l5-6 5 6`} stroke="#475569" strokeWidth="1" fill="none" />)}
    </g>
  ),
  stage: ({ rnd, light }) => (
    <g>
      {[60, 140, 260, 340].map((x) => (
        <path key={x} d={`M${x} 0L${x - 60} 260h120z`} fill={light} opacity=".08" />
      ))}
      {[0, 340].map((x) => (
        <g key={x}>
          <rect x={x} y="150" width="60" height="120" fill="#09070b" stroke="#1f1a24" />
          {[170, 205, 240].map((y) => (
            <circle key={y} cx={x + 30} cy={y} r="13" fill="#141019" stroke="#2a2330" strokeWidth="2" />
          ))}
        </g>
      ))}
      {Array.from({ length: 40 }, (_, i) => {
        const x = i * 10 + rnd() * 6;
        return <circle key={i} cx={x} cy={290 - rnd() * 12} r={9 + rnd() * 4} fill="#050306" />;
      })}
      {Array.from({ length: 30 }, (_, i) => <circle key={`l${i}`} cx={rnd() * 400} cy={rnd() * 150} r={1 + rnd() * 2} fill={light} opacity={0.3 + rnd() * 0.5} />)}
    </g>
  ),
  river: ({ rnd }) => (
    <g>
      <Moon x={260} y={80} r={22} c="#fef9c3" />
      <path d="M0 220c50-20 110-30 160-20l-30 100H0zM400 210c-60-14-120-10-170 0l40 90h130z" fill="#0b1f1a" />
      {pine(30, 120, "#061411")}
      {pine(70, 90, "#061411")}
      {pine(360, 130, "#061411")}
      <rect y="250" width="400" height="50" fill="#0b2a2a" />
      <path d="M240 254c10 0 20 30 20 46M260 254c-10 0-20 30-20 46" stroke="#fef9c3" strokeWidth="1" opacity=".3" />
      <path d="M300 260h70v6h-70zM310 266v20M360 266v20" stroke="#1f1408" strokeWidth="4" />
      {Array.from({ length: 10 }, (_, i) => <path key={i} d={`M${rnd() * 380} ${262 + rnd() * 30}q10-3 20 0`} stroke="#5eead4" strokeWidth="1" fill="none" opacity=".35" />)}
    </g>
  ),
  crypt: () => (
    <g>
      {[40, 140, 260, 360].map((x) => (
        <path key={x} d={`M${x - 40} 300V120a40 40 0 0 1 80 0v180`} fill="none" stroke="#0e0a18" strokeWidth="18" />
      ))}
      <rect y="270" width="400" height="30" fill="#0b0814" />
      {[70, 200, 330].map((x) => (
        <g key={x}>
          <rect x={x - 4} y="200" width="8" height="24" fill="#e9d5ff" opacity=".8" />
          <circle cx={x} cy="194" r="16" fill="#fbbf24" opacity=".25" />
          <path d={`M${x} 186c4 4 4 8 0 10-4-2-4-6 0-10z`} fill="#fde68a" />
        </g>
      ))}
      {Array.from({ length: 8 }, (_, i) => <circle key={i} cx={20 + i * 52} cy={286} r={6} fill="#cbd5e1" opacity=".25" />)}
      {fog(260, "#a78bfa", 0.15)}
    </g>
  ),
  diner: ({ rnd }) => (
    <g>
      <path d="M60 300V200c0-20 20-30 40-30h200c20 0 40 10 40 30v100z" fill="#1a0505" />
      <rect x="80" y="210" width="240" height="40" rx="6" fill="#fde68a" opacity=".55" />
      {[100, 150, 200, 250, 290].map((x) => (
        <path key={x} d={`M${x} 210v40`} stroke="#1a0505" strokeWidth="3" />
      ))}
      <rect x="130" y="130" width="140" height="34" rx="17" fill="none" stroke="#f43f5e" strokeWidth="4" />
      <text x="200" y="154" textAnchor="middle" fontFamily="'Lilita One', sans-serif" fontSize="20" fill="#fda4af">
        OPEN 24/7
      </text>
      {Array.from({ length: 20 }, (_, i) => <circle key={i} cx={rnd() * 400} cy={rnd() * 120} r="1" fill="#fde047" opacity=".6" />)}
      {ground(286, "#0b0202")}
    </g>
  ),
  storm: ({ rnd }) => (
    <g>
      {Array.from({ length: 8 }, (_, i) => (
        <ellipse key={i} cx={i * 60} cy={30 + (i % 3) * 14} rx="70" ry="30" fill="#1e2a4a" opacity=".85" />
      ))}
      <path d="M220 40l-20 50h18l-14 46 40-60h-20l14-36z" fill="#fde047" opacity=".9" />
      {Array.from({ length: 50 }, (_, i) => <circle key={i} cx={rnd() * 400} cy={60 + rnd() * 230} r={1.2 + rnd() * 2} fill="#fbbf24" opacity={0.4 + rnd() * 0.5} />)}
      {rain(rnd, "#93c5fd", 60)}
      {ground(278, "#060b1a")}
    </g>
  ),
  lodge: ({ rnd }) => (
    <g>
      <path d="M0 220l80-90 70 60 60-80 90 90 100-60v160H0z" fill="#0f2318" />
      {pine(40, 110, "#081610")}
      {pine(370, 120, "#081610")}
      <path d="M120 300v-80l80-50 80 50v80z" fill="#1a1006" />
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} d={`M124 ${230 + i * 14}h152`} stroke="#0b0703" strokeWidth="2" />
      ))}
      <rect x="150" y="240" width="30" height="24" fill="#fbbf24" opacity=".85" />
      <rect x="220" y="240" width="30" height="24" fill="#fbbf24" opacity=".85" />
      <path d="M250 180v-30h14v40" fill="#0b0703" />
      {Array.from({ length: 8 }, (_, i) => <circle key={i} cx={257 + rnd() * 10} cy={140 - i * 12} r={4 + i} fill="#94a3b8" opacity={0.2 - i * 0.02} />)}
      {ground(286, "#e2e8f0")}
    </g>
  ),
  underwater: ({ rnd }) => (
    <g>
      {[80, 180, 300].map((x) => (
        <path key={x} d={`M${x} 0l-40 300h40z`} fill="#bae6fd" opacity=".06" />
      ))}
      {Array.from({ length: 40 }, (_, i) => <circle key={i} cx={rnd() * 400} cy={rnd() * 300} r={1 + rnd() * 3} fill="none" stroke="#bae6fd" opacity=".4" />)}
      <path d="M0 260c40-20 80 0 120-10s60-30 100-10 80 10 120 0 50 0 60 0v60H0z" fill="#031a1f" />
      {[40, 90, 330, 370].map((x) => (
        <path key={x} d={`M${x} 280c-8-20 8-30 0-50s8-30 0-40`} stroke="#0f766e" strokeWidth="4" fill="none" opacity=".7" />
      ))}
    </g>
  ),
  carnival: ({ light }) => (
    <g>
      <circle cx="320" cy="150" r="60" fill="none" stroke="#1a0418" strokeWidth="4" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return <path key={i} d={`M320 150L${320 + Math.cos(a) * 60} ${150 + Math.sin(a) * 60}`} stroke="#1a0418" strokeWidth="2" />;
      })}
      <path d="M40 300V200l90-80 90 80v100z" fill="#2a0626" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path key={i} d={`M130 120L${40 + i * 36} 200`} stroke="#4a0d44" strokeWidth="6" />
      ))}
      <path d="M130 120v-20" stroke="#2a0626" strokeWidth="3" />
      <path d="M130 100l14 6-14 6z" fill="#f43f5e" />
      <path d="M0 150q100 40 200 0t200 0" stroke="#3b0a36" fill="none" />
      {Array.from({ length: 20 }, (_, i) => <circle key={i} cx={i * 20 + 10} cy={150 + Math.sin(i / 3) * 18 + 6} r="2.4" fill={i % 2 ? light : "#fde047"} />)}
      {ground(282, "#0b020a")}
    </g>
  ),
  lab: ({ rnd }) => (
    <g>
      <path d="M140 300V140l20-20v-20h20v20h40v-40h20v40h20l20 20v160z" fill="#051311" />
      {windows(rnd, 170, 160, 70, 60, 3, 3, "#5eead4", "#021010")}
      {[50, 350].map((x) => (
        <g key={x}>
          <path d={`M${x - 6} 300V170h12v130`} fill="#051311" />
          <circle cx={x} cy="162" r="14" fill="#0b2a26" stroke="#5eead4" strokeWidth="1.4" />
          <path d={`M${x} 150l-14-30 8 4-6-24M${x} 150l14-30-8 4 6-24`} stroke="#a5f3fc" strokeWidth="1.6" fill="none" opacity=".8" />
        </g>
      ))}
      <path d="M100 30l20 40-10 0 16 40" stroke="#a5f3fc" strokeWidth="2" fill="none" opacity=".6" />
      {ground(285, "#020807")}
    </g>
  ),
  jungle: ({ rnd }) => (
    <g>
      <path d="M150 220v-50h100v50" fill="#052018" />
      <path d="M140 170l60-40 60 40zM160 140l40-26 40 26z" fill="#063a2a" />
      <rect y="210" width="400" height="90" fill="#04140f" />
      {Array.from({ length: 20 }, (_, i) => <path key={i} d={`M${i * 20} 210v90`} stroke="#0b2a20" strokeWidth="1.4" />)}
      {[20, 80, 320, 380].map((x, i) => (
        <g key={x}>
          <path d={`M${x} 300c-4-60 4-100 ${i % 2 ? 10 : -10}-150`} stroke="#03100b" strokeWidth="6" fill="none" />
          {[0, 1, 2, 3, 4].map((k) => (
            <path key={k} d={`M${x + (i % 2 ? 10 : -10)} 150q${-40 + k * 20} -10 ${-50 + k * 25} 20`} stroke="#065f46" strokeWidth="5" fill="none" />
          ))}
        </g>
      ))}
      {rain(rnd, "#6ee7b7", 80)}
    </g>
  ),
  deathrow: ({ rnd }) => (
    <g>
      <Moon x={200} y={70} r={22} c="#bbf7d0" />
      <rect y="150" width="400" height="150" fill="#060a08" />
      {Array.from({ length: 9 }, (_, i) => (
        <g key={i}>
          <rect x={10 + i * 44} y="180" width="36" height="70" fill="#0b1410" stroke="#1a2a22" />
          {[0, 1, 2, 3].map((k) => (
            <path key={k} d={`M${18 + i * 44 + k * 7} 180v70`} stroke="#334a3e" strokeWidth="2" />
          ))}
          {rnd() > 0.5 ? <circle cx={28 + i * 44} cy="214" r="4" fill="#86efac" opacity=".5" /> : null}
        </g>
      ))}
      <path d="M0 260h400" stroke="#1a2a22" strokeWidth="6" />
      {fog(250, "#86efac", 0.16)}
    </g>
  ),  // Second batch (7 Dec 2026).
  castle: ({ rnd }) => (
    <g>
      <Moon x={300} y={64} r={30} c="#ecfccb" />
      <path d="M90 300V150l14-30 14 30v-40h20v-16h12v16h20v-30l18-40 18 40v30h22v60h40v-50l16-34 16 34v120z" fill="#0d0718" />
      {windows(rnd, 172, 120, 34, 70, 2, 4, "#a3e635")}
      <path d="M240 150l20-30M250 140l12 30" stroke="#d9f99d" strokeWidth="2" opacity=".7" />
      {[40, 120, 330, 372].map((x, i) => (
        <g key={x}>
          <ellipse cx={x} cy={286 - (i % 2) * 6} rx={16 + (i % 2) * 6} ry={12 + (i % 2) * 4} fill="#c2410c" />
          <path d={`M${x - 6} ${280 - (i % 2) * 6}l4-4 3 4M${x + 2} ${280 - (i % 2) * 6}l4-4 3 4M${x - 8} ${290 - (i % 2) * 6}q8 6 16 0`} stroke="#fde047" strokeWidth="2" fill="none" />
        </g>
      ))}
      {[[60, 70], [110, 50], [230, 40]].map(([x, y]) => (
        <path key={x} d={`M${x} ${y}q6-6 12 0q4-4 6 2q2-6 6-2q6-6 12 0q-8 0-12 6q-4-3-6 0q-4-6-18-6z`} fill="#05030a" />
      ))}
      {fog(260, "#a3e635", 0.12)}
    </g>
  ),
  furnace: ({ rnd }) => (
    <g>
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d={`M${i * 36} 300c-10-40 20-60 4-110 30 30 40 70 24 110z`} fill={i % 2 ? "#f97316" : "#dc2626"} opacity={0.35 + rnd() * 0.3} />
      ))}
      {Array.from({ length: 60 }, (_, i) => <circle key={i} cx={rnd() * 400} cy={rnd() * 300} r={0.6 + rnd() * 1.6} fill="#fde047" opacity={0.3 + rnd() * 0.6} />)}
      <rect y="262" width="400" height="38" fill="#1a0505" />
      {Array.from({ length: 10 }, (_, i) => <rect key={i} x={i * 40 + 2} y="264" width="36" height="16" fill="#2a0a0a" stroke="#000" />)}
    </g>
  ),
  grove: ({ rnd }) => (
    <g>
      {[80, 200, 320].map((x, i) => (
        <g key={x}>
          <path d={`M${x} 300v-90c-6-20-24-30-30-44M${x} 230c10-20 26-26 30-42M${x} 250c-14-6-24-4-34 6`} stroke="#1a0b05" strokeWidth="7" fill="none" strokeLinecap="round" />
          <circle cx={x} cy={160} r={56} fill={["#7c3aed", "#e11d48", "#16a34a"][i]} opacity=".35" />
          {Array.from({ length: 14 }, (_, k) => <circle key={k} cx={x - 50 + rnd() * 100} cy={110 + rnd() * 90} r={4 + rnd() * 6} fill={["#c4b5fd", "#fda4af", "#86efac"][i]} opacity=".7" />)}
        </g>
      ))}
      {Array.from({ length: 40 }, (_, i) => <circle key={i} cx={rnd() * 400} cy={160 + rnd() * 140} r={rnd() * 1.6} fill="#fb923c" opacity=".7" />)}
      <path d="M260 300l40-70 30 40 30-60 40 90z" fill="#1a0505" />
      <path d="M300 238l-6 30M330 270l10-20" stroke="#f97316" strokeWidth="3" />
      {ground(282, "#0b0312")}
    </g>
  ),
  throne: () => (
    <g>
      <rect width="400" height="300" fill="#1a0303" opacity=".5" />
      {[30, 110, 290, 370].map((x) => (
        <g key={x}>
          <rect x={x - 12} y="40" width="24" height="260" fill="#120202" />
          <path d={`M${x - 26} 60h52v120l-26-16-26 16z`} fill="#991b1b" stroke="#fbbf24" strokeWidth="2" />
          <path d={`M${x - 8} 96l8-10 8 10-8 8z`} fill="#fbbf24" />
        </g>
      ))}
      <path d="M160 300V170q40-50 80 0v130z" fill="#3b0707" stroke="#fbbf24" strokeWidth="3" />
      <path d="M176 196l8-14 8 10 8-14 8 14 8-10 8 14z" fill="#fbbf24" />
      <rect y="276" width="400" height="24" fill="#0a0101" />
      <path d="M150 300l20-24h60l20 24z" fill="#7f1d1d" />
    </g>
  ),
  treasury: ({ rnd }) => (
    <g>
      <path d="M0 300V120q200-90 400 0v180z" fill="#2a0410" />
      {[60, 140, 260, 340].map((x) => <rect key={x} x={x - 10} y="110" width="20" height="190" fill="#4c0519" stroke="#be123c" />)}
      {Array.from({ length: 22 }, (_, i) => (
        <path key={i} d={`M${rnd() * 400} ${230 + rnd() * 60}l6-8 6 8-6 8z`} fill={["#fb7185", "#fde047", "#60a5fa", "#4ade80"][i % 4]} opacity=".8" />
      ))}
      {Array.from({ length: 18 }, (_, i) => <ellipse key={i} cx={20 + i * 22} cy={290 - (i % 3) * 4} rx="10" ry="4" fill="#d97706" stroke="#78350f" />)}
    </g>
  ),
  gate: () => (
    <g>
      <path d="M0 230c60-40 100-60 160-50s100 30 160 10 60-20 80-14v124H0z" fill="#3b0707" opacity=".6" />
      <path d="M90 300V130M310 300V130M150 300V150M250 300V150" stroke="#1a0303" strokeWidth="16" />
      <path d="M60 120q140-26 280 0l10 14q-150-26-300 0z" fill="#1a0303" />
      <path d="M80 150h240" stroke="#1a0303" strokeWidth="12" />
      <path d="M170 136h60v22h-60z" fill="#fbbf24" />
      {[[40, 70], [350, 60], [300, 40]].map(([x, y]) => (
        <g key={x}>
          <path d={`M${x} ${y}c-14 0-20 10-10 16 12 4 28 2 32-8 2-8-10-12-22-8z`} fill="#fde68a" opacity=".5" />
        </g>
      ))}
      {[60, 340].map((x) => (
        <g key={x}>
          <path d={`M${x} 160v12`} stroke="#fbbf24" />
          <ellipse cx={x} cy="186" rx="12" ry="15" fill="#dc2626" stroke="#fbbf24" />
        </g>
      ))}
      <rect y="284" width="400" height="16" fill="#120202" />
    </g>
  ),
  frost: ({ rnd }) => (
    <g>
      <path d="M0 220l60-70 40 40 60-80 70 90 50-50 60 60 60-40v130H0z" fill="#0b1e3f" />
      <path d="M160 110l-22 30h44zM290 140l-14 20h28z" fill="#e0f2fe" opacity=".8" />
      {Array.from({ length: 60 }, (_, i) => <circle key={i} cx={rnd() * 400} cy={rnd() * 300} r={0.6 + rnd() * 1.8} fill="#fff" opacity={0.4 + rnd() * 0.5} />)}
      {Array.from({ length: 10 }, (_, i) => (
        <path key={i} d={`M${i * 44} 300c-8-30 14-40 4-70 22 22 26 50 16 70z`} fill="#f97316" opacity=".35" />
      ))}
      {ground(270, "#dbeafe")}
    </g>
  ),
  bamboo: ({ rnd }) => (
    <g>
      <Moon x={200} y={70} r={26} c="#fef3c7" />
      {Array.from({ length: 16 }, (_, i) => {
        const x = 10 + i * 26 + rnd() * 10;
        return (
          <g key={i}>
            <path d={`M${x} 300V${20 + rnd() * 60}`} stroke={i % 2 ? "#14532d" : "#166534"} strokeWidth={6 + rnd() * 4} />
            {[0, 1, 2, 3, 4].map((k) => <path key={k} d={`M${x - 5} ${80 + k * 44}h10`} stroke="#052e16" strokeWidth="2" />)}
            <path d={`M${x} ${100 + rnd() * 80}c14-6 24-4 30 2-12 4-22 2-30-2z`} fill="#22c55e" opacity=".7" />
          </g>
        );
      })}
      {ground(280, "#04170b")}
    </g>
  ),
  sakura: ({ rnd }) => (
    <g>
      <path d="M120 300l80-150 80 150z" fill="#3b0a26" opacity=".7" />
      <path d="M180 188l20-38 20 38c-14-6-26-6-40 0z" fill="#fdf2f8" opacity=".8" />
      <path d="M0 300c20-60 60-90 70-150M70 150c30-10 50-30 60-60M60 190c-30-10-50 0-60 10" stroke="#1f0612" strokeWidth="9" fill="none" strokeLinecap="round" />
      <path d="M400 300c-20-60-60-90-70-150M330 150c-30-10-50-30-60-60" stroke="#1f0612" strokeWidth="9" fill="none" strokeLinecap="round" />
      {Array.from({ length: 70 }, (_, i) => <circle key={i} cx={rnd() < 0.5 ? rnd() * 140 : 260 + rnd() * 140} cy={40 + rnd() * 180} r={2 + rnd() * 4} fill="#f9a8d4" opacity={0.4 + rnd() * 0.5} />)}
      {[[150, 110], [250, 120]].map(([x, y]) => (
        <g key={x}>
          <path d={`M${x} ${y}v10`} stroke="#fbbf24" />
          <rect x={x - 9} y={y + 10} width="18" height="24" rx="6" fill="#dc2626" opacity=".85" />
        </g>
      ))}
      {ground(282, "#14030c")}
    </g>
  ),
  mesa: ({ rnd }) => (
    <g>
      <Moon x={300} y={60} r={34} c="#fef3c7" />
      <path d="M0 210h50l10-50h90l10 50h60v-30l10-30h60l10 30v30h100v90H0z" fill="#5b1a0a" />
      <path d="M0 250c80-10 160 4 240 0s120-6 160-2v52H0z" fill="#2a0c04" />
      <path d="M300 90l14 6 8-4-4 10 6 4h-10l-6 6-4-8z" fill="#170603" />
      <path d="M318 82c-4-10 4-16 10-12" stroke="#170603" strokeWidth="3" fill="none" />
      {[60, 340].map((x) => <path key={x} d={`M${x} 300v-40m0 14h-10v-12m10 6h10v-14`} stroke="#14532d" strokeWidth="6" fill="none" strokeLinecap="round" />)}
      {Array.from({ length: 10 }, (_, i) => <circle key={i} cx={rnd() * 400} cy={260 + rnd() * 40} r="1.4" fill="#fb923c" opacity=".6" />)}
    </g>
  ),
  fireworks: ({ rnd }) => (
    <g>
      {[[90, 80, "#ef4444"], [200, 50, "#f8fafc"], [310, 90, "#60a5fa"], [150, 130, "#fbbf24"], [270, 140, "#f472b6"]].map(([x, y, c], i) => (
        <g key={i}>
          {Array.from({ length: 16 }, (_, k) => {
            const a = (k / 16) * Math.PI * 2;
            return <path key={k} d={`M${x + Math.cos(a) * 8} ${y + Math.sin(a) * 8}L${x + Math.cos(a) * (28 + rnd() * 14)} ${y + Math.sin(a) * (28 + rnd() * 14)}`} stroke={c} strokeWidth="1.6" opacity=".8" />;
          })}
        </g>
      ))}
      <path d="M0 300V230h30v-20h20v20h40v-50h30v50h30v-30h20v-20h10v20h20v30h40v-60h24v60h36v-26h30v26h30v-40h40v70z" fill="#040817" />
      {windows(rnd, 120, 190, 30, 40, 3, 4, "#fde68a")}
      <path d="M210 300v-90" stroke="#040817" strokeWidth="5" />
      <path d="M212 212h30v20h-30z" fill="#b91c1c" />
      <path d="M212 212h12v10h-12z" fill="#1d4ed8" />
    </g>
  ),
  desert: ({ rnd }) => (
    <g>
      <circle cx="320" cy="70" r="30" fill="#fef9c3" opacity=".8" />
      <path d="M0 200l70-30 40 20 80-40 70 40 60-24 80 30v104H0z" fill="#92400e" opacity=".7" />
      <path d="M20 300v-80h70v80M110 300v-100h80v100M220 300v-70h60v70M300 300v-90h80v90" fill="#3b1a07" />
      <path d="M120 200h60v-14h-60zM300 210h80v-12h-80z" fill="#3b1a07" />
      {windows(rnd, 120, 214, 60, 40, 3, 2, "#fbbf24", "#1f0d03")}
      <path d="M130 186h40" stroke="#fde68a" strokeWidth="2" />
      {Array.from({ length: 6 }, (_, i) => <circle key={i} cx={40 + i * 70} cy={290} r={6 + rnd() * 4} fill="#a16207" opacity=".4" />)}
      {ground(286, "#1f0d03")}
    </g>
  ),
  samba: ({ rnd, light }) => (
    <g>
      <path d="M220 300V160l20-50 30 20 20-60 30 70 20 30v90z" fill="#2a0330" />
      <path d="M296 70l-14 14 14-2 14 2z" fill="#2a0330" />
      {Array.from({ length: 30 }, (_, i) => <circle key={i} cx={rnd() * 400} cy={rnd() * 140} r={1 + rnd() * 2.2} fill={["#facc15", "#22d3ee", "#f472b6", "#4ade80"][i % 4]} opacity=".8" />)}
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d={`M${i * 54} 0q20 40 54 10`} stroke={["#facc15", "#22d3ee", "#f472b6", "#4ade80"][i % 4]} strokeWidth="2" fill="none" />
      ))}
      <path d="M0 300V250h40v-30h30v30h40v-40h30v40h40v20h220v30z" fill="#12021a" />
      <circle cx="200" cy="120" r="80" fill={light} opacity=".08" />
    </g>
  ),
  circuit: ({ rnd }) => (
    <g>
      {Array.from({ length: 26 }, (_, i) => {
        const x = rnd() * 400;
        const y = rnd() * 300;
        return <path key={i} d={`M${x} ${y}h${30 + rnd() * 50}v${-20 + rnd() * 40}h${20 + rnd() * 30}`} stroke="#22d3ee" strokeWidth="1.6" fill="none" opacity=".45" />;
      })}
      {Array.from({ length: 30 }, (_, i) => <circle key={i} cx={rnd() * 400} cy={rnd() * 300} r="2.4" fill="#a3e635" opacity=".6" />)}
      {[[60, 200], [300, 220]].map(([x, y]) => (
        <g key={x}>
          <rect x={x} y={y} width="50" height="36" fill="#052e2b" stroke="#22d3ee" />
          {[0, 1, 2, 3, 4].map((k) => <path key={k} d={`M${x + 6 + k * 9} ${y}v-8M${x + 6 + k * 9} ${y + 36}v8`} stroke="#94a3b8" strokeWidth="2" />)}
        </g>
      ))}
      <path d="M180 0l-20 60h20l-16 50 40-64h-20l16-46z" fill="#fde047" opacity=".55" />
    </g>
  ),
  tower: ({ rnd }) => (
    <g>
      <Moon x={90} y={70} r={26} c="#ede9fe" />
      <path d="M250 300V120l-14 0 34-80 34 80h-14v180z" fill="#0b0418" />
      <path d="M262 150h16v20h-16zM262 200h16v20h-16z" fill="#c4b5fd" />
      {Array.from({ length: 20 }, (_, i) => <path key={i} d={`M${rnd() * 400} ${rnd() * 200}l2 6 6 2-6 2-2 6-2-6-6-2 6-2z`} fill="#e9d5ff" opacity={0.4 + rnd() * 0.5} />)}
      <path d="M70 130q20-10 30 4" stroke="#0b0418" strokeWidth="3" fill="none" />
      <path d="M60 140l30 8-8 6z" fill="#0b0418" />
      {deadTree(30, 300, 110, "#05020a")}
      {fog(250, "#a78bfa", 0.18)}
    </g>
  ),
  temple: ({ rnd }) => (
    <g>
      <circle cx="200" cy="100" r="60" fill="#fde68a" opacity=".2" />
      <path d="M200 120c-60 0-100 20-120 10 40 30 200 30 240 0-20 10-60-10-120-10z" fill="#1a0703" />
      <path d="M110 140h180v14H110z" fill="#7f1d1d" />
      <path d="M130 154v146M270 154v146" stroke="#7f1d1d" strokeWidth="12" />
      <path d="M90 200c-40 0-60 10-80 6 30 20 140 20 160 0-20 6-40-6-80-6z" fill="#1a0703" />
      <path d="M310 200c-40 0-60 10-80 6 30 20 140 20 160 0-20 6-40-6-80-6z" fill="#1a0703" />
      {Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2;
        return <path key={i} d={`M200 100L${200 + Math.cos(a) * 200} ${100 + Math.sin(a) * 200}`} stroke="#fde68a" strokeWidth="6" opacity=".05" />;
      })}
      {Array.from({ length: 10 }, (_, i) => <circle key={i} cx={rnd() * 400} cy={260 + rnd() * 30} r="5" fill="#fbbf24" opacity=".35" />)}
      <rect y="282" width="400" height="18" fill="#120502" />
    </g>
  ),
  monastery: () => (
    <g>
      <path d="M0 180l80-90 60 60 60-100 80 110 50-50 70 70v120H0z" fill="#0b2a20" />
      <path d="M200 50l-24 34h48z" fill="#ecfdf5" opacity=".7" />
      <path d="M150 240h100v-10h-110zM160 230v-30h80v30M150 200c30-10 70-10 100 0l-10-12c-25-6-55-6-80 0z" fill="#3b1a07" />
      <path d="M170 200v30M230 200v30" stroke="#7f1d1d" strokeWidth="6" />
      {fog(200, "#ecfdf5", 0.25)}
      {fog(250, "#ecfdf5", 0.15)}
      {ground(282, "#021710")}
    </g>
  ),
  snowtown: ({ rnd }) => (
    <g>
      <path d="M200 30l6 16 16 0-12 10 4 16-14-9-14 9 4-16-12-10 16 0z" fill="#fde68a" />
      {[[20, 60], [100, 50], [180, 70], [270, 46], [340, 66]].map(([x, h], i) => (
        <g key={x}>
          <path d={`M${x} 300v-${h + 40}l30-26 30 26v${h + 40}z`} fill="#0b1630" />
          <path d={`M${x - 4} ${300 - h - 38}l34-30 34 30`} stroke="#f8fafc" strokeWidth="5" fill="none" />
          <rect x={x + 22} y={300 - h} width="16" height="18" fill="#fbbf24" opacity={0.6 + (i % 2) * 0.3} />
        </g>
      ))}
      {pine(390, 90, "#052e16")}
      {pine(70, 70, "#052e16")}
      {Array.from({ length: 70 }, (_, i) => <circle key={i} cx={rnd() * 400} cy={rnd() * 300} r={0.6 + rnd() * 1.6} fill="#fff" opacity={0.5 + rnd() * 0.4} />)}
      {ground(272, "#e2e8f0")}
    </g>
  ),
  meadow: ({ rnd }) => (
    <g>
      <path d="M-20 240q220-260 440 0" stroke="#ef4444" strokeWidth="10" fill="none" opacity=".35" />
      <path d="M-6 240q206-236 412 0" stroke="#fbbf24" strokeWidth="10" fill="none" opacity=".35" />
      <path d="M8 240q192-212 384 0" stroke="#22c55e" strokeWidth="10" fill="none" opacity=".35" />
      <path d="M22 240q178-188 356 0" stroke="#3b82f6" strokeWidth="10" fill="none" opacity=".35" />
      <path d="M0 250c60-40 140-40 200-10s140 20 200-10v70H0z" fill="#14532d" />
      {Array.from({ length: 30 }, (_, i) => <path key={i} d={`M${rnd() * 400} ${260 + rnd() * 40}l-3-6 3 1 3-1z`} fill="#4ade80" />)}
      <ellipse cx="330" cy="276" rx="26" ry="10" fill="#1a1205" />
      <path d="M308 276q22-24 44 0" fill="#fbbf24" />
      {Array.from({ length: 14 }, (_, i) => <circle key={i} cx={310 + rnd() * 40} cy={262 + rnd() * 10} r="3" fill="#fde047" />)}
    </g>
  ),
  battlefield: ({ rnd }) => (
    <g>
      <circle cx="120" cy="90" r="40" fill="#fca5a5" opacity=".25" />
      <path d="M0 230l50-20 60 10 70-30 60 20 80-16 80 20v106H0z" fill="#1c1917" />
      {[60, 140, 250, 330].map((x, i) => (
        <g key={x}>
          <path d={`M${x} 300v-${70 + i * 8}`} stroke="#0c0a09" strokeWidth="3" />
          <path d={`M${x} ${230 - i * 8}h26l-6 10 6 10h-26`} fill="#7f1d1d" opacity=".8" />
        </g>
      ))}
      {Array.from({ length: 14 }, (_, i) => <path key={i} d={`M${rnd() * 400} ${250 + rnd() * 40}l${-8 + rnd() * 16}-30`} stroke="#57534e" strokeWidth="2" />)}
      {Array.from({ length: 40 }, (_, i) => <circle key={i} cx={rnd() * 400} cy={rnd() * 220} r={rnd() * 1.4} fill="#fb923c" opacity=".5" />)}
      {fog(240, "#a8a29e", 0.2)}
    </g>
  ),
};

/** The backdrop for one machine: `kind` from KINDS, its sky (top, middle, bottom) and light. */
export function NoirScene({ kind, sky, light = "#fbbf24", haze = "#000" }) {
  const Art = KINDS[kind];
  return <Frame id={kind} sky={sky} light={light} haze={haze} stars={!["underwater", "crypt", "storm", "furnace", "circuit", "throne", "treasury"].includes(kind)} draw={(rnd) => <Art rnd={rnd} light={light} />} />;
}
