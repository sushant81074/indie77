// Pieces for painted-ink characters: shoulders, heads, eyes, mouths. Each character in the
// sets composes these with its own hair, hats, scars and props.
import { I, INK, L, S, circ, ell, sym } from "./kit";

/** Shoulders and chest from y = top to the bottom edge. */
export const Body = ({ m = "cloth", top = 70, wide = 1 }) => <I d={sym([[50, top], [50 - 16 * wide, top + 2], [50 - 32 * wide, top + 10], [50 - 39 * wide, top + 22], [50 - 40 * wide, 100, 1]])} m={m} />;
export const Neck = ({ m = "flesh", y = 58, h = 14, w = 14 }) => <I d={`M${50 - w / 2} ${y}h${w}v${h}h${-w}z`} m={m} />;
/** Head outline points from crown y0 to chin y1, half-width hw. */
export const head = (y0 = 12, y1 = 70, hw = 23, jaw = 1) =>
  sym([
    [50, y0],
    [50 - hw * 0.5, y0 + 2],
    [50 - hw * 0.86, y0 + (y1 - y0) * 0.17],
    [50 - hw, y0 + (y1 - y0) * 0.4],
    [50 - hw * 0.92 * jaw, y0 + (y1 - y0) * 0.65],
    [50 - hw * 0.72 * jaw, y0 + (y1 - y0) * 0.84],
    [50 - hw * 0.38 * jaw, y0 + (y1 - y0) * 0.96],
    [50, y1],
  ]);
export const Head = ({ m = "flesh", y0, y1, hw, jaw }) => <I d={head(y0, y1, hw, jaw)} m={m} r />;
export const Ears = ({ m = "flesh", y = 42, x = 27 }) => (
  <>
    <I d={ell(x, y, 4, 7)} m={m} w={1.6} />
    <I d={ell(100 - x, y, 4, 7)} m={m} w={1.6} />
  </>
);

/** Eyes. kind: angry, mad, narrow, dead, shades, glow. */
export function Eyes({ y = 40, dx = 10, kind = "angry", iris = "#3a2a1a", glow = "#ffd23a" }) {
  const xs = [50 - dx, 50 + dx];
  if (kind === "shades")
    return (
      <g>
        <path d={`M${50 - dx - 8} ${y - 4}h${dx * 2 + 16}l-2 7c-1 3-3 4-6 4h-${dx - 4}c-3 0-4-2-5-5h-2c-1 3-2 5-5 5h-${dx - 4}c-3 0-5-1-6-4z`} fill="url(#gk-black)" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <path d={`M${50 - dx - 4} ${y - 2}l4 0-3 5M${50 + dx - 2} ${y - 2}l4 0-3 5`} stroke="#fff" strokeWidth="1.2" opacity=".6" fill="none" />
      </g>
    );
  return (
    <g>
      {xs.map((x, i) => {
        const s = i ? -1 : 1;
        if (kind === "dead") return <path key={x} d={`M${x - 4} ${y - 3}l8 6M${x + 4} ${y - 3}l-8 6`} stroke={INK} strokeWidth="2" strokeLinecap="round" />;
        if (kind === "glow")
          return (
            <g key={x}>
              <path d={ell(x, y, 6, 4.4)} fill="#120a04" />
              <circle cx={x} cy={y} r="2.2" fill={glow} filter="url(#gk-glow)" />
            </g>
          );
        const ry = kind === "mad" ? 6 : kind === "narrow" ? 2.4 : 4;
        return (
          <g key={x}>
            <path d={ell(x, y, 6, ry)} fill="#fffdf2" stroke={INK} strokeWidth="1.6" />
            <circle cx={x + (kind === "mad" ? s * 1.4 : 0)} cy={y + 0.3} r={kind === "mad" ? 1.5 : Math.min(2.8, ry)} fill={iris} />
            <circle cx={x + (kind === "mad" ? s * 1.4 : 0)} cy={y + 0.3} r={kind === "mad" ? 0.8 : 1.3} fill={INK} />
            <circle cx={x - 1} cy={y - 1} r=".7" fill="#fff" />
          </g>
        );
      })}
      {kind !== "mad" && kind !== "dead" && <L d={`M${50 - dx - 8} ${y - 8}l13 ${kind === "narrow" ? 3 : 4}M${50 + dx + 8} ${y - 8}l-13 ${kind === "narrow" ? 3 : 4}`} w={2.6} />}
      {kind === "mad" && <L d={`M${50 - dx - 7} ${y - 10}q7-4 13 0M${50 + dx + 7} ${y - 10}q-7-4-13 0`} w={2} />}
    </g>
  );
}

/** Mouths. kind: snarl, grin, frown, scream, smirk, flat, gold (snarl with a gold tooth). */
export function Mouth({ y = 58, w = 12, kind = "snarl" }) {
  if (kind === "scream")
    return (
      <g>
        <path d={ell(50, y + 2, w * 0.7, w * 0.8)} fill="#3a0606" stroke={INK} strokeWidth="1.8" />
        <path d={`M${50 - w * 0.55} ${y - 3}h${w * 1.1}v2.4h${-w * 1.1}z`} fill="#fff" />
      </g>
    );
  if (kind === "grin")
    return (
      <g>
        <path d={`M${50 - w} ${y - 2}q${w} ${w * 1.1} ${w * 2} 0q${-w} ${w * 0.4} ${-w * 2} 0z`} fill="#fffdf0" stroke={INK} strokeWidth="1.7" strokeLinejoin="round" />
        <L d={`M${50 - w * 0.5} ${y}v3M50 ${y + 0.6}v4M${50 + w * 0.5} ${y}v3`} w={0.8} />
      </g>
    );
  if (kind === "frown") return <L d={`M${50 - w * 0.8} ${y + 2}q${w * 0.8} -5 ${w * 1.6} 0`} w={2.2} />;
  if (kind === "smirk") return <L d={`M${50 - w * 0.7} ${y}q${w * 0.9} 3 ${w * 1.5} -2`} w={2.2} />;
  if (kind === "flat") return <L d={`M${50 - w * 0.7} ${y}h${w * 1.4}`} w={2.2} />;
  return (
    <g>
      <path d={`M${50 - w} ${y}q${w} -6 ${w * 2} 0q${-w} 5 ${-w * 2} 0z`} fill="#3a0606" stroke={INK} strokeWidth="1.7" strokeLinejoin="round" />
      <path d={`M${50 - w * 0.8} ${y - 1.6}h${w * 1.6}v2h${-w * 1.6}z`} fill="#fffdf0" />
      {kind === "gold" && <path d={`M${50 + w * 0.2} ${y - 1.6}h3v2.2h-3z`} fill="url(#gk-gold)" stroke={INK} strokeWidth=".5" />}
    </g>
  );
}

export const Nose = ({ y = 50 }) => <L d={`M50 ${y - 8}l-3 ${8}q3 2 6 0`} w={1.4} o={0.8} />;
export const Stubble = ({ y = 54 }) => <path d={`M32 ${y}c4 10 10 16 18 16s14-6 18-16c-4 6-10 9-18 9s-14-3-18-9z`} fill="#2a2018" opacity=".28" />;
export const Shade = () => <S d="M28 40c0 14 4 24 12 28-6-6-10-16-12-28zM72 40c0 14-4 24-12 28 6-6 10-16 12-28z" o={0.18} />;
export const Scar = ({ d = "M58 30l8 18" }) => (
  <g>
    <path d={d} stroke="#8a2a20" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    <path d={d} stroke="#f0a090" strokeWidth=".6" fill="none" />
  </g>
);
export const Tear = ({ x = 38, y = 48 }) => <path d={`M${x} ${y}c1.6 2.4 1.6 4 0 4.8-1.6-.8-1.6-2.4 0-4.8z`} fill="#1a1a2a" />;
export const Sweat = ({ x, y }) => <path d={`M${x} ${y}c2 3 2.4 5 0 6-2.4-1-2-3 0-6z`} fill="#bfe8ff" stroke={INK} strokeWidth=".7" />;
export { circ };
