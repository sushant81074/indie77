// The people on the 7 Dec 2026 machines: one cast-metal bust drawn from parts (head, hair,
// beard, hat, collar, extras), in the same 100 x 100 relief style as wild-symbols.jsx.
import { Cast, DARK, Etch, Shine, m, smooth, sym } from "./wild-symbols";

const METAL_NAMES = new Set(["gold", "bronze", "silver", "frost", "ivory", "onyx"]);
/** A metal by name, or an enamel colour (velvet, olive, ...) painted like one. */
export const P = (x) => (METAL_NAMES.has(x) ? x : `e-${x}`);

const SHOULDERS = sym([[50, 74], [38, 75], [25, 79], [15, 86], [11, 97, 1], [50, 97]]);
const HEAD = sym([[50, 23], [40, 24], [33, 31], [31, 43], [33, 55], [38, 63], [44, 68], [50, 69]]);
const LONG_FACE = sym([[50, 23], [41, 24], [34, 31], [32, 43], [34, 56], [39, 66], [45, 72], [50, 73]]);

/** Hats, each drawn over the head. `metal` is the hat's metal. */
const HATS = {
  cowboy: (mt) => (
    <g>
      <Cast d={smooth([[36, 30], [37, 18], [43, 12], [50, 16], [57, 12], [63, 18], [64, 30]])} metal={mt} />
      <Cast d={smooth([[16, 31], [30, 26], [50, 27], [70, 26], [84, 31], [70, 36], [50, 34], [30, 36]])} metal={mt} />
      <path d="M37 27h26" stroke="#000" strokeOpacity=".5" strokeWidth="2.4" />
    </g>
  ),
  flat: (mt) => (
    <g>
      <Cast d="M38 28v-9h24v9z" metal={mt} />
      <Cast d={smooth([[14, 30], [30, 27], [50, 27], [70, 27], [86, 30], [70, 34], [50, 33], [30, 34]])} metal={mt} />
    </g>
  ),
  top: (mt) => (
    <g>
      <Cast d="M37 29l1-23h24l1 23z" metal={mt} />
      <path d="M37.5 24h25" stroke={m("e-crimson")} strokeWidth="3.4" />
      <Cast d={smooth([[24, 30], [36, 27], [50, 27], [64, 27], [76, 30], [64, 33], [50, 33], [36, 33]])} metal={mt} />
    </g>
  ),
  fedora: (mt) => (
    <g>
      <Cast d={smooth([[37, 30], [38, 19], [44, 13], [50, 17, 1], [56, 13], [62, 19], [63, 30]])} metal={mt} />
      <path d="M37.5 26h25" stroke="#000" strokeOpacity=".6" strokeWidth="3" />
      <Cast d={smooth([[20, 32], [34, 28], [50, 28], [66, 28], [80, 32], [66, 35], [50, 34], [34, 35]])} metal={mt} />
    </g>
  ),
  bowler: (mt) => (
    <g>
      <Cast d={smooth([[36, 29], [38, 18], [50, 12], [62, 18], [64, 29]])} metal={mt} />
      <Cast d={smooth([[27, 30], [38, 27], [50, 28], [62, 27], [73, 30], [62, 33], [50, 32], [38, 33]])} metal={mt} />
    </g>
  ),
  peaked: (mt, badge = "gold") => (
    <g>
      <Cast d={smooth([[30, 22], [38, 14], [50, 12], [62, 14], [70, 22], [64, 27], [36, 27]])} metal={mt} />
      <Cast d="M35 25h30v6H35z" metal="onyx" />
      <Cast d={smooth([[35, 31, 1], [65, 31, 1], [61, 37], [50, 38], [39, 37]])} metal="onyx" />
      <Cast d="M50 15l3 4-3 4-3-4z" metal={badge} />
    </g>
  ),
  captain: (mt) => (
    <g>
      <Cast d={smooth([[29, 22], [38, 13], [50, 11], [62, 13], [71, 22], [64, 27], [36, 27]])} metal="ivory" />
      <Cast d="M35 25h30v6H35z" metal="onyx" />
      <path d="M36 28h28" stroke={m("gold")} strokeWidth="1.6" />
      <Cast d={smooth([[35, 31, 1], [65, 31, 1], [61, 37], [50, 38], [39, 37]])} metal="onyx" />
      <Cast d="M44 19c2-3 10-3 12 0l-6 4z" metal={mt} />
    </g>
  ),
  tricorn: (mt) => (
    <g>
      <Cast d={smooth([[14, 28, 1], [30, 14], [50, 10], [70, 14], [86, 28, 1], [66, 30], [50, 34, 1], [34, 30]])} metal={mt} />
      <path d="M22 26c10-6 20-8 28-8s18 2 28 8" fill="none" stroke={m("gold")} strokeWidth="1.8" />
      <Cast d="M46 18l4-5 4 5-4 4z" metal="ivory" width={1} />
    </g>
  ),
  bandana: () => (
    <g>
      <Cast d={smooth([[31, 33], [34, 20], [50, 14], [66, 20], [69, 33], [60, 28], [50, 27], [40, 28]])} metal="gold" edge="#5c0a0a" />
      <path d={smooth([[31, 33], [34, 20], [50, 14], [66, 20], [69, 33], [60, 28], [50, 27], [40, 28]])} fill={m("e-crimson")} opacity=".75" />
      <path d="M69 30l10 6-6 2 8 6-12-4z" fill={m("e-crimson")} stroke="#3b0606" strokeWidth="1" />
      <circle cx="44" cy="21" r="1.4" fill="#fff" opacity=".7" />
      <circle cx="56" cy="22" r="1.4" fill="#fff" opacity=".7" />
    </g>
  ),
  chef: () => (
    <g>
      <Cast d={smooth([[36, 28], [30, 18], [34, 8], [44, 6], [50, 2], [57, 6], [66, 8], [70, 18], [64, 28]])} metal="ivory" />
      <Etch d="M42 12c0 6 1 11 2 16M50 8v20M58 12c0 6-1 11-2 16" metal="ivory" opacity=".5" />
      <Cast d="M35 25h30v7H35z" metal="ivory" />
    </g>
  ),
  hood: (mt) => (
    <g>
      <Cast d={smooth([[50, 8], [34, 12], [22, 26], [18, 46], [20, 66], [18, 84], [30, 74], [34, 56], [36, 38], [44, 28], [50, 27], [56, 28], [64, 38], [66, 56], [70, 74], [82, 84], [80, 66], [82, 46], [78, 26], [66, 12]])} metal={mt} />
      <Etch d="M30 30c-4 14-4 30 0 44M70 30c4 14 4 30 0 44" metal={mt} opacity=".5" />
    </g>
  ),
  crown: () => (
    <g>
      <Cast d="M33 28l-2-16 8 8 5-12 6 11 6-11 5 12 8-8-2 16z" metal="gold" />
      <circle cx="50" cy="22" r="2.6" fill={m("e-cyan")} stroke="#3a2306" strokeWidth=".7" />
      <circle cx="40" cy="24" r="1.8" fill={m("e-rose")} />
      <circle cx="60" cy="24" r="1.8" fill={m("e-rose")} />
    </g>
  ),
  veil: () => (
    <g>
      <path d={smooth([[50, 14], [32, 18], [22, 36], [20, 62], [16, 92, 1], [30, 92, 1], [32, 64], [36, 36], [50, 26], [64, 36], [68, 64], [70, 92, 1], [84, 92, 1], [80, 62], [78, 36], [68, 18]])} fill="#fff" opacity=".35" stroke="#fff" strokeOpacity=".6" strokeWidth=".8" />
      <Cast d="M36 22c6-6 22-6 28 0l-3 4c-6-4-16-4-22 0z" metal="silver" />
      {[38, 44, 50, 56, 62].map((x) => (
        <circle key={x} cx={x} cy={x === 50 ? 17 : 19} r="1.8" fill="#fff" stroke="#8fa3ba" strokeWidth=".5" />
      ))}
    </g>
  ),
  scarf: () => (
    <g>
      <Cast d={smooth([[30, 36], [32, 20], [50, 13], [68, 20], [70, 36], [62, 29], [50, 26], [38, 29]])} metal="gold" edge="#3b0a3b" />
      <path d={smooth([[30, 36], [32, 20], [50, 13], [68, 20], [70, 36], [62, 29], [50, 26], [38, 29]])} fill={m("e-plum")} opacity=".7" />
      <path d="M34 26h32" stroke={m("gold")} strokeWidth="1.4" strokeDasharray="2 2" />
      <circle cx="50" cy="24" r="2.4" fill={m("e-cyan")} stroke="#3a2306" strokeWidth=".6" />
      <Cast d="M28 40c-6 6-6 18-2 26l6-2c-2-8-2-16 2-22z" metal="gold" />
      <circle cx="31" cy="55" r="2.4" fill={m("gold")} stroke="#5b3606" strokeWidth=".6" />
    </g>
  ),
  beanie: () => (
    <g>
      <Cast d={smooth([[32, 33], [33, 20], [42, 13], [50, 12], [58, 13], [67, 20], [68, 33]])} metal="silver" />
      {[17, 23, 29].map((y) => (
        <path key={y} d={`M33 ${y}h34`} stroke="#1f2533" strokeWidth="2.6" opacity=".75" />
      ))}
      <circle cx="50" cy="10" r="3" fill={m("silver")} stroke="#273344" strokeWidth=".8" />
    </g>
  ),
  bucket: (mt) => (
    <g>
      <Cast d={smooth([[36, 30], [38, 16], [50, 13], [62, 16], [64, 30]])} metal={mt} />
      <Cast d={smooth([[24, 34], [36, 28], [50, 29], [64, 28], [76, 34], [64, 37], [50, 36], [36, 37]])} metal={mt} />
      <path d="M40 18l1 2M58 18l-1 2M48 15l1 2" stroke="#000" strokeOpacity=".4" strokeWidth="1.4" />
    </g>
  ),
  earflap: (mt) => (
    <g>
      <Cast d={smooth([[31, 40], [31, 22], [40, 14], [50, 12], [60, 14], [69, 22], [69, 40], [64, 44], [64, 30], [36, 30], [36, 44]])} metal={mt} />
      <Cast d={smooth([[35, 30, 1], [65, 30, 1], [61, 35], [50, 36], [39, 35]])} metal={mt} />
      <path d="M36 22h28M40 16h20" stroke="#000" strokeOpacity=".35" strokeWidth="1.2" />
    </g>
  ),
  round: (mt) => (
    <g>
      <Cast d={smooth([[37, 28], [40, 18], [50, 15], [60, 18], [63, 28]])} metal={mt} />
      <Cast d={smooth([[22, 30], [36, 27], [50, 27], [64, 27], [78, 30], [64, 33], [50, 33], [36, 33]])} metal={mt} />
    </g>
  ),
};

/** Hair, drawn behind (back) or over (front) the head. */
const HAIR = {
  bun: { back: <Cast d="M50 6c9 0 13 6 11 12-3 5-19 5-22 0-2-6 2-12 11-12z" metal="bronze" />, front: <Cast d={smooth([[33, 38], [34, 26], [44, 19], [56, 19], [66, 26], [67, 38], [60, 28], [50, 25], [40, 28]])} metal="bronze" /> },
  slick: { front: <Cast d={smooth([[32, 38], [33, 26], [42, 19], [56, 19], [66, 25], [68, 36], [62, 28], [44, 27], [38, 31]])} metal="onyx" /> },
  wild: {
    back: <Cast d="M26 40l-6-10 8-2-4-12 10 4 2-12 8 8 6-10 6 10 8-8 2 12 10-4-4 12 8 2-6 10z" metal="silver" />,
    front: null,
  },
  spiky: { front: <Cast d="M33 34l-2-12 7 4 2-12 6 9 4-12 4 12 6-9 2 12 7-4-2 12-12-6H45z" metal="gold" /> },
  mohawk: { front: <Cast d="M44 30l-2-10 3-1-1-10 4 0 0-9h4l0 9 4 0-1 10 3 1-2 10z" metal="gold" edge="#4c0519" /> },
  long: { back: <Cast d={smooth([[50, 18], [32, 22], [24, 40], [22, 64], [20, 84, 1], [34, 80], [36, 60], [50, 28], [64, 60], [66, 80], [80, 84, 1], [78, 64], [76, 40], [68, 22]])} metal="gold" />, front: <Cast d={smooth([[33, 40], [34, 26], [44, 20], [56, 20], [66, 26], [67, 40], [58, 28], [42, 28]])} metal="gold" /> },
  short: { front: <Cast d={smooth([[32, 36], [33, 26], [42, 20], [58, 20], [67, 26], [68, 36], [62, 29], [38, 29]])} metal="bronze" /> },
};

const BEARDS = {
  full: (mt) => <Cast d={smooth([[33, 50], [36, 62], [42, 72], [50, 76], [58, 72], [64, 62], [67, 50], [60, 60], [50, 62], [40, 60]])} metal={mt} />,
  mustache: (mt) => <Cast d="M40 57c4-4 8-4 10-1 2-3 6-3 10 1-4 2-7 2-10 0-3 2-6 2-10 0z" metal={mt} />,
  handlebar: (mt) => <Cast d="M34 52c2 6 6 6 10 3 3-2 5-2 6 0 1-2 3-2 6 0 4 3 8 3 10-3-1 7-7 9-11 7-3-1-4-2-5-1-1-1-2 0-5 1-4 2-10 0-11-7z" metal={mt} />,
  goatee: (mt) => <Cast d="M45 63c2 2 8 2 10 0l-2 9h-6z" metal={mt} />,
};

const COLLARS = {
  shirt: <Cast d="M40 74l10 10 10-10 4 6-14 10-14-10z" metal="ivory" width={1} />,
  bowtie: (
    <g>
      <Cast d="M40 74l10 8 10-8 4 6-14 8-14-8z" metal="ivory" width={1} />
      <Cast d="M40 76l10 5-10 5zM60 76l-10 5 10 5z" metal="onyx" width={1} />
    </g>
  ),
  tie: (
    <g>
      <Cast d="M40 74l10 8 10-8 4 6-14 8-14-8z" metal="ivory" width={1} />
      <Cast d="M47 81h6l2 16h-10z" metal="gold" edge="#4c0505" />
      <path d="M47 81h6l2 16h-10z" fill={m("e-crimson")} opacity=".7" />
    </g>
  ),
  clerical: (
    <g>
      <Cast d="M38 74c6 4 18 4 24 0v6c-6 4-18 4-24 0z" metal="onyx" />
      <rect x="47" y="76" width="6" height="4" fill="#fff" />
    </g>
  ),
  stripes: (
    <g>
      <clipPath id="nb-stripe">
        <path d={SHOULDERS} />
      </clipPath>
      <g clipPath="url(#nb-stripe)">
        {[78, 84, 90, 96].map((y) => (
          <rect key={y} x="0" y={y} width="100" height="3" fill="#0b0f15" opacity=".7" />
        ))}
      </g>
    </g>
  ),
  apron: <Cast d="M36 80h28l-2 18H38z" metal="ivory" width={1} />,
  lapels: (
    <g>
      <Cast d="M38 74l12 12-6 12-14-18z" metal="onyx" width={1} />
      <Cast d="M62 74l-12 12 6 12 14-18z" metal="onyx" width={1} />
    </g>
  ),
  ruff: <Cast d="M30 76c4-4 8 2 12-2s8 2 8-2 4 2 8 2 8-2 12 2c0 5-6 6-10 6s-6 3-10 3-6-3-10-3-10-1-10-6z" metal="ivory" />,
};

/**
 * One bust. `face`/`body` are metals; `hat`, `hair`, `beard`, `collar` pick parts; `extras`
 * is any SVG drawn on top (badges, goggles, scars).
 */
export function Bust({ face: faceName = "bronze", body: bodyName = "onyx", hat, hatMetal: hatName = "onyx", hair, beard, beardMetal, collar, extras, eyes = "plain", long, mouth = "flat" }) {
  const h = HAIR[hair] ?? {};
  const [face, body, hatMetal] = [P(faceName), P(bodyName), P(hatName)];
  return (
    <g>
      <Cast d={SHOULDERS} metal={body} />
      {COLLARS[collar] ?? null}
      <Cast d="M43 58h14v18H43z" metal={face} width={1} />
      {h.back ?? null}
      {hat === "hood" ? HATS.hood(hatMetal) : null}
      <ellipse cx="31.5" cy="46" rx="3" ry="5" fill={m(face)} stroke={DARK[face] ?? "#0b0603"} strokeWidth="1" />
      <ellipse cx="68.5" cy="46" rx="3" ry="5" fill={m(face)} stroke={DARK[face] ?? "#0b0603"} strokeWidth="1" />
      <Cast d={long ? LONG_FACE : HEAD} metal={face} />
      {eyes === "glow" ? (
        <g>
          <ellipse cx="43" cy="45" rx="3" ry="2.2" fill="url(#ws-glow-eye)" />
          <ellipse cx="57" cy="45" rx="3" ry="2.2" fill="url(#ws-glow-eye)" />
        </g>
      ) : eyes === "hollow" ? (
        <g>
          <ellipse cx="43" cy="45" rx="4" ry="4.4" fill="#05070b" />
          <ellipse cx="57" cy="45" rx="4" ry="4.4" fill="#05070b" />
          <circle cx="43" cy="45" r="1.2" fill="#86efac" />
          <circle cx="57" cy="45" r="1.2" fill="#86efac" />
        </g>
      ) : (
        <g>
          <path d="M39.5 45c2-2 5-2 7 0-2 1.6-5 1.6-7 0zM53.5 45c2-2 5-2 7 0-2 1.6-5 1.6-7 0z" fill="#140802" />
          <circle cx="43.5" cy="44.8" r=".8" fill="#fff" />
          <circle cx="57.5" cy="44.8" r=".8" fill="#fff" />
        </g>
      )}
      <Etch d="M38.5 40.5c2.5-1.6 5.5-1.6 8 0M53.5 40.5c2.5-1.6 5.5-1.6 8 0M50 46l-2.4 7.4h4.8" metal={face} width={1.1} />
      {mouth === "smile" ? <Etch d="M44 60c3 3 9 3 12 0" metal={face} width={1.3} /> : mouth === "grim" ? <Etch d="M44 61.5c4-1.4 8-1.4 12 0" metal={face} width={1.4} /> : <Etch d="M45 60.5h10" metal={face} width={1.2} />}
      {beard ? BEARDS[beard](beardMetal ? P(beardMetal) : hatMetal) : null}
      {h.front ?? null}
      {hat && hat !== "hood" ? HATS[hat](hatMetal) : null}
      {extras}
      <Shine d="M38 28c4-3 10-4 14-3" opacity=".45" />
    </g>
  );
}

/** A five-point star (sheriff's star, badges). */
export const starPath = (cx, cy, R, r = R * 0.45, n = 5) =>
  `${Array.from({ length: n * 2 }, (_, i) => {
    const a = (Math.PI * i) / n - Math.PI / 2;
    const rad = i % 2 ? r : R;
    return `${i ? "L" : "M"}${(cx + Math.cos(a) * rad).toFixed(1)} ${(cy + Math.sin(a) * rad).toFixed(1)}`;
  }).join("")}Z`;

/** The people, by machine and id. */
export const PEOPLE = {
  lady: () => <Bust face="ivory" body="velvet" hair="bun" collar="ruff" mouth="grim" extras={<circle cx="50" cy="88" r="3.4" fill={m("e-violet")} stroke={m("gold")} strokeWidth="1.2" />} />,
  butler: () => <Bust face="ivory" body="onyx" hair="slick" collar="bowtie" mouth="grim" extras={<Etch d="M36 36c2-1 4-1 6 0" metal="ivory" />} />,
  foreman: () => <Bust face="bronze" body="olive" hat="round" hatMetal="silver" beard="mustache" beardMetal="onyx" collar="shirt" />,
  swampguide: () => <Bust face="bronze" body="olive" hat="cowboy" hatMetal="bronze" beard="full" beardMetal="silver" collar="shirt" />,
  hunter: () => <Bust face="bronze" body="ember" hat="earflap" hatMetal="gold" beard="goatee" beardMetal="bronze" collar="shirt" />,
  undertaker: () => <Bust face="silver" body="onyx" hat="top" hatMetal="onyx" collar="tie" long mouth="grim" />,
  fixer: () => <Bust face="bronze" body="onyx" hat="fedora" hatMetal="onyx" collar="tie" mouth="grim" extras={<path d="M60 40l-4 14" stroke="#3a1606" strokeWidth="1.2" />} />,
  inspector: () => <Bust face="bronze" body="lapis" hat="peaked" hatMetal="lapis" collar="tie" beard="mustache" beardMetal="onyx" />,
  captain: () => <Bust face="bronze" body="velvet" hat="tricorn" hatMetal="onyx" beard="full" beardMetal="onyx" collar="ruff" extras={<path d="M38 41h10l-1 6h-8z" fill="#05070b" />} />,
  firstmate: () => <Bust face="bronze" body="lapis" hat="bandana" beard="goatee" beardMetal="onyx" collar="stripes" mouth="smile" />,
  commander: () => <Bust face="bronze" body="olive" hat="peaked" hatMetal="olive" beard="mustache" beardMetal="silver" collar="lapels" mouth="grim" extras={<g>{[34, 40].map((x) => <rect key={x} x={x} y="86" width="4" height="6" fill={m("e-crimson")} stroke={m("gold")} strokeWidth=".8" />)}</g>} />,
  bountyhunter: () => <Bust face="bronze" body="umber" hat="cowboy" hatMetal="onyx" beard="goatee" beardMetal="onyx" collar="shirt" mouth="grim" extras={<Cast d="M36 66l14 8 14-8-4 10H40z" metal="gold" edge="#4c0505" />} />,
  preacher: () => <Bust face="ivory" body="onyx" hat="flat" hatMetal="onyx" collar="clerical" long mouth="grim" />,
  marshal: () => <Bust face="bronze" body="umber" hat="cowboy" hatMetal="silver" beard="mustache" beardMetal="silver" collar="shirt" extras={<path d={starPath(36, 88, 6)} fill={m("gold")} stroke="#4a2a04" strokeWidth=".8" />} />,
  gambler: () => <Bust face="ivory" body="velvet" hat="bowler" hatMetal="onyx" beard="handlebar" beardMetal="onyx" collar="bowtie" mouth="smile" />,
  lawman: () => <Bust face="gold" body="umber" hat="cowboy" hatMetal="gold" beard="mustache" beardMetal="bronze" collar="lapels" mouth="grim" extras={<path d={starPath(62, 88, 7)} fill={m("silver")} stroke="#273344" strokeWidth=".8" />} />,
  warden: () => <Bust face="bronze" body="slate" hat="peaked" hatMetal="slate" collar="tie" mouth="grim" long />,
  punk: () => <Bust face="ivory" body="onyx" hair="mohawk" collar="lapels" mouth="smile" extras={<g><circle cx="31" cy="52" r="1.6" fill={m("silver")} /><circle cx="69" cy="52" r="1.6" fill={m("silver")} /><path d="M56 84l6-6 6 6-6 6z" fill={m("silver")} /></g>} />,
  singer: () => <Bust face="ivory" body="onyx" hair="spiky" collar="lapels" mouth="smile" extras={<g><circle cx="57" cy="60" r="1.2" fill={m("silver")} /><path d="M66 70l14-20" stroke={m("silver")} strokeWidth="2.6" /><circle cx="81" cy="48" r="5" fill={m("silver")} stroke="#273344" strokeWidth="1" /></g>} />,
  fisherman: () => <Bust face="bronze" body="teal" hat="bucket" hatMetal="olive" beard="full" beardMetal="ivory" collar="shirt" mouth="smile" />,
  gravekeeper: () => <Bust face="silver" body="onyx" hat="hood" hatMetal="onyx" beard="full" beardMetal="silver" mouth="grim" long />,
  chef: () => <Bust face="bronze" body="ivory" hat="chef" beard="mustache" beardMetal="onyx" collar="apron" mouth="smile" />,
  stormqueen: () => <Bust face="ivory" body="lapis" hair="long" hat="crown" collar="ruff" mouth="smile" />,
  bartender: () => <Bust face="bronze" body="onyx" hair="slick" beard="handlebar" beardMetal="onyx" collar="bowtie" mouth="smile" />,
  subcaptain: () => <Bust face="bronze" body="lapis" hat="captain" hatMetal="gold" beard="full" beardMetal="silver" collar="lapels" />,
  bride: () => <Bust face="ivory" body="ivory" hair="long" hat="veil" collar="ruff" mouth="grim" extras={<path d="M42 50c-1 3-1 5 0 7M58 50c1 3 1 5 0 7" stroke="#7cc3ef" strokeWidth="1.2" fill="none" />} />,
  fortuneteller: () => <Bust face="bronze" body="plum" hat="scarf" collar="ruff" mouth="smile" eyes="glow" />,
  strongman: () => <Bust face="bronze" body="crimson" beard="handlebar" beardMetal="onyx" collar="stripes" mouth="smile" />,
  inventor: () => <Bust face="ivory" body="ivory" hair="wild" collar="tie" mouth="smile" extras={<g><circle cx="43" cy="44" r="6" fill="none" stroke={m("gold")} strokeWidth="2.4" /><circle cx="57" cy="44" r="6" fill="none" stroke={m("gold")} strokeWidth="2.4" /><path d="M49 44h2" stroke={m("gold")} strokeWidth="2" /></g>} />,
  boss: () => <Bust face="bronze" body="amber" beard="goatee" beardMetal="onyx" collar="stripes" mouth="grim" extras={<g><path d="M56 34l6 14" stroke="#5a1a06" strokeWidth="1.6" /><path d="M55 38l3-1M57 42l3-1M59 46l3-1" stroke="#5a1a06" strokeWidth="1" /></g>} />,
  escapee: () => <Bust face="bronze" body="slate" hat="beanie" collar="stripes" beard="goatee" beardMetal="onyx" mouth="smile" />,
  chaplain: () => <Bust face="ivory" body="onyx" hat="round" hatMetal="onyx" collar="clerical" mouth="grim" extras={<g><path d="M62 82v12M57 86h10" stroke={m("gold")} strokeWidth="2.4" /></g>} />,
  angler: () => <Bust face="bronze" body="olive" hat="bucket" hatMetal="teal" beard="mustache" beardMetal="silver" collar="shirt" mouth="smile" />,
  trapper: () => <Bust face="bronze" body="umber" hat="earflap" hatMetal="bronze" beard="full" beardMetal="bronze" collar="shirt" />,
  zombie: () => (
    <Bust
      face="jade"
      body="slate"
      collar="stripes"
      hair="short"
      eyes="hollow"
      mouth="grim"
      extras={<path d="M36 52l6 4M37 55l2-3M39 56l2-3M60 32l4 10M60 35l3-1M61 38l3-1" stroke="#052e1f" strokeWidth="1.2" />}
    />
  ),
  reaper: () => (
    <g>
      <Bust face="ivory" body="onyx" hat="hood" hatMetal="onyx" eyes="hollow" mouth="grim" />
      <path d="M44 62h12M46 60v4M50 60v4M54 60v4" stroke="#1a1408" strokeWidth="1" />
    </g>
  ),
};
