// A 3D die built from six CSS faces. Turn `cubeRef` with SHOW[n] (plus
// whole turns) to land on face n.
import { PIPS } from "@/features/games/art/die-faces";

// A 3D die: six faces of a cube (opposite faces add up to 7).
// [value, placement, shade]: side faces a touch darker so the cube reads solid.
const FACES = [
  [1, "translateZ(var(--h))", 0],
  [6, "rotateY(180deg) translateZ(var(--h))", 0.18],
  [3, "rotateY(90deg) translateZ(var(--h))", 0.12],
  [4, "rotateY(-90deg) translateZ(var(--h))", 0.12],
  [2, "rotateX(90deg) translateZ(var(--h))", 0.04],
  [5, "rotateX(-90deg) translateZ(var(--h))", 0.22],
];

export function Cube({ size, cubeRef }) {
  return (
    <div className="relative" style={{ width: size, height: size, perspective: size * 6 }}>
      <div ref={cubeRef} className="relative h-full w-full [transform-style:preserve-3d]" style={{ "--h": `${size / 2}px` }}>
        {/* A solid core so no light shows through at the rounded edges */}
        <div className="absolute inset-[3%] bg-[#cfd5dc]" style={{ transform: "translateZ(0)" }} />
        {["rotateY(90deg)", "rotateX(90deg)"].map((t) => (
          <div key={t} className="absolute inset-[3%] bg-[#cfd5dc]" style={{ transform: t }} />
        ))}
        {FACES.map(([n, t, shade]) => (
          <div key={n} className="absolute inset-0 overflow-hidden rounded-[11%] bg-[linear-gradient(135deg,#ffffff,#dde2e8)] shadow-[inset_0_0_0_1.5px_#b6bec8] [backface-visibility:hidden]" style={{ transform: t }}>
            <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
              {(PIPS[n] ?? []).map(([x, y], i) => (
                <circle key={i} cx={x} cy={y} r="9.5" fill={n === 1 ? "#dc2626" : "#111827"} />
              ))}
            </svg>
            <div className="absolute inset-0" style={{ background: `rgba(15,23,42,${shade})` }} />
          </div>
        ))}
      </div>
    </div>
  );
}

