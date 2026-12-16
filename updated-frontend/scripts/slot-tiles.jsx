import { createRoot } from "react-dom/client";

import { CanyonScene, LoungeScene, NileScene, SavannaScene, WinterScene } from "/src/features/games/slots/scenes.jsx";
import { NoirScene } from "/src/features/games/slots/noir-scenes.jsx";
import { SYMBOLS, SlotDefs } from "/src/features/games/slots/symbols.jsx";
import { SLOT_THEMES_2 } from "/src/features/games/slots/themes-2.jsx";
import { JackOLantern } from "/src/features/games/slots/grit/set-h.jsx";

const params = new URLSearchParams(location.search);
const Art = ({ game, id, size, style, label, tag }) => {
  const Symbol = SYMBOLS[game]?.[id];
  if (!Symbol) return null;
  return (
    <div style={{ position: "absolute", width: size, height: size, ...style }}>
      <Symbol label={label} tag={tag} />
    </div>
  );
};

/** A fan of playing cards for the dealer-table tiles ("JK" a joker). */
function DealerFan({ cards }) {
  const n = cards.length;
  const red = (c) => c[1] === "H" || c[1] === "D";
  const suit = { S: "♠", H: "♥", D: "♦", C: "♣" };
  return (
    <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
      {cards.map((c, i) => {
        const angle = (i - (n - 1) / 2) * (n > 3 ? 13 : 18);
        const joker = c === "JK";
        const ink = joker ? "#7c3aed" : red(c) ? "#dc2626" : "#0f172a";
        return (
          <g key={i} transform={`translate(333 610) rotate(${angle}) translate(-95 -470)`}>
            <rect x="5" y="9" width="190" height="270" rx="22" fill="#000" opacity=".3" />
            <rect x="0" y="0" width="190" height="270" rx="22" fill={joker ? "#f5f3ff" : "#fffdf5"} stroke="#cbd5e1" strokeWidth="5" />
            <text x="22" y="66" fill={ink} style={{ font: "800 60px Georgia, serif" }}>
              {joker ? "★" : c[0] === "T" ? "10" : c[0]}
            </text>
            <text x="95" y="190" textAnchor="middle" fill={ink} style={{ font: `900 ${joker ? 38 : 110}px Georgia, serif` }}>
              {joker ? "JOKER" : suit[c[1]]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/**
 * A painted-ink machine's tile from its in-game theme: the backdrop and colours of SLOT_THEMES_2,
 * two symbols up top, two down low and the hero in the middle. A coin low left shows a jackpot.
 */
function gritTile(game, title, [left, right, low, low2, hero]) {
  const t = SLOT_THEMES_2[game];
  const coin = (id) => (id === "C" ? { label: "x25", tag: "major" } : {});
  return {
    bg: t.bg,
    accent: t.edge,
    tag: "SLOT",
    title,
    scene: t.scene,
    art: (
      <>
        <Art game={game} id={left} size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game={game} id={right} size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game={game} id={low} size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} {...coin(low)} />
        <Art game={game} id={low2} size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} {...coin(low2)} />
        <Art game={game} id={hero} size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  };
}

const TILES = {
  boltcastle: gritTile("boltcastle", ["BOLTWORKS", "CASTLE"], ["bl", "ml", "C", "ch", "dia"]),
  flaresevens: gritTile("flaresevens", ["FLARE", "SEVENS"], ["hat", "lamp", "C", "W", "gem"]),
  cloverpyre: gritTile("cloverpyre", ["CLOVER", "PYRE"], ["bl", "ml", "C", "W", "dia"]),
  crimsoncourt: gritTile("crimsoncourt", ["CRIMSON", "COURT"], ["ru", "sa", "em", "W", "crown"]),
  rubythrone: gritTile("rubythrone", ["RUBY", "THRONE"], ["dia", "crown", "ru", "em", "W"]),
  dragongate: gritTile("dragongate", ["DRAGON", "GATE"], ["pearl", "gong", "peach", "cash", "W"]),
  frostfiresevens: gritTile("frostfiresevens", ["FROSTFIRE", "SEVENS"], ["s2", "bar", "C", "W", "s3"]),
  bamboobank: gritTile("bamboobank", ["BAMBOO", "BANK"], ["bamboo", "teapot", "C", "W", "panda"]),
  beckoningcats: gritTile("beckoningcats", ["BECKONING", "CATS"], ["fish", "yarn", "C", "W", "cat"]),
  duskwolf: gritTile("duskwolf", ["DUSK", "WOLF"], ["horse", "cougar", "C", "S", "bison"]),
  tripleblaze: gritTile("tripleblaze", ["TRIPLE", "BLAZE"], ["koi", "lotus", "C", "W", "drag"]),
  sparklersky: gritTile("sparklersky", ["SPARKLER", "SKY"], ["drum", "balloon", "C", "W", "rocket"]),
  prosperityspiral: gritTile("prosperityspiral", ["PROSPERITY", "SPIRAL"], ["koi", "lotus", "M", "W", "ingot"]),
  thunderclap: gritTile("thunderclap", ["THUNDER", "CLAP"], ["b7", "bar", "S", "W", "r7"]),
  safecracker: gritTile("safecracker", ["SAFECRACKER", "GULCH"], ["H1", "H2", "C", "collector", "W"]),
  carnivalheat: gritTile("carnivalheat", ["CARNIVAL", "HEAT"], ["H1", "H3", "M", "W", "H2"]),
  overloadcircuit: gritTile("overloadcircuit", ["OVERLOAD", "CIRCUIT"], ["hs", "ml", "C", "s7", "bl"]),
  hexhat: gritTile("hexhat", ["HEX", "& HAT"], ["egg", "corn", "S", "W", "pump"]),
  jadeelders: gritTile("jadeelders", ["JADE", "ELDERS"], ["eye", "scarab", "S", "W", "ankh"]),
  northstar: gritTile("northstar", ["NORTH STAR", "NIGHT"], ["bl", "ml", "S", "gr", "s7"]),
  charmcauldron: gritTile("charmcauldron", ["CHARM", "CAULDRON"], ["s7", "st", "C", "gr", "W"]),
  ironvow: gritTile("ironvow", ["IRON", "VOW"], ["rhino", "giraffe", "C", "W", "elephant"]),
  pumpkinpatch: {
    bg: "radial-gradient(120% 90% at 50% 0%, #4c1d95 0%, #1e0b3a 50%, #07030f 100%)",
    accent: "#fb923c",
    tag: "TOWER",
    title: ["PUMPKIN", "PATCH"],
    scene: <NoirScene kind="castle" sky={["#1e0b3a", "#4c1d95", "#07030f"]} light="#fb923c" />,
    art: (
      <svg viewBox="0 0 100 90" style={{ position: "absolute", left: 33, top: 40, width: 600, height: 540 }}>
        {[
          [20, 14, 0.36],
          [80, 14, 0.36],
          [50, 8, 0.4],
          [26, 48, 0.46],
          [74, 48, 0.46],
        ].map(([x, y, k], i) => (
          <g key={i} transform={`translate(${x} ${y + 14}) scale(${k}) translate(-50 -50)`} opacity={i < 3 ? 0.85 : 1}>
            <JackOLantern />
          </g>
        ))}
        <g transform="translate(50 52) scale(.62) translate(-50 -50)">
          <JackOLantern glow="#ffe27a" />
        </g>
      </svg>
    ),
  },
  starvault: {
    bg: "radial-gradient(130% 80% at 50% 15%, #3443b8 0%, #141a5a 50%, #04050f 100%)",
    accent: "#818cf8",
    tag: "SLOT",
    title: ["STAR", "VAULT"],
    art: (
      <>
        {Array.from({ length: 40 }, (_, i) => (
          <span key={i} style={{ position: "absolute", left: (i * 97) % 640, top: (i * 59) % 560, width: 2 + (i % 3), height: 2 + (i % 3), borderRadius: 9, background: "#fff", opacity: 0.35 + (i % 5) / 8 }} />
        ))}
        <Art game="starvault" id="planet" size={190} style={{ left: 30, top: 70 }} />
        <Art game="starvault" id="rocket" size={190} style={{ right: 36, top: 80 }} />
        <Art game="starvault" id="C" size={160} label="x10" style={{ left: 60, top: 390, transform: "rotate(-10deg)" }} />
        <Art game="starvault" id="C" size={160} label="x5" style={{ right: 60, top: 390, transform: "rotate(10deg)" }} />
        <Art game="starvault" id="astro" size={310} style={{ left: 178, top: 170 }} />
      </>
    ),
  },
  canyonstampede: {
    bg: "radial-gradient(120% 80% at 50% 15%, #ea7a26 0%, #7c2d12 50%, #1f0802 100%)",
    accent: "#fbbf24",
    tag: "SLOT",
    title: ["CANYON", "STAMPEDE"],
    scene: <CanyonScene />,
    art: (
      <>
        <Art game="canyonstampede" id="horse" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="canyonstampede" id="eagle" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="canyonstampede" id="C" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} label="x50" tag="major" />
        <Art game="canyonstampede" id="S" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="canyonstampede" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  velvetbull: {
    bg: "radial-gradient(120% 80% at 50% 15%, #7a2a14 0%, #3a1208 50%, #0c0402 100%)",
    accent: "#d4a24a",
    tag: "SLOT",
    title: ["VELVET", "BULL"],
    scene: <LoungeScene />,
    art: (
      <>
        <Art game="velvetbull" id="ht" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="velvetbull" id="sp" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="velvetbull" id="dm" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} />
        <Art game="velvetbull" id="S" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="velvetbull" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  bisoncoinrush: {
    bg: "radial-gradient(120% 80% at 50% 15%, #b4473a 0%, #4a1522 50%, #12050a 100%)",
    accent: "#fbbf24",
    tag: "SLOT",
    title: ["BISON", "COIN RUSH"],
    scene: <CanyonScene dusk />,
    art: (
      <>
        <Art game="bisoncoinrush" id="C" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} label="x5" tag="mini" />
        <Art game="bisoncoinrush" id="C" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} label="x12" tag="minor" />
        <Art game="bisoncoinrush" id="C" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} label="x2" />
        <Art game="bisoncoinrush" id="C" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} label="x30" tag="major" />
        <Art game="bisoncoinrush" id="collector" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  sunfirepharaoh: {
    bg: "radial-gradient(120% 80% at 50% 15%, #a8509a 0%, #2a1550 50%, #0a0618 100%)",
    accent: "#fbbf24",
    tag: "SLOT",
    title: ["SUNFIRE", "PHARAOH"],
    scene: <NileScene />,
    art: (
      <>
        <Art game="sunfirepharaoh" id="ankh" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="sunfirepharaoh" id="eye" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="sunfirepharaoh" id="scarab" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} />
        <Art game="sunfirepharaoh" id="S" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="sunfirepharaoh" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  savannacoins: {
    bg: "radial-gradient(120% 80% at 50% 15%, #f08a2a 0%, #7a3409 50%, #1f0c02 100%)",
    accent: "#4ade80",
    tag: "SLOT",
    title: ["SAVANNA", "COINS"],
    scene: <SavannaScene />,
    art: (
      <>
        <Art game="savannacoins" id="C" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} label="x5" tag="mini" />
        <Art game="savannacoins" id="C" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} label="x30" tag="major" />
        <Art game="savannacoins" id="C" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} label="x3" />
        <Art game="savannacoins" id="C" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} label="x12" tag="minor" />
        <Art game="savannacoins" id="collector" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  goldenmane: {
    bg: "radial-gradient(120% 80% at 50% 15%, #f08a2a 0%, #7a2e0c 50%, #210a02 100%)",
    accent: "#fbbf24",
    tag: "SLOT",
    title: ["GOLDEN", "MANE"],
    scene: <SavannaScene />,
    art: (
      <>
        <Art game="goldenmane" id="elephant" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="goldenmane" id="rhino" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="goldenmane" id="C" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} label="x25" tag="major" />
        <Art game="goldenmane" id="S" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="goldenmane" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  winterhowl: {
    bg: "radial-gradient(120% 80% at 50% 15%, #2f5aa8 0%, #0b1730 50%, #03060f 100%)",
    accent: "#93c5fd",
    tag: "SLOT",
    title: ["WINTER", "HOWL"],
    scene: <WinterScene />,
    art: (
      <>
        <Art game="winterhowl" id="stag" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="winterhowl" id="owl" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="winterhowl" id="bear" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} />
        <Art game="winterhowl" id="S" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="winterhowl" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  snakesladderslive: {
    bg: "radial-gradient(120% 80% at 50% 15%, #10b981 0%, #065f46 50%, #022c22 100%)",
    accent: "#fde047",
    tag: "MULTIPLAYER",
    title: ["SNAKES &", "LADDERS"],
    art: (
      <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
        <defs>
          <radialGradient id="sl-p-red" cx="35%" cy="30%" r="75%">
            <stop offset="0" stopColor="#fecaca" />
            <stop offset=".55" stopColor="#ef4444" />
            <stop offset="1" stopColor="#7f1d1d" />
          </radialGradient>
          <radialGradient id="sl-p-blue" cx="35%" cy="30%" r="75%">
            <stop offset="0" stopColor="#bfdbfe" />
            <stop offset=".55" stopColor="#3b82f6" />
            <stop offset="1" stopColor="#1e3a8a" />
          </radialGradient>
        </defs>
        {/* A tilted corner of the board. */}
        <g transform="translate(333 300) rotate(-8) translate(-260 -230)">
          <rect x="-12" y="-12" width="544" height="484" rx="26" fill="#92400e" />
          {Array.from({ length: 30 }, (_, i) => {
            const c = i % 6;
            const r = Math.floor(i / 6);
            const fills = ["#fff7d6", "#ffe4e6", "#dcfce7", "#e0f2fe", "#f3e8ff"];
            return <rect key={i} x={c * 87} y={r * 92} width="87" height="92" fill={fills[(r + c) % 5]} stroke="#fde68a" strokeWidth="1" />;
          })}
          {/* A ladder. */}
          <g transform="rotate(28 120 230)">
            <path d="M92 30v400M148 30v400" stroke="#5b2a07" strokeWidth="20" strokeLinecap="round" />
            <path d="M92 30v400M148 30v400" stroke="#d97706" strokeWidth="12" strokeLinecap="round" />
            {[70, 125, 180, 235, 290, 345, 400].map((y) => (
              <path key={y} d={`M92 ${y}h56`} stroke="#b45309" strokeWidth="11" />
            ))}
          </g>
          {/* A snake. */}
          <path d="M440 60C300 120 520 220 380 300S300 420 220 430" fill="none" stroke="#052e16" strokeWidth="46" strokeLinecap="round" />
          <path d="M440 60C300 120 520 220 380 300S300 420 220 430" fill="none" stroke="#16a34a" strokeWidth="38" strokeLinecap="round" />
          <path d="M440 60C300 120 520 220 380 300S300 420 220 430" fill="none" stroke="#86efac" strokeWidth="38" strokeDasharray="26 30" strokeLinecap="butt" />
          <g transform="translate(448 56) rotate(-30)">
            <path d="M34 0l20-8m-20 8l20 8" stroke="#dc2626" strokeWidth="5" strokeLinecap="round" />
            <ellipse cx="6" cy="0" rx="40" ry="30" fill="#16a34a" stroke="#052e16" strokeWidth="5" />
            <circle cx="18" cy="-13" r="9" fill="#fff" />
            <circle cx="18" cy="13" r="9" fill="#fff" />
            <circle cx="21" cy="-13" r="4.5" fill="#111827" />
            <circle cx="21" cy="13" r="4.5" fill="#111827" />
          </g>
        </g>
        {/* Two pawns and a die. */}
        {[
          [150, 430, "red"],
          [230, 470, "blue"],
        ].map(([x, y, c]) => (
          <g key={c} transform={`translate(${x} ${y}) scale(2.2)`}>
            <ellipse cx="0" cy="24" rx="20" ry="7" fill="#000" opacity=".35" />
            <path d="M-19 22c0-14 6-24 12-30h14c6 6 12 16 12 30z" fill={`url(#sl-p-${c})`} stroke="#0f172a" strokeWidth="2.5" />
            <circle cx="0" cy="-16" r="15" fill={`url(#sl-p-${c})`} stroke="#0f172a" strokeWidth="2.5" />
            <ellipse cx="-5" cy="-21" rx="6" ry="4" fill="#fff" opacity=".8" />
          </g>
        ))}
        <g transform="translate(500 420) rotate(16)">
          <rect x="-62" y="-62" width="124" height="124" rx="26" fill="#fff" stroke="#cbd5e1" strokeWidth="5" />
          {[
            [-30, -30],
            [30, -30],
            [0, 0],
            [-30, 30],
            [30, 30],
          ].map(([x, y]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r="12" fill="#0f172a" />
          ))}
        </g>
      </svg>
    ),
  },
  pokerlive: {
    bg: "radial-gradient(120% 80% at 50% 15%, #16a34a 0%, #14532d 50%, #020617 100%)",
    accent: "#fde047",
    tag: "MULTIPLAYER",
    title: ["POKER", "HOLD'EM"],
    art: (
      <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
        {/* Two hole cards (an ace of spades and a king of hearts) over stacks of chips. */}
        {[
          [-14, "A", "#0f172a", "spade"],
          [12, "K", "#dc2626", "heart"],
        ].map(([angle, rank, ink, suit]) => (
          <g key={rank} transform={`translate(333 600) rotate(${angle}) translate(-110 -500)`}>
            <rect x="6" y="10" width="220" height="310" rx="24" fill="#000" opacity=".35" />
            <rect x="0" y="0" width="220" height="310" rx="24" fill="#fffdf5" stroke="#cbd5e1" strokeWidth="6" />
            <text x="26" y="78" fill={ink} style={{ font: "800 72px Georgia, serif" }}>
              {rank}
            </text>
            <g transform="translate(110 180) scale(2.6)" fill={ink}>
              {suit === "spade" ? (
                <path d="M0-22C-6-12-22-4-22 8c0 8 8 12 16 8-1 6-4 10-8 12h28c-4-2-7-6-8-12 8 4 16 0 16-8 0-12-16-20-22-30z" />
              ) : (
                <path d="M0 24C-18 10-24 0-24-9c0-10 8-15 14-15 5 0 8 3 10 7 2-4 5-7 10-7 6 0 14 5 14 15 0 9-6 19-24 33z" />
              )}
            </g>
          </g>
        ))}
        {[
          [120, 520, "#2563eb", 4],
          [546, 520, "#dc2626", 3],
          [470, 556, "#16a34a", 2],
        ].map(([x, y, c, n]) => (
          <g key={c}>
            {Array.from({ length: n }, (_, i) => (
              <g key={i} transform={`translate(${x} ${y - i * 18})`}>
                <ellipse rx="62" ry="22" cy="8" fill="#000" opacity=".25" />
                <ellipse rx="62" ry="22" fill={c} stroke="#fff" strokeWidth="9" strokeDasharray="18 14" />
              </g>
            ))}
          </g>
        ))}
      </svg>
    ),
  },
  chemmy: {
    bg: "radial-gradient(120% 80% at 50% 15%, #9f1239 0%, #4c0519 52%, #12020a 100%)",
    accent: "#fde047",
    tag: "MULTIPLAYER",
    title: ["CHEMIN", "DE FER"],
    art: (
      <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
        {/* A natural nine (a 9 and a king) and the banco plaque. */}
        {[
          [-12, "9", "#dc2626", "heart"],
          [12, "K", "#0f172a", "spade"],
        ].map(([angle, rank, ink, suit]) => (
          <g key={rank} transform={`translate(333 590) rotate(${angle}) translate(-110 -500)`}>
            <rect x="6" y="10" width="220" height="310" rx="24" fill="#000" opacity=".35" />
            <rect x="0" y="0" width="220" height="310" rx="24" fill="#fffdf5" stroke="#cbd5e1" strokeWidth="6" />
            <text x="26" y="78" fill={ink} style={{ font: "800 72px Georgia, serif" }}>
              {rank}
            </text>
            <g transform="translate(110 180) scale(2.6)" fill={ink}>
              {suit === "spade" ? (
                <path d="M0-22C-6-12-22-4-22 8c0 8 8 12 16 8-1 6-4 10-8 12h28c-4-2-7-6-8-12 8 4 16 0 16-8 0-12-16-20-22-30z" />
              ) : (
                <path d="M0 24C-18 10-24 0-24-9c0-10 8-15 14-15 5 0 8 3 10 7 2-4 5-7 10-7 6 0 14 5 14 15 0 9-6 19-24 33z" />
              )}
            </g>
          </g>
        ))}
        <g transform="translate(333 520) rotate(-4)">
          <rect x="-150" y="-46" width="300" height="92" rx="18" fill="#ca8a04" stroke="#fde68a" strokeWidth="8" />
          <text x="0" y="24" textAnchor="middle" fill="#451a03" style={{ font: "900 64px 'Lilita One', Arial, sans-serif" }}>
            BANCO
          </text>
        </g>
      </svg>
    ),
  },
  baccaratlive: {
    bg: "radial-gradient(120% 80% at 50% 15%, #15803d 0%, #14532d 52%, #04140b 100%)",
    accent: "#fde047",
    tag: "LIVE SHOE",
    title: ["BACCARAT", "LIVE"],
    art: (
      <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
        {/* The shoe with a card coming out, and the road beads. */}
        <g transform="translate(120 170)">
          <path d="M0 260 L60 40 L380 40 L420 260 Z" fill="#3f1d0b" stroke="#ca8a04" strokeWidth="10" />
          <rect x="70" y="54" width="300" height="60" rx="10" fill="#1c0a02" />
          <g transform="translate(250 120) rotate(14)">
            <rect x="0" y="0" width="150" height="210" rx="18" fill="#fffdf5" stroke="#cbd5e1" strokeWidth="5" />
            <text x="18" y="58" fill="#dc2626" style={{ font: "800 54px Georgia, serif" }}>
              8
            </text>
          </g>
        </g>
        {["#dc2626", "#dc2626", "#2563eb", "#dc2626", "#16a34a", "#2563eb", "#2563eb"].map((c, i) => (
          <circle key={i} cx={130 + i * 68} cy={520} r={26} fill="#fff" stroke={c} strokeWidth="10" />
        ))}
      </svg>
    ),
  },
  callbreak: {
    bg: "radial-gradient(120% 80% at 50% 15%, #0f766e 0%, #134e4a 52%, #021716 100%)",
    accent: "#fde047",
    tag: "MULTIPLAYER",
    title: ["CALL", "BREAK"],
    art: (
      <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
        {/* A fan of spades (the trumps) and a bid of 4. */}
        {[
          [-24, "A"],
          [-8, "K"],
          [8, "Q"],
          [24, "J"],
        ].map(([angle, rank]) => (
          <g key={rank} transform={`translate(333 620) rotate(${angle}) translate(-90 -480)`}>
            <rect x="5" y="9" width="180" height="256" rx="20" fill="#000" opacity=".3" />
            <rect x="0" y="0" width="180" height="256" rx="20" fill="#fffdf5" stroke="#cbd5e1" strokeWidth="5" />
            <text x="20" y="62" fill="#0f172a" style={{ font: "800 56px Georgia, serif" }}>
              {rank}
            </text>
            <path transform="translate(90 150) scale(2.2)" d="M0-22C-6-12-22-4-22 8c0 8 8 12 16 8-1 6-4 10-8 12h28c-4-2-7-6-8-12 8 4 16 0 16-8 0-12-16-20-22-30z" fill="#0f172a" />
          </g>
        ))}
        <g transform="translate(520 470)">
          <circle r="64" fill="#fde047" stroke="#fff" strokeWidth="10" />
          <text y="30" textAnchor="middle" fill="#713f12" style={{ font: "900 86px 'Lilita One', Arial, sans-serif" }}>
            4
          </text>
        </g>
      </svg>
    ),
  },
  blackjacktable: {
    bg: "radial-gradient(120% 80% at 50% 15%, #0369a1 0%, #0c4a6e 52%, #020617 100%)",
    accent: "#fde047",
    tag: "MULTIPLAYER",
    title: ["BLACKJACK", "TABLES"],
    art: (
      <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
        {/* A blackjack (ace and king) over stacks of chips, and 3:2. */}
        {[
          [-12, "A", "#0f172a", "spade"],
          [12, "K", "#dc2626", "heart"],
        ].map(([angle, rank, ink, suit]) => (
          <g key={rank} transform={`translate(333 590) rotate(${angle}) translate(-110 -500)`}>
            <rect x="6" y="10" width="220" height="310" rx="24" fill="#000" opacity=".35" />
            <rect x="0" y="0" width="220" height="310" rx="24" fill="#fffdf5" stroke="#cbd5e1" strokeWidth="6" />
            <text x="26" y="78" fill={ink} style={{ font: "800 72px Georgia, serif" }}>
              {rank}
            </text>
            <g transform="translate(110 180) scale(2.6)" fill={ink}>
              {suit === "spade" ? (
                <path d="M0-22C-6-12-22-4-22 8c0 8 8 12 16 8-1 6-4 10-8 12h28c-4-2-7-6-8-12 8 4 16 0 16-8 0-12-16-20-22-30z" />
              ) : (
                <path d="M0 24C-18 10-24 0-24-9c0-10 8-15 14-15 5 0 8 3 10 7 2-4 5-7 10-7 6 0 14 5 14 15 0 9-6 19-24 33z" />
              )}
            </g>
          </g>
        ))}
        <g transform="translate(540 470)">
          <circle r="66" fill="#fde047" stroke="#fff" strokeWidth="10" strokeDasharray="20 14" />
          <text y="22" textAnchor="middle" fill="#713f12" style={{ font: "900 58px 'Lilita One', Arial, sans-serif" }}>
            3:2
          </text>
        </g>
      </svg>
    ),
  },
  carrom: {
    bg: "radial-gradient(120% 80% at 50% 15%, #c2410c 0%, #7c2d12 52%, #1c0a02 100%)",
    accent: "#fde047",
    tag: "MULTIPLAYER",
    title: ["CARROM", "LIVE"],
    art: (
      <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
        {/* A carrom board from above: pockets, the queen, coins and the striker flicked toward them. */}
        <g transform="translate(333 300) rotate(-8)">
          <rect x="-230" y="-230" width="460" height="460" rx="26" fill="#5b3412" />
          <rect x="-200" y="-200" width="400" height="400" rx="10" fill="#f2d49b" />
          {[
            [-178, -178],
            [178, -178],
            [-178, 178],
            [178, 178],
          ].map(([x, y]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r="24" fill="#1c1208" />
          ))}
          <circle r="62" fill="none" stroke="#b91c1c" strokeWidth="4" opacity=".6" />
          <circle r="26" fill="#e11d48" stroke="#9f1239" strokeWidth="4" />
          {[0, 60, 120, 180, 240, 300].map((a, i) => (
            <circle key={a} cx={Math.cos((a * Math.PI) / 180) * 50} cy={Math.sin((a * Math.PI) / 180) * 50} r="22" fill={i % 2 ? "#3b2f2f" : "#fffaf0"} stroke="#000" strokeOpacity=".3" strokeWidth="3" />
          ))}
          <line x1="-120" y1="150" x2="120" y2="150" stroke="#78350f" strokeWidth="4" />
          <circle cx="40" cy="150" r="30" fill="#fde68a" stroke="#b45309" strokeWidth="6" />
          <path d="M40 112 L40 70" stroke="#0f172a" strokeWidth="6" strokeDasharray="12 10" />
        </g>
      </svg>
    ),
  },
  "dealer-threecard": {
    bg: "radial-gradient(120% 80% at 50% 15%, #047857 0%, #064e3b 55%, #020617 100%)",
    accent: "#fde047",
    tag: "PAIR PLUS",
    title: ["THREE CARD", "POKER"],
    art: <DealerFan cards={["QS", "KS", "AS"]} />,
  },
  "dealer-uth": {
    bg: "radial-gradient(120% 80% at 50% 15%, #0369a1 0%, #0c4a6e 55%, #020617 100%)",
    accent: "#fde047",
    tag: "BLIND 500:1",
    title: ["ULTIMATE", "HOLD'EM"],
    art: <DealerFan cards={["AH", "KH"]} />,
  },
  "dealer-casinoholdem": {
    bg: "radial-gradient(120% 80% at 50% 15%, #0f766e 0%, #134e4a 55%, #020617 100%)",
    accent: "#fde047",
    tag: "CALL 2X",
    title: ["CASINO", "HOLD'EM"],
    art: <DealerFan cards={["AS", "AD"]} />,
  },
  "dealer-caribbean": {
    bg: "radial-gradient(120% 80% at 50% 15%, #0891b2 0%, #164e63 55%, #020617 100%)",
    accent: "#fde047",
    tag: "100:1",
    title: ["CARIBBEAN", "STUD"],
    art: <DealerFan cards={["TS", "JS", "QS", "KS", "AS"]} />,
  },
  "dealer-letitride": {
    bg: "radial-gradient(120% 80% at 50% 15%, #6d28d9 0%, #3b0764 55%, #020617 100%)",
    accent: "#fde047",
    tag: "1000:1",
    title: ["LET IT", "RIDE"],
    art: <DealerFan cards={["TD", "TH", "TS"]} />,
  },
  "dealer-war": {
    bg: "radial-gradient(120% 80% at 50% 15%, #be123c 0%, #4c0519 55%, #020617 100%)",
    accent: "#fde047",
    tag: "GO TO WAR",
    title: ["CASINO", "WAR"],
    art: <DealerFan cards={["KS", "KH"]} />,
  },
  "dealer-paigow": {
    bg: "radial-gradient(120% 80% at 50% 15%, #b45309 0%, #451a03 55%, #020617 100%)",
    accent: "#fde047",
    tag: "JOKER WILD",
    title: ["PAI GOW", "POKER"],
    art: <DealerFan cards={["AS", "AD", "JK"]} />,
  },
  colourclash: {
    bg: "radial-gradient(120% 80% at 50% 15%, #7c3aed 0%, #3b0764 52%, #12021f 100%)",
    accent: "#fde047",
    tag: "MULTIPLAYER",
    title: ["COLOUR", "CLASH"],
    art: (
      <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
        {/* A fan of four cards: a red 7, a yellow skip, a green +2 and a wild. */}
        {[
          [-30, "#f87171", "#dc2626", "7"],
          [-10, "#fde047", "#eab308", "⊘"],
          [10, "#4ade80", "#16a34a", "+2"],
          [30, null, null, "+4"],
        ].map(([angle, a, b, sym]) => (
          <g key={angle} transform={`translate(333 640) rotate(${angle}) translate(-80 -470) scale(0.9)`}>
            <defs>
              {a && (
                <linearGradient id={`cc-${angle}`} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor={a} />
                  <stop offset="1" stopColor={b} />
                </linearGradient>
              )}
              <clipPath id={`cc-clip-${angle}`}>
                <rect x="0" y="0" width="180" height="270" rx="22" />
              </clipPath>
            </defs>
            <rect x="0" y="0" width="180" height="270" rx="22" fill={a ? `url(#cc-${angle})` : "#0f172a"} />
            <g clipPath={`url(#cc-clip-${angle})`}>
            <g transform="translate(90 135) rotate(-24)">
              {a ? (
                <ellipse rx="54" ry="88" fill="#fff" />
              ) : (
                <>
                  <path d="M0 0 L0 -96 A60 96 0 0 1 60 0 Z" fill="#dc2626" />
                  <path d="M0 0 L60 0 A60 96 0 0 1 0 96 Z" fill="#2563eb" />
                  <path d="M0 0 L0 96 A60 96 0 0 1 -60 0 Z" fill="#16a34a" />
                  <path d="M0 0 L-60 0 A60 96 0 0 1 0 -96 Z" fill="#eab308" />
                </>
              )}
            </g>
            </g>
            {sym === "⊘" ? (
              <g transform="translate(90 135)" stroke={b} strokeWidth="14" fill="none">
                <circle r="34" />
                <line x1="-24" y1="24" x2="24" y2="-24" />
              </g>
            ) : (
              <text x="90" y="160" textAnchor="middle" fill={a ? b : "#fff"} stroke={a ? "none" : "#0f172a"} strokeWidth="5" paintOrder="stroke" style={{ font: `900 ${sym.length > 1 ? 66 : 88}px 'Lilita One', Arial, sans-serif` }}>
                {sym}
              </text>
            )}
            <rect x="0" y="0" width="180" height="270" rx="22" fill="none" stroke="#fff" strokeWidth="8" />
          </g>
        ))}
      </svg>
    ),
  },
  teenpattilive: {
    bg: "radial-gradient(120% 80% at 50% 15%, #14a08a 0%, #08493f 52%, #03211c 100%)",
    accent: "#fde047",
    tag: "MULTIPLAYER",
    title: ["TEEN PATTI", "LIVE"],
    art: (
      <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
        <defs>
          <linearGradient id="tp-face" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#e2e8f0" />
          </linearGradient>
          <path id="tp-heart" d="M50 88 C20 66 4 48 4 30 C4 16 15 6 28 6 C38 6 46 12 50 20 C54 12 62 6 72 6 C85 6 96 16 96 30 C96 48 80 66 50 88 Z" />
          <path id="tp-diamond" d="M50 4 L90 50 L50 96 L10 50 Z" />
          <path id="tp-spade" d="M50 4 C30 30 6 44 6 62 C6 76 18 84 30 82 C38 80 44 76 46 70 C44 82 40 90 34 96 H66 C60 90 56 82 54 70 C56 76 62 80 70 82 C82 84 94 76 94 62 C94 44 70 30 50 4 Z" />
        </defs>
        {/* A trail of aces fanned over the table, with chips. */}
        <ellipse cx="333" cy="470" rx="300" ry="90" fill="#000" opacity=".25" />
        {[
          [-26, "#e11d48", "tp-heart"],
          [0, "#0f172a", "tp-spade"],
          [26, "#e11d48", "tp-diamond"],
        ].map(([angle, ink, suit]) => (
          <g key={angle} transform={`translate(333 590) rotate(${angle}) translate(-100 -440)`}>
            <rect x="0" y="0" width="200" height="280" rx="22" fill="url(#tp-face)" stroke="#94a3b8" strokeWidth="4" />
            <text x="24" y="70" fill={ink} style={{ font: "900 66px Georgia, serif" }}>
              A
            </text>
            <use href={`#${suit}`} fill={ink} transform="translate(26 84) scale(.4)" />
            <use href={`#${suit}`} fill={ink} transform="translate(52 110) scale(.96)" />
          </g>
        ))}
        {[
          [110, 500, "#facc15"],
          [140, 470, "#ef4444"],
          [540, 505, "#22c55e"],
          [570, 470, "#38bdf8"],
        ].map(([x, y, c]) => (
          <g key={`${x}`} transform={`translate(${x} ${y})`}>
            <ellipse cx="0" cy="10" rx="46" ry="16" fill="#000" opacity=".35" />
            <ellipse cx="0" cy="0" rx="46" ry="16" fill={c} stroke="#fff" strokeWidth="5" strokeDasharray="14 10" />
          </g>
        ))}
      </svg>
    ),
  },
  rummytour: {
    bg: "radial-gradient(120% 80% at 50% 15%, #7c2d12 0%, #451a03 52%, #1c0a02 100%)",
    accent: "#fde047",
    tag: "POOL · DEALS",
    title: ["POOL", "RUMMY"],
    art: (
      <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
        {/* A pure sequence of spades and the pool scoreboard: 101 to stay under. */}
        {[
          [-22, "4"],
          [-4, "5"],
          [14, "6"],
        ].map(([angle, rank]) => (
          <g key={rank} transform={`translate(300 600) rotate(${angle}) translate(-90 -440)`}>
            <rect x="5" y="9" width="180" height="252" rx="20" fill="#000" opacity=".3" />
            <rect x="0" y="0" width="180" height="252" rx="20" fill="#fffdf5" stroke="#cbd5e1" strokeWidth="5" />
            <text x="20" y="62" fill="#0f172a" style={{ font: "800 58px Georgia, serif" }}>
              {rank}
            </text>
            <path transform="translate(90 150) scale(2.1)" d="M0-22C-6-12-22-4-22 8c0 8 8 12 16 8-1 6-4 10-8 12h28c-4-2-7-6-8-12 8 4 16 0 16-8 0-12-16-20-22-30z" fill="#0f172a" />
          </g>
        ))}
        <g transform="translate(528 430) rotate(8)">
          <rect x="-92" y="-70" width="184" height="140" rx="18" fill="#fde047" stroke="#fff" strokeWidth="8" />
          <text x="0" y="-24" textAnchor="middle" fill="#713f12" style={{ font: "900 26px Arial, sans-serif", letterSpacing: 3 }}>
            OUT AT
          </text>
          <text x="0" y="44" textAnchor="middle" fill="#713f12" style={{ font: "900 74px 'Lilita One', Arial, sans-serif" }}>
            101
          </text>
        </g>
      </svg>
    ),
  },
  rummylive: {
    bg: "radial-gradient(120% 80% at 50% 15%, #c0264f 0%, #6b0f2b 52%, #330612 100%)",
    accent: "#fde047",
    tag: "MULTIPLAYER",
    title: ["RUMMY", "LIVE"],
    art: (
      <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
        <defs>
          <linearGradient id="ru-face" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#e2e8f0" />
          </linearGradient>
          <linearGradient id="ru-joker" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8b5cf6" />
            <stop offset=".55" stopColor="#6d28d9" />
            <stop offset="1" stopColor="#312e81" />
          </linearGradient>
          <path id="ru-heart" d="M50 88 C20 66 4 48 4 30 C4 16 15 6 28 6 C38 6 46 12 50 20 C54 12 62 6 72 6 C85 6 96 16 96 30 C96 48 80 66 50 88 Z" />
        </defs>
        {/* A fan of a pure sequence (8, 9, 10 of hearts) and a joker. */}
        {[
          [-36, "8"],
          [-12, "9"],
          [12, "10"],
        ].map(([angle, rank]) => (
          <g key={rank} transform={`translate(333 600) rotate(${angle}) translate(-95 -420)`}>
            <rect x="0" y="0" width="190" height="266" rx="20" fill="url(#ru-face)" stroke="#94a3b8" strokeWidth="4" />
            <text x="22" y="62" fill="#e11d48" style={{ font: "900 58px Georgia, serif" }}>
              {rank}
            </text>
            <use href="#ru-heart" fill="#e11d48" transform="translate(22 74) scale(.42)" />
            <use href="#ru-heart" fill="#e11d48" transform="translate(70 130) scale(1.05)" />
          </g>
        ))}
        <g transform="translate(333 600) rotate(36) translate(-95 -420)">
          <rect x="0" y="0" width="190" height="266" rx="20" fill="url(#ru-joker)" stroke="#fcd34d" strokeWidth="6" />
          <path d="M95 52l17 36 40 6-29 27 7 40-35-19-35 19 7-40-29-27 40-6z" fill="#fcd34d" stroke="#92400e" strokeWidth="3" />
          <text x="95" y="226" textAnchor="middle" fill="#fde68a" style={{ font: "900 34px Arial, sans-serif", letterSpacing: 4 }}>
            JOKER
          </text>
        </g>
        {/* Chips at the foot of the fan. */}
        {[
          [120, 520, "#facc15"],
          [548, 512, "#22c55e"],
          [575, 470, "#38bdf8"],
        ].map(([x, y, c]) => (
          <g key={`${x}`} transform={`translate(${x} ${y})`}>
            <ellipse cx="0" cy="10" rx="46" ry="16" fill="#000" opacity=".35" />
            <ellipse cx="0" cy="0" rx="46" ry="16" fill={c} stroke="#fff" strokeWidth="5" strokeDasharray="14 10" />
          </g>
        ))}
      </svg>
    ),
  },
  ludolive: {
    bg: "radial-gradient(120% 80% at 50% 15%, #6366f1 0%, #312e81 52%, #1e1b4b 100%)",
    accent: "#fde047",
    tag: "MULTIPLAYER",
    title: ["LUDO", "LIVE"],
    art: (
      <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
        <defs>
          {[
            ["red", "#fecaca", "#ef4444", "#7f1d1d"],
            ["green", "#bbf7d0", "#22c55e", "#14532d"],
            ["yellow", "#fef9c3", "#facc15", "#854d0e"],
            ["blue", "#bfdbfe", "#3b82f6", "#1e3a8a"],
          ].map(([c, a, b, d]) => (
            <radialGradient key={c} id={`lu-p-${c}`} cx="35%" cy="30%" r="75%">
              <stop offset="0" stopColor={a} />
              <stop offset=".55" stopColor={b} />
              <stop offset="1" stopColor={d} />
            </radialGradient>
          ))}
        </defs>
        {/* A tilted board: four yards round the cross, home in the middle. */}
        <g transform="translate(333 290) rotate(-10) translate(-225 -225)">
          <rect x="-14" y="-14" width="478" height="478" rx="30" fill="#a5b4fc" />
          <rect x="0" y="0" width="450" height="450" rx="18" fill="#fffdf5" />
          {Array.from({ length: 15 }, (_, r) =>
            Array.from({ length: 15 }, (_, c) => {
              const arm = (r >= 6 && r <= 8) !== (c >= 6 && c <= 8);
              return arm ? <rect key={`${r}-${c}`} x={c * 30} y={r * 30} width="30" height="30" fill="none" stroke="#cbd5e1" strokeWidth="1.5" /> : null;
            })
          )}
          {[
            [1, 7, 1, 5, "#22c55e", true],
            [7, 1, 1, 5, "#ef4444", false],
            [7, 9, 1, 5, "#facc15", false],
            [9, 7, 1, 5, "#3b82f6", true],
          ].map(([r, c, , n, fill, down]) => (
            <rect key={fill} x={c * 30} y={r * 30} width={down ? 30 : n * 30} height={down ? n * 30 : 30} fill={fill} />
          ))}
          {[
            [0, 0, "#ef4444"],
            [0, 270, "#22c55e"],
            [270, 270, "#facc15"],
            [270, 0, "#3b82f6"],
          ].map(([y, x, fill]) => (
            <g key={fill}>
              <rect x={x + 3} y={y + 3} width="174" height="174" rx="20" fill={fill} />
              <rect x={x + 30} y={y + 30} width="120" height="120" rx="16" fill="#fff" />
              {[
                [60, 60],
                [120, 60],
                [60, 120],
                [120, 120],
              ].map(([dx, dy]) => (
                <circle key={`${dx}${dy}`} cx={x + dx} cy={y + dy} r="17" fill={fill} opacity=".35" />
              ))}
            </g>
          ))}
          <polygon points="180,180 180,270 225,225" fill="#ef4444" />
          <polygon points="180,180 270,180 225,225" fill="#22c55e" />
          <polygon points="270,180 270,270 225,225" fill="#facc15" />
          <polygon points="180,270 270,270 225,225" fill="#3b82f6" />
        </g>
        {/* Pawns racing, and a die. */}
        {[
          [170, 440, "red"],
          [250, 480, "green"],
          [400, 470, "yellow"],
          [110, 330, "blue"],
        ].map(([x, y, c]) => (
          <g key={c} transform={`translate(${x} ${y}) scale(2.1)`}>
            <ellipse cx="0" cy="24" rx="20" ry="7" fill="#000" opacity=".35" />
            <path d="M-19 22c0-14 6-24 12-30h14c6 6 12 16 12 30z" fill={`url(#lu-p-${c})`} stroke="#0f172a" strokeWidth="2.5" />
            <circle cx="0" cy="-16" r="15" fill={`url(#lu-p-${c})`} stroke="#0f172a" strokeWidth="2.5" />
            <ellipse cx="-5" cy="-21" rx="6" ry="4" fill="#fff" opacity=".8" />
          </g>
        ))}
        <g transform="translate(530 400) rotate(18)">
          <rect x="-62" y="-62" width="124" height="124" rx="26" fill="#fff" stroke="#cbd5e1" strokeWidth="5" />
          {[
            [-30, -30],
            [30, -30],
            [-30, 0],
            [30, 0],
            [-30, 30],
            [30, 30],
          ].map(([x, y]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r="12" fill="#0f172a" />
          ))}
        </g>
      </svg>
    ),
  },
  novaplinko: {
    bg: "radial-gradient(120% 80% at 50% 10%, #4338ca 0%, #1e1b6b 50%, #070616 100%)",
    accent: "#a5b4fc",
    tag: "INSTANT",
    title: ["NOVA", "PLINKO"],
    art: (
      <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
        <defs>
          <radialGradient id="t-peg" cx="35%" cy="30%" r="70%">
            <stop offset="0" stopColor="#fff" />
            <stop offset="1" stopColor="#818cf8" />
          </radialGradient>
          <radialGradient id="t-nova" cx="35%" cy="30%" r="70%">
            <stop offset="0" stopColor="#fff" />
            <stop offset=".4" stopColor="#fde047" />
            <stop offset="1" stopColor="#ea580c" />
          </radialGradient>
        </defs>
        {Array.from({ length: 7 }, (_, row) =>
          Array.from({ length: row + 3 }, (_, j) => <circle key={`${row}-${j}`} cx={333 + (j - (row + 2) / 2) * 66} cy={90 + row * 58} r="10" fill="url(#t-peg)" />),
        )}
        {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((k) => (
          <rect key={k} x={333 + k * 66 - 29} y={490} width="58" height="46" rx="10" fill={`hsl(${45 - Math.abs(k) * 11} 90% 55%)`} />
        ))}
        <circle cx="300" cy="262" r="60" fill="#fde047" opacity=".25" />
        <circle cx="300" cy="262" r="30" fill="url(#t-nova)" stroke="#fff" strokeWidth="3" />
        <path d="M300 205l8 30 30-8-22 22 22 22-30-8-8 30-8-30-30 8 22-22-22-22 30 8z" fill="#fff" opacity=".85" />
        <circle cx="430" cy="380" r="20" fill="url(#t-nova)" opacity=".9" />
      </svg>
    ),
  },
  carrierace: {
    bg: "linear-gradient(180deg, #0a2a6e 0%, #2a78d0 46%, #8fd0ff 62%, #ffe1b0 68%, #1668b8 68.2%, #06264f 100%)",
    accent: "#fbbf24",
    tag: "CRASH",
    title: ["CARRIER", "ACE"],
    art: (
      <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
        <defs>
          <linearGradient id="c-hull" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#8492a6" />
            <stop offset="1" stopColor="#343d4b" />
          </linearGradient>
          <linearGradient id="c-plane" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f8625a" />
            <stop offset=".45" stopColor="#d62828" />
            <stop offset="1" stopColor="#8f1717" />
          </linearGradient>
          <radialGradient id="c-warn" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#ef4444" stopOpacity=".6" />
            <stop offset="1" stopColor="#ef4444" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="c-sun" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#fff7d6" />
            <stop offset=".3" stopColor="#ffe9a8" stopOpacity=".8" />
            <stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="540" cy="548" r="150" fill="url(#c-sun)" />
        {[
          [70, 120, 1],
          [430, 70, 0.8],
          [300, 330, 0.7],
        ].map(([x, y, k]) => (
          <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${k})`} fill="#fff" opacity=".9">
            <circle cx="30" cy="30" r="28" />
            <circle cx="70" cy="20" r="34" />
            <circle cx="112" cy="32" r="26" />
            <rect x="20" y="30" width="100" height="26" rx="13" />
          </g>
        ))}
        {/* The carrier. */}
        <g transform="translate(20 0)">
          <path d="M-10 560H520L480 618H16L-10 584z" fill="url(#c-hull)" />
          <rect x="-16" y="553" width="548" height="9" fill="#3f4856" />
          <rect x="-16" y="553" width="548" height="2" fill="#cbd5e1" />
          {Array.from({ length: 12 }, (_, i) => (
            <rect key={i} x={i * 44} y="556" width="18" height="2" fill="#fde047" />
          ))}
          <rect x="300" y="500" width="54" height="53" fill="#8f9bad" />
          <rect x="308" y="474" width="38" height="26" fill="#9aa7b8" />
          <rect x="318" y="458" width="18" height="16" fill="#9aa7b8" />
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={312 + i * 8} y="480" width="5" height="6" fill="#fde68a" />
          ))}
          <path d="M327 458V430M314 440h26" stroke="#cbd5e1" strokeWidth="3" />
        </g>
        {/* Missiles. */}
        {[
          [570, 110, 0.9],
          [520, 370, 0.8],
        ].map(([x, y, k]) => (
          <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${k})`}>
            <circle r="80" fill="url(#c-warn)" />
            <g transform="rotate(-7)">
              <path d="M32-8 56-24V-8zM32 8 56 24V8z" fill="#475569" />
              <rect x="-32" y="-8" width="88" height="16" fill="#e5e7eb" />
              <path d="M-56 0Q-45-8-32-8V8Q-45 8-56 0z" fill="#dc2626" />
              <path d="M-21-8h6v16h-6zM-8-8h6v16h-6z" fill="#facc15" />
            </g>
          </g>
        ))}
        {/* Bonuses. */}
        {[
          [96, 430, "+5", "#60a5fa", "#fff", "#0b2a6b"],
          [560, 230, "×3", "#fbbf24", "#fef08a", "#7c2d12"],
          [260, 90, "+10", "#60a5fa", "#fff", "#0b2a6b"],
        ].map(([x, y, text, glowColour, ink, edge]) => (
          <g key={text}>
            <circle cx={x} cy={y} r="62" fill={glowColour} opacity=".35" />
            <circle cx={x} cy={y} r="40" fill={glowColour} opacity=".5" />
            <text x={x} y={y + 20} textAnchor="middle" fontFamily="'Lilita One', sans-serif" fontSize="58" fill={ink} stroke={edge} strokeWidth="8" paintOrder="stroke" strokeLinejoin="round">
              {text}
            </text>
          </g>
        ))}
        {/* The retro plane. */}
        <g transform="translate(255 265) rotate(-12) scale(3.1)">
          <path d="M22 1H-12Q-18-3-12-5L18-4Q26-3 22 1z" fill="#9b1c1c" />
          <path d="M-34-6Q-40-27-50-28-57-27-55-18L-52-3z" fill="#fff1d0" stroke="#2b1810" strokeOpacity=".55" />
          <path d="M-38-23h-16v3.4h16zM-35-16h-21v3.4h21zM-34-9h-20v3.400h20z" fill="#d62828" />
          <path d="M38-11Q6-13-20-8-44-5-54-3V2Q-40 5-18 9 10 13 38 11z" fill="url(#c-plane)" stroke="#2b1810" strokeOpacity=".55" />
          <path d="M38 5Q0 7-53 1.500L-40 5Q-18 10.500 10 12.400 26 12.400 38 11z" fill="#fff1d0" />
          <path d="M34 2.400Q0 4.400-54-.600" fill="none" stroke="#f5c242" strokeWidth="2.200" />
          <circle cx="-24" cy="-1.500" r="5.400" fill="#fff1d0" />
          <circle cx="-24" cy="-1.500" r="3.400" fill="#1e3a8a" />
          <circle cx="-24" cy="-1.500" r="1.600" fill="#d62828" />
          <path d="M30-11.500 46-12.500Q51 0 46 12.500L30 11.500z" fill="#1f2937" />
          <path d="M45-12.600Q52 0 45 12.600L48.500 11.400Q54 0 48.500-11.400z" fill="#f5c242" />
          <circle cx="4" cy="-15" r="4.200" fill="#3f2a1d" />
          <path d="M-8-10.500Q-4-24 8-23.500 18-22 22-11.500z" fill="#7dd3fc" fillOpacity=".85" stroke="#2b1810" strokeOpacity=".7" />
          <path d="M24 4H-10Q-20 8-12 12.500L16 12Q30 9 24 4z" fill="#c62828" stroke="#2b1810" strokeOpacity=".55" />
          <path d="M-9 9.200h22v1.800H-9z" fill="#fff1d0" />
          <ellipse cx="-45" cy="2.500" rx="11" ry="2.600" fill="#b91c1c" />
          <ellipse cx="53" cy="0" rx="3.200" ry="25" fill="#e2e8f0" opacity=".35" />
          <path d="M50-5Q60-2 61 0 60 2 50 5z" fill="#e5e7eb" />
          <path d="M49.400-5h2v10h-2z" fill="#d62828" />
        </g>
      </svg>
    ),
  },
  straightrummy: {
    bg: "radial-gradient(120% 80% at 50% 15%, #b45309 0%, #78350f 52%, #1c0a02 100%)",
    accent: "#fcd34d",
    tag: "RUMMY GAMES",
    title: ["STRAIGHT", "RUMMY"],
    art: <DealerFan cards={["7H", "8H", "9H", "9S", "9D"]} />,
  },
  ginrummy: {
    bg: "radial-gradient(120% 80% at 50% 15%, #1d4ed8 0%, #1e293b 52%, #020617 100%)",
    accent: "#7dd3fc",
    tag: "RUMMY GAMES",
    title: ["GIN", "RUMMY"],
    art: (
      <>
        <DealerFan cards={["KS", "KH", "KD", "AC", "2C", "3C"]} />
        <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
          <g transform="translate(540 470) rotate(-10)">
            <rect x="-96" y="-56" width="192" height="112" rx="26" fill="#7dd3fc" stroke="#fff" strokeWidth="10" />
            <text y="30" textAnchor="middle" fill="#0c4a6e" style={{ font: "900 82px 'Lilita One', Arial, sans-serif" }}>
              GIN!
            </text>
          </g>
        </svg>
      </>
    ),
  },
  canasta: {
    bg: "radial-gradient(120% 80% at 50% 15%, #ea580c 0%, #9a3412 52%, #2a0d03 100%)",
    accent: "#fde047",
    tag: "RUMMY GAMES",
    title: ["CANASTA"],
    art: (
      <>
        <DealerFan cards={["QH", "QD", "QS", "JK", "QC", "QH", "QD"]} />
        <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
          <g transform="translate(540 480)">
            <circle r="70" fill="#fde047" stroke="#fff" strokeWidth="10" />
            <text y="26" textAnchor="middle" fill="#7c2d12" style={{ font: "900 70px 'Lilita One', Arial, sans-serif" }}>
              500
            </text>
          </g>
        </svg>
      </>
    ),
  },
  handfoot: {
    bg: "radial-gradient(120% 80% at 50% 15%, #9333ea 0%, #4c1d95 52%, #0f0a24 100%)",
    accent: "#f9a8d4",
    tag: "RUMMY GAMES",
    title: ["HAND", "& FOOT"],
    art: (
      <>
        <DealerFan cards={["JK", "2S", "2H", "JK", "2D"]} />
        <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
          <g transform="translate(120 470) rotate(-8)">
            <rect x="-70" y="-90" width="140" height="190" rx="18" fill="#312e81" stroke="#f9a8d4" strokeWidth="8" />
            <rect x="-56" y="-76" width="112" height="162" rx="12" fill="none" stroke="#f9a8d4" strokeOpacity=".6" strokeWidth="4" />
            <text y="18" textAnchor="middle" fill="#fce7f3" style={{ font: "900 44px 'Lilita One', Arial, sans-serif" }}>
              FOOT
            </text>
          </g>
          <g transform="translate(560 480)">
            <circle r="72" fill="#f9a8d4" stroke="#fff" strokeWidth="10" />
            <text y="24" textAnchor="middle" fill="#500724" style={{ font: "900 60px 'Lilita One', Arial, sans-serif" }}>
              1500
            </text>
          </g>
        </svg>
      </>
    ),
  },
  klondike: {
    bg: "radial-gradient(120% 80% at 50% 15%, #15803d 0%, #14532d 52%, #03140a 100%)",
    accent: "#fde047",
    tag: "SOLO CONTEST",
    title: ["KLONDIKE", "SOLITAIRE"],
    art: <DealerFan cards={["KS", "QH", "JC", "TD", "9S"]} />,
  },
  freecell: {
    bg: "radial-gradient(120% 80% at 50% 15%, #0e7490 0%, #164e63 52%, #031318 100%)",
    accent: "#67e8f9",
    tag: "SOLO CONTEST",
    title: ["FREECELL"],
    art: (
      <>
        <DealerFan cards={["AS", "AH", "AD", "AC"]} />
        <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={113 + i * 115} y="500" width="96" height="70" rx="12" fill="none" stroke="#67e8f9" strokeWidth="6" strokeDasharray="14 10" />
          ))}
        </svg>
      </>
    ),
  },
  spider: {
    bg: "radial-gradient(120% 80% at 50% 15%, #7e22ce 0%, #3b0764 52%, #0d0218 100%)",
    accent: "#e9d5ff",
    tag: "SOLO CONTEST",
    title: ["SPIDER", "SOLITAIRE"],
    art: (
      <>
        <DealerFan cards={["KS", "QS", "JS", "TS", "9S", "8S"]} />
        <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
          <g transform="translate(560 120)" stroke="#e9d5ff" strokeWidth="7" strokeLinecap="round" fill="none">
            <line x1="0" y1="-120" x2="0" y2="-34" strokeWidth="3" />
            {[-1, 1].map((s) => [0, 1, 2, 3].map((k) => <path key={`${s}${k}`} d={`M0 ${-10 + k * 10} Q ${s * 40} ${-40 + k * 18} ${s * 62} ${-6 + k * 26}`} />))}
          </g>
          <ellipse cx="560" cy="96" rx="26" ry="32" fill="#1e0638" stroke="#e9d5ff" strokeWidth="6" />
        </svg>
      </>
    ),
  },
  twintiles: {
    bg: "radial-gradient(120% 80% at 50% 15%, #0369a1 0%, #1e1b4b 52%, #05040f 100%)",
    accent: "#fbbf24",
    tag: "SOLO CONTEST",
    title: ["TWIN", "TILES"],
    art: (
      <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
        <rect x="143" y="90" width="380" height="380" rx="34" fill="#0f172a" opacity=".7" />
        {[2, 4, 8, 16, 0, 32, 64, 4, 128, 2, 256, 0, 8, 512, 2, 4].map((v, i) => {
          const fill = { 0: "#1e293b", 2: "#bae6fd", 4: "#5eead4", 8: "#4ade80", 16: "#a3e635", 32: "#fbbf24", 64: "#fb923c", 128: "#f43f5e", 256: "#d946ef", 512: "#8b5cf6" }[v];
          const x = 160 + (i % 4) * 89;
          const y = 107 + Math.floor(i / 4) * 89;
          return (
            <g key={i}>
              <rect x={x} y={y} width="78" height="78" rx="14" fill={fill} />
              {v > 0 && (
                <text x={x + 39} y={y + 52} textAnchor="middle" fill={v <= 16 ? "#0f172a" : "#fff"} style={{ font: `900 ${v >= 100 ? 28 : 36}px 'Lilita One', Arial, sans-serif` }}>
                  {v}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    ),
  },
  cribbage: {
    bg: "radial-gradient(120% 80% at 50% 15%, #a16207 0%, #713f12 52%, #1c0f03 100%)",
    accent: "#fde68a",
    tag: "CLASSICS",
    title: ["CRIBBAGE"],
    art: (
      <>
        <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
          <rect x="70" y="420" width="526" height="110" rx="40" fill="#92400e" stroke="#fde68a" strokeWidth="6" />
          {Array.from({ length: 30 }, (_, i) => (
            <circle key={i} cx={100 + i * 16.5} cy={i % 5 === 4 ? 462 : 452} r="5" fill="#451a03" />
          ))}
          {Array.from({ length: 30 }, (_, i) => (
            <circle key={`b${i}`} cx={100 + i * 16.5} cy="496" r="5" fill="#451a03" />
          ))}
          <rect x="240" y="436" width="12" height="34" rx="5" fill="#ef4444" />
          <rect x="380" y="480" width="12" height="34" rx="5" fill="#38bdf8" />
        </svg>
        <DealerFan cards={["5H", "5D", "5C", "JS"]} />
      </>
    ),
  },
  crazyeights: {
    bg: "radial-gradient(120% 80% at 50% 15%, #dc2626 0%, #7f1d1d 52%, #1a0505 100%)",
    accent: "#fde047",
    tag: "CLASSICS",
    title: ["CRAZY", "EIGHTS"],
    art: <DealerFan cards={["8S", "8H", "8D", "8C"]} />,
  },
  gofish: {
    bg: "radial-gradient(120% 80% at 50% 15%, #0284c7 0%, #0c4a6e 52%, #020b14 100%)",
    accent: "#7dd3fc",
    tag: "CLASSICS",
    title: ["GO", "FISH"],
    art: (
      <>
        <DealerFan cards={["7H", "7S", "7D"]} />
        <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
          <g transform="translate(520 470) rotate(-12)">
            <path d="M-80 0 Q-20 -60 50 0 Q-20 60 -80 0 Z" fill="#fb923c" stroke="#fff" strokeWidth="8" />
            <path d="M50 0 L95 -38 L95 38 Z" fill="#fb923c" stroke="#fff" strokeWidth="8" strokeLinejoin="round" />
            <circle cx="-48" cy="-10" r="8" fill="#0c4a6e" />
          </g>
          {[[150, 140, 14], [190, 90, 9], [120, 70, 6]].map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="none" stroke="#7dd3fc" strokeWidth="5" />
          ))}
        </svg>
      </>
    ),
  },
  oldmaid: {
    bg: "radial-gradient(120% 80% at 50% 15%, #db2777 0%, #831843 52%, #1a0410 100%)",
    accent: "#fbcfe8",
    tag: "CLASSICS",
    title: ["OLD", "MAID"],
    art: (
      <>
        <DealerFan cards={["4S", "QH", "4D"]} />
        <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
          <g transform="translate(540 470)">
            <circle r="66" fill="#fbcfe8" stroke="#fff" strokeWidth="10" />
            <text y="26" textAnchor="middle" fill="#831843" style={{ font: "900 76px 'Lilita One', Arial, sans-serif" }}>
              ?
            </text>
          </g>
        </svg>
      </>
    ),
  },
  hearts: {
    bg: "radial-gradient(120% 80% at 50% 15%, #e11d48 0%, #4c0519 70%)",
    accent: "#fecdd3",
    tag: "TRICK-TAKING",
    title: ["HEARTS"],
    art: <DealerFan cards={["QS", "AH", "KH", "2C"]} />,
  },
  spades: {
    bg: "radial-gradient(120% 80% at 50% 15%, #1e293b 0%, #020617 70%)",
    accent: "#e2e8f0",
    tag: "TRICK-TAKING",
    title: ["SPADES"],
    art: <DealerFan cards={["AS", "KS", "QS", "JS"]} />,
  },
  euchre: {
    bg: "radial-gradient(120% 80% at 50% 15%, #15803d 0%, #052e16 70%)",
    accent: "#bbf7d0",
    tag: "TRICK-TAKING",
    title: ["EUCHRE"],
    art: <DealerFan cards={["JH", "JD", "AH", "KH", "QH"]} />,
  },
  whist: {
    bg: "radial-gradient(120% 80% at 50% 15%, #0f766e 0%, #022c22 70%)",
    accent: "#99f6e4",
    tag: "TRICK-TAKING",
    title: ["WHIST"],
    art: <DealerFan cards={["AC", "KC", "QC"]} />,
  },
  sergeantmajor: {
    bg: "radial-gradient(120% 80% at 50% 15%, #9a3412 0%, #1c0a03 70%)",
    accent: "#fed7aa",
    tag: "TRICK-TAKING",
    title: ["SERGEANT", "MAJOR"],
    art: <DealerFan cards={["8S", "5H", "3D"]} />,
  },
  pinochle: {
    bg: "radial-gradient(120% 80% at 50% 15%, #a16207 0%, #1c1203 70%)",
    accent: "#fde68a",
    tag: "TRICK-TAKING",
    title: ["PINOCHLE"],
    art: <DealerFan cards={["JD", "QS", "KH", "QH"]} />,
  },
  ddpinochle: {
    bg: "radial-gradient(120% 80% at 50% 15%, #b45309 0%, #1f0d02 70%)",
    accent: "#fcd34d",
    tag: "TRICK-TAKING",
    title: ["DOUBLE DECK", "PINOCHLE"],
    art: <DealerFan cards={["AS", "AS", "AH", "AH", "AD", "AC"]} />,
  },
  bridge: {
    bg: "radial-gradient(120% 80% at 50% 15%, #1d4ed8 0%, #0a1433 70%)",
    accent: "#bfdbfe",
    tag: "TRICK-TAKING",
    title: ["BRIDGE"],
    art: <DealerFan cards={["AS", "KH", "QD", "JC"]} />,
  },
  sheepshead: {
    bg: "radial-gradient(120% 80% at 50% 15%, #4d7c0f 0%, #0f1a03 70%)",
    accent: "#d9f99d",
    tag: "TRICK-TAKING",
    title: ["SHEEPSHEAD"],
    art: <DealerFan cards={["QC", "QS", "JC", "AD"]} />,
  },
  twentynine: {
    bg: "radial-gradient(120% 80% at 50% 15%, #be123c 0%, #1f0309 70%)",
    accent: "#fecdd3",
    tag: "TRICK-TAKING",
    title: ["TWENTY", "NINE"],
    art: <DealerFan cards={["JH", "9H", "AH", "TH"]} />,
  },
  marketrush: {
    bg: "radial-gradient(120% 80% at 50% 10%, #065f46 0%, #062a26 50%, #02100f 100%)",
    accent: "#34d399",
    tag: "CRASH",
    title: ["MARKET", "RUSH"],
    art: (
      <svg viewBox="0 0 666 600" style={{ position: "absolute", inset: 0 }}>
        <defs>
          <linearGradient id="t-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#34d399" stopOpacity=".55" />
            <stop offset="1" stopColor="#34d399" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[120, 220, 320, 420, 520].map((y) => (
          <line key={y} x1="40" x2="626" y1={y} y2={y} stroke="#34d399" strokeOpacity=".15" strokeWidth="2" />
        ))}
        {[
          [80, 470, 60, 1],
          [140, 440, 70, 1],
          [200, 460, 50, 0],
          [260, 400, 80, 1],
          [320, 420, 60, 0],
          [380, 330, 100, 1],
          [440, 300, 70, 1],
          [500, 220, 110, 1],
        ].map(([x, y, h, up]) => (
          <g key={x}>
            <line x1={x} x2={x} y1={y - 22} y2={y + h + 22} stroke={up ? "#34d399" : "#f43f5e"} strokeWidth="4" />
            <rect x={x - 16} y={y} width="32" height={h} rx="4" fill={up ? "#34d399" : "#f43f5e"} opacity=".85" />
          </g>
        ))}
        <path d="M40 520C160 510 240 470 330 400S480 250 590 90V560H40z" fill="url(#t-area)" />
        <path d="M40 520C160 510 240 470 330 400S480 250 590 90" fill="none" stroke="#a7f3d0" strokeWidth="12" strokeLinecap="round" style={{ filter: "drop-shadow(0 0 16px #34d399)" }} />
        <path d="M590 60l44 62-44-14-44 14z" fill="#fde047" transform="rotate(24 590 90)" />
        <circle cx="590" cy="90" r="18" fill="#fff" />
      </svg>
    ),
  },
  hollowmanor: {
    bg: "radial-gradient(120% 90% at 50% 0%, #3b2a5e 0%, #1a1230 50%, #07040f 100%)",
    accent: "#c4b5fd",
    tag: "SLOT",
    title: ["HOLLOW", "MANOR"],
    scene: <NoirScene kind="manor" sky={["#1a1230", "#2a1d4a", "#07040f"]} light="#c4b5fd" />,
    art: (
      <>
        <Art game="hollowmanor" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="hollowmanor" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="hollowmanor" id="S" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} />
        <Art game="hollowmanor" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="hollowmanor" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  blastshaft: {
    bg: "radial-gradient(120% 90% at 50% 0%, #5c3a17 0%, #2a1a0b 50%, #0b0603 100%)",
    accent: "#fbbf24",
    tag: "SLOT",
    title: ["BLAST", "SHAFT"],
    scene: <NoirScene kind="mine" sky={["#2a1a0b", "#3d2810", "#0b0603"]} light="#fbbf24" />,
    art: (
      <>
        <Art game="blastshaft" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="blastshaft" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="blastshaft" id="S" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} />
        <Art game="blastshaft" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="blastshaft" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  bayoubounty: {
    bg: "radial-gradient(120% 90% at 50% 0%, #24502c 0%, #0f2614 50%, #030a05 100%)",
    accent: "#bef264",
    tag: "SLOT",
    title: ["BAYOU", "BOUNTY"],
    scene: <NoirScene kind="swamp" sky={["#06180c", "#0f2614", "#030a05"]} light="#bef264" />,
    art: (
      <>
        <Art game="bayoubounty" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="bayoubounty" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="bayoubounty" id="C" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} label="x25" tag="major" />
        <Art game="bayoubounty" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="bayoubounty" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  marshdecoy: {
    bg: "radial-gradient(120% 90% at 50% 0%, #5a4320 0%, #2a2010 50%, #0b0904 100%)",
    accent: "#fdba74",
    tag: "SLOT",
    title: ["MARSH", "DECOY"],
    scene: <NoirScene kind="marsh" sky={["#5a3a1a", "#c2763a", "#1a1006"]} light="#fdba74" />,
    art: (
      <>
        <Art game="marshdecoy" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="marshdecoy" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="marshdecoy" id="S" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} />
        <Art game="marshdecoy" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="marshdecoy" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  graveshift: {
    bg: "radial-gradient(120% 90% at 50% 0%, #2f3a46 0%, #141a21 50%, #050709 100%)",
    accent: "#cbd5e1",
    tag: "SLOT",
    title: ["GRAVE", "SHIFT"],
    scene: <NoirScene kind="graveyard" sky={["#0f141c", "#1f2a36", "#050709"]} light="#cbd5e1" />,
    art: (
      <>
        <Art game="graveshift" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="graveshift" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="graveshift" id="S" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} />
        <Art game="graveshift" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="graveshift" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  coldcontract: {
    bg: "radial-gradient(120% 90% at 50% 0%, #163a52 0%, #0a1a26 50%, #02070b 100%)",
    accent: "#7dd3fc",
    tag: "SLOT",
    title: ["COLD", "CONTRACT"],
    scene: <NoirScene kind="city" sky={["#04101a", "#0a2233", "#02070b"]} light="#7dd3fc" />,
    art: (
      <>
        <Art game="coldcontract" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="coldcontract" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="coldcontract" id="C" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} label="x25" tag="major" />
        <Art game="coldcontract" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="coldcontract" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  contrabandcheck: {
    bg: "radial-gradient(120% 90% at 50% 0%, #1d3b4a 0%, #0c1b23 50%, #03080b 100%)",
    accent: "#67e8f9",
    tag: "SLOT",
    title: ["CONTRABAND", "CHECK"],
    scene: <NoirScene kind="airport" sky={["#06141a", "#0c2630", "#03080b"]} light="#67e8f9" />,
    art: (
      <>
        <Art game="contrabandcheck" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="contrabandcheck" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="contrabandcheck" id="S" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} />
        <Art game="contrabandcheck" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="contrabandcheck" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  rumrunners: {
    bg: "radial-gradient(120% 90% at 50% 0%, #5a1f2b 0%, #2a0e14 50%, #0b0305 100%)",
    accent: "#fda4af",
    tag: "SLOT",
    title: ["RUM", "RUNNERS"],
    scene: <NoirScene kind="sea" sky={["#1a0610", "#2a0e18", "#0b0305"]} light="#fda4af" />,
    art: (
      <>
        <Art game="rumrunners" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="rumrunners" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="rumrunners" id="S" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} />
        <Art game="rumrunners" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="rumrunners" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  ironcrawler: {
    bg: "radial-gradient(120% 90% at 50% 0%, #2b2f12 0%, #1a1f0a 50%, #0a0c02 100%)",
    accent: "#d9f99d",
    tag: "SLOT",
    title: ["IRON", "CRAWLER"],
    scene: <NoirScene kind="war" sky={["#1a1f0a", "#2b2f12", "#0a0c02"]} light="#fb923c" />,
    art: (
      <>
        <Art game="ironcrawler" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="ironcrawler" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="ironcrawler" id="S" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} />
        <Art game="ironcrawler" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="ironcrawler" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  outlawridge: {
    bg: "radial-gradient(120% 90% at 50% 0%, #7a2e0c 0%, #3b1206 50%, #1a0702 100%)",
    accent: "#fbbf24",
    tag: "SLOT",
    title: ["OUTLAW", "RIDGE"],
    scene: <NoirScene kind="western" sky={["#3b1206", "#7a2e0c", "#1a0702"]} light="#fbbf24" />,
    art: (
      <>
        <Art game="outlawridge" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="outlawridge" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="outlawridge" id="S" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} />
        <Art game="outlawridge" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="outlawridge" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  boomtownmarshal: {
    bg: "radial-gradient(120% 90% at 50% 0%, #5a2e1a 0%, #1e1b3a 50%, #140804 100%)",
    accent: "#f8fafc",
    tag: "SLOT",
    title: ["BOOMTOWN", "MARSHAL"],
    scene: <NoirScene kind="western" sky={["#1e1b3a", "#5a2e1a", "#140804"]} light="#fde68a" />,
    art: (
      <>
        <Art game="boomtownmarshal" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="boomtownmarshal" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="boomtownmarshal" id="C" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} label="x25" tag="major" />
        <Art game="boomtownmarshal" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="boomtownmarshal" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  lockdownyard: {
    bg: "radial-gradient(120% 90% at 50% 0%, #111a2e 0%, #0b1220 50%, #05070c 100%)",
    accent: "#e2e8f0",
    tag: "SLOT",
    title: ["LOCKDOWN", "YARD"],
    scene: <NoirScene kind="prison" sky={["#0b1220", "#111a2e", "#05070c"]} light="#fde047" />,
    art: (
      <>
        <Art game="lockdownyard" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="lockdownyard" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="lockdownyard" id="S" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} />
        <Art game="lockdownyard" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="lockdownyard" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  riotamp: {
    bg: "radial-gradient(120% 90% at 50% 0%, #3b0a36 0%, #1a0418 50%, #09020a 100%)",
    accent: "#f9a8d4",
    tag: "SLOT",
    title: ["RIOT", "AMP"],
    scene: <NoirScene kind="stage" sky={["#1a0418", "#3b0a36", "#09020a"]} light="#f472b6" />,
    art: (
      <>
        <Art game="riotamp" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="riotamp" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="riotamp" id="S" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} />
        <Art game="riotamp" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="riotamp" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  mudcatrun: {
    bg: "radial-gradient(120% 90% at 50% 0%, #123b33 0%, #0b2a2a 50%, #03100e 100%)",
    accent: "#99f6e4",
    tag: "SLOT",
    title: ["MUDCAT", "RUN"],
    scene: <NoirScene kind="river" sky={["#0b2a2a", "#123b33", "#03100e"]} light="#fef9c3" />,
    art: (
      <>
        <Art game="mudcatrun" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="mudcatrun" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="mudcatrun" id="C" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} label="x25" tag="major" />
        <Art game="mudcatrun" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="mudcatrun" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  catacombkeys: {
    bg: "radial-gradient(120% 90% at 50% 0%, #1c1433 0%, #120a24 50%, #07040f 100%)",
    accent: "#c4b5fd",
    tag: "SLOT",
    title: ["CATACOMB", "KEYS"],
    scene: <NoirScene kind="crypt" sky={["#120a24", "#1c1433", "#07040f"]} light="#fbbf24" />,
    art: (
      <>
        <Art game="catacombkeys" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="catacombkeys" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="catacombkeys" id="S" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} />
        <Art game="catacombkeys" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="catacombkeys" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  megamunch: {
    bg: "radial-gradient(120% 90% at 50% 0%, #4a0b0b 0%, #2a0606 50%, #0b0202 100%)",
    accent: "#fca5a5",
    tag: "SLOT",
    title: ["MEGA", "MUNCH"],
    scene: <NoirScene kind="diner" sky={["#2a0606", "#4a0b0b", "#0b0202"]} light="#f43f5e" />,
    art: (
      <>
        <Art game="megamunch" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="megamunch" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="megamunch" id="S" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} />
        <Art game="megamunch" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="megamunch" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  coincloudburst: {
    bg: "radial-gradient(120% 90% at 50% 0%, #16244a 0%, #0b1430 50%, #04070f 100%)",
    accent: "#fde68a",
    tag: "SLOT",
    title: ["COIN", "CLOUDBURST"],
    scene: <NoirScene kind="storm" sky={["#0b1430", "#16244a", "#04070f"]} light="#fde047" />,
    art: (
      <>
        <Art game="coincloudburst" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="coincloudburst" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="coincloudburst" id="C" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} label="x25" tag="major" />
        <Art game="coincloudburst" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="coincloudburst" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  lodgehappyhour: {
    bg: "radial-gradient(120% 90% at 50% 0%, #1a3a28 0%, #0f2318 50%, #06110b 100%)",
    accent: "#fcd34d",
    tag: "SLOT",
    title: ["LODGE", "HAPPY", "HOUR"],
    scene: <NoirScene kind="lodge" sky={["#0f2318", "#1a3a28", "#06110b"]} light="#fbbf24" />,
    art: (
      <>
        <Art game="lodgehappyhour" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="lodgehappyhour" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="lodgehappyhour" id="S" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} />
        <Art game="lodgehappyhour" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="lodgehappyhour" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  deeptorpedo: {
    bg: "radial-gradient(120% 90% at 50% 0%, #063a52 0%, #03263a 50%, #011018 100%)",
    accent: "#7dd3fc",
    tag: "SLOT",
    title: ["DEEP", "TORPEDO"],
    scene: <NoirScene kind="underwater" sky={["#03263a", "#063a52", "#011018"]} light="#bae6fd" />,
    art: (
      <>
        <Art game="deeptorpedo" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="deeptorpedo" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="deeptorpedo" id="S" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} />
        <Art game="deeptorpedo" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="deeptorpedo" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  heartbreakhavoc: {
    bg: "radial-gradient(120% 90% at 50% 0%, #4a0b26 0%, #2a0414 50%, #0b0207 100%)",
    accent: "#fda4af",
    tag: "SLOT",
    title: ["HEARTBREAK", "HAVOC"],
    scene: <NoirScene kind="city" sky={["#2a0414", "#4a0b26", "#0b0207"]} light="#fb7185" />,
    art: (
      <>
        <Art game="heartbreakhavoc" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="heartbreakhavoc" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="heartbreakhavoc" id="S" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} />
        <Art game="heartbreakhavoc" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="heartbreakhavoc" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  oddityshow: {
    bg: "radial-gradient(120% 90% at 50% 0%, #2e0a2a 0%, #1a0418 50%, #08020a 100%)",
    accent: "#f0abfc",
    tag: "SLOT",
    title: ["ODDITY", "SHOW"],
    scene: <NoirScene kind="carnival" sky={["#1a0418", "#2e0a2a", "#08020a"]} light="#f472b6" />,
    art: (
      <>
        <Art game="oddityshow" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="oddityshow" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="oddityshow" id="S" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} />
        <Art game="oddityshow" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="oddityshow" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  staticward: {
    bg: "radial-gradient(120% 90% at 50% 0%, #073a33 0%, #03201c 50%, #010a08 100%)",
    accent: "#99f6e4",
    tag: "SLOT",
    title: ["STATIC", "WARD"],
    scene: <NoirScene kind="lab" sky={["#03201c", "#073a33", "#010a08"]} light="#5eead4" />,
    art: (
      <>
        <Art game="staticward" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="staticward" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="staticward" id="C" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} label="x25" tag="major" />
        <Art game="staticward" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="staticward" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  monsooncellblock: {
    bg: "radial-gradient(120% 90% at 50% 0%, #0a3a2a 0%, #052018 50%, #020c08 100%)",
    accent: "#6ee7b7",
    tag: "SLOT",
    title: ["MONSOON", "CELLBLOCK"],
    scene: <NoirScene kind="jungle" sky={["#052018", "#0a3a2a", "#020c08"]} light="#6ee7b7" />,
    art: (
      <>
        <Art game="monsooncellblock" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="monsooncellblock" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="monsooncellblock" id="S" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} />
        <Art game="monsooncellblock" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="monsooncellblock" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  tunnelbreakout: {
    bg: "radial-gradient(120% 90% at 50% 0%, #172033 0%, #0b1220 50%, #05070c 100%)",
    accent: "#cbd5e1",
    tag: "SLOT",
    title: ["TUNNEL", "BREAKOUT"],
    scene: <NoirScene kind="prison" sky={["#0b1220", "#172033", "#05070c"]} light="#fde68a" />,
    art: (
      <>
        <Art game="tunnelbreakout" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="tunnelbreakout" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="tunnelbreakout" id="S" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} />
        <Art game="tunnelbreakout" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="tunnelbreakout" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
  lastmilerow: {
    bg: "radial-gradient(120% 90% at 50% 0%, #0a2418 0%, #04140c 50%, #010604 100%)",
    accent: "#86efac",
    tag: "SLOT",
    title: ["LAST", "MILE", "ROW"],
    scene: <NoirScene kind="deathrow" sky={["#04140c", "#0a2418", "#010604"]} light="#86efac" />,
    art: (
      <>
        <Art game="lastmilerow" id="H1" size={180} style={{ left: 22, top: 70, transform: "rotate(-8deg)" }} />
        <Art game="lastmilerow" id="H2" size={180} style={{ right: 22, top: 70, transform: "rotate(8deg)" }} />
        <Art game="lastmilerow" id="C" size={165} style={{ left: 48, top: 395, transform: "rotate(-8deg)" }} label="x25" tag="major" />
        <Art game="lastmilerow" id="H3" size={165} style={{ right: 48, top: 395, transform: "rotate(8deg)" }} />
        <Art game="lastmilerow" id="W" size={340} style={{ left: 163, top: 130 }} />
      </>
    ),
  },
};

function Tile({ tile }) {
  return (
    <div style={{ position: "relative", width: 666, height: 900, overflow: "hidden", background: tile.bg }}>
      <SlotDefs />
      {tile.scene && <div style={{ position: "absolute", inset: 0, opacity: 0.85 }}>{tile.scene}</div>}
      <div style={{ position: "absolute", left: "50%", top: "32%", width: 600, height: 600, transform: "translate(-50%,-50%)", borderRadius: "50%", background: `radial-gradient(circle, ${tile.accent}88, transparent 65%)`, opacity: 0.6 }} />
      <div style={{ position: "absolute", inset: "0 0 300px 0" }}>{tile.art}</div>
      <div style={{ position: "absolute", inset: "auto 0 0 0", height: 400, background: "linear-gradient(180deg, rgba(5,6,12,0) 0%, rgba(5,6,12,.7) 50%, rgba(5,6,12,.92) 100%)" }} />
      <div style={{ position: "absolute", inset: "auto 0 60px 0", textAlign: "center" }}>
        <span style={{ display: "inline-block", padding: "8px 22px", borderRadius: 999, font: "800 22px/1 Inter, Arial, sans-serif", letterSpacing: ".22em", color: "#0b0d14", background: tile.accent, boxShadow: `0 0 26px ${tile.accent}` }}>{tile.tag}</span>
        <div style={{ marginTop: 16, fontFamily: "'Lilita One', 'Arial Black', sans-serif", fontSize: 104, lineHeight: 0.95, color: "#fff", textShadow: `0 0 30px ${tile.accent}, 0 6px 0 rgba(0,0,0,.55), 0 10px 30px rgba(0,0,0,.8)` }}>
          {tile.title.map((line) => (
            <div key={line}>{line}</div>
          ))}
        </div>
      </div>
      <div style={{ position: "absolute", inset: 16, borderRadius: 34, border: `2px solid ${tile.accent}`, opacity: 0.6, boxShadow: `inset 0 0 50px ${tile.accent}44` }} />
    </div>
  );
}

// The Slots category icon: three reels in an orb, like the other categories' icons.
function Icon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
      <defs>
        <radialGradient id="orb" cx="45%" cy="38%" r="70%">
          <stop offset="0" stopColor="#e11d48" />
          <stop offset="1" stopColor="#4c0519" />
        </radialGradient>
        <radialGradient id="shine" cx="35%" cy="25%" r="40%">
          <stop offset="0" stopColor="#fff" stopOpacity=".35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff6c2" />
          <stop offset=".5" stopColor="#fbbf24" />
          <stop offset="1" stopColor="#b45309" />
        </linearGradient>
      </defs>
      <circle cx="128" cy="128" r="120" fill="url(#orb)" />
      <circle cx="128" cy="128" r="120" fill="url(#shine)" />
      <rect x="46" y="78" width="164" height="104" rx="18" fill="url(#gold)" stroke="#78350f" strokeWidth="5" />
      {[60, 108, 156].map((x) => (
        <g key={x}>
          <rect x={x} y="92" width="40" height="76" rx="8" fill="#fff" stroke="#78350f" strokeWidth="3" />
          <text x={x + 20} y="150" textAnchor="middle" fontFamily="'Lilita One', 'Arial Black', sans-serif" fontSize="56" fill="#e11d48" stroke="#7f1d1d" strokeWidth="2">
            7
          </text>
        </g>
      ))}
      <rect x="214" y="96" width="10" height="46" rx="5" fill="#cbd5e1" stroke="#475569" strokeWidth="2" />
      <circle cx="219" cy="90" r="13" fill="#f43f5e" stroke="#7f1d1d" strokeWidth="3" />
    </svg>
  );
}


// The card-game category icons: a fan of three cards in an orb (`kind` sets the colour and the cards).
const CARD_ICONS = {
  rummy: { orb: ["#16a34a", "#052e16"], cards: ["7H", "8H", "9H"] },
  solo: { orb: ["#2563eb", "#172554"], cards: ["KS", "QH", "JS"] },
  classics: { orb: ["#d97706", "#451a03"], cards: ["8C", "8D", "8H"] },
  tricks: { orb: ["#9333ea", "#2e1065"], cards: ["AS", "AH", "QS"] },
};
function CardIcon({ kind }) {
  const k = CARD_ICONS[kind] ?? CARD_ICONS.rummy;
  const red = (c) => c[1] === "H" || c[1] === "D";
  const suit = { S: "♠", H: "♥", D: "♦", C: "♣" };
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
      <defs>
        <radialGradient id="corb" cx="45%" cy="38%" r="70%">
          <stop offset="0" stopColor={k.orb[0]} />
          <stop offset="1" stopColor={k.orb[1]} />
        </radialGradient>
        <radialGradient id="cshine" cx="35%" cy="25%" r="40%">
          <stop offset="0" stopColor="#fff" stopOpacity=".35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="128" cy="128" r="120" fill="url(#corb)" />
      <circle cx="128" cy="128" r="120" fill="url(#cshine)" />
      {k.cards.map((c, i) => (
        <g key={i} transform={`translate(128 214) rotate(${(i - 1) * 20}) translate(-42 -150)`}>
          <rect x="3" y="5" width="84" height="118" rx="11" fill="#000" opacity=".3" />
          <rect width="84" height="118" rx="11" fill="#fffdf5" stroke="#cbd5e1" strokeWidth="3" />
          <text x="10" y="32" fill={red(c) ? "#dc2626" : "#0f172a"} style={{ font: "800 28px Georgia, serif" }}>
            {c[0]}
          </text>
          <text x="42" y="92" textAnchor="middle" fill={red(c) ? "#dc2626" : "#0f172a"} style={{ font: "900 50px Georgia, serif" }}>
            {suit[c[1]]}
          </text>
        </g>
      ))}
    </svg>
  );
}

const game = params.get("game");
const iconKind = params.get("icon");
createRoot(document.getElementById("root")).render(iconKind === "slots" ? <Icon /> : iconKind ? <CardIcon kind={iconKind} /> : <Tile tile={TILES[game] ?? TILES.neonsevens} />);
document.fonts.ready.then(() => setTimeout(() => (document.title = "ready"), 300));
