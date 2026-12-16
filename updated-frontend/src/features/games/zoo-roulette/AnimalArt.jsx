// Original flat animal portraits for Zoo Roulette, one per option, drawn
// in a 100 x 100 box.
const eye = (x, y, r = 4.2) => (
  <g>
    <circle cx={x} cy={y} r={r} fill="#111" />
    <circle cx={x + r * 0.35} cy={y - r * 0.35} r={r * 0.35} fill="#fff" />
  </g>
);

const ART = {
  monkey: (
    <g>
      <circle cx="18" cy="50" r="13" fill="#7c4a26" />
      <circle cx="82" cy="50" r="13" fill="#7c4a26" />
      <circle cx="18" cy="50" r="7.5" fill="#e8b98a" />
      <circle cx="82" cy="50" r="7.5" fill="#e8b98a" />
      <circle cx="50" cy="50" r="33" fill="#8b5a2b" />
      <path d="M50 34 C38 26 26 34 29 48 C31 58 36 62 34 68 C38 82 62 82 66 68 C64 62 69 58 71 48 C74 34 62 26 50 34 Z" fill="#f0c896" />
      {eye(41, 48)}
      {eye(59, 48)}
      <ellipse cx="46.5" cy="62" rx="2" ry="1.4" fill="#5b3415" />
      <ellipse cx="53.5" cy="62" rx="2" ry="1.4" fill="#5b3415" />
      <path d="M42 70 Q50 76 58 70" stroke="#5b3415" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </g>
  ),
  rabbit: (
    <g>
      <ellipse cx="37" cy="26" rx="9" ry="24" fill="#f4f4f5" transform="rotate(-10 37 26)" />
      <ellipse cx="63" cy="26" rx="9" ry="24" fill="#f4f4f5" transform="rotate(10 63 26)" />
      <ellipse cx="37" cy="27" rx="4.5" ry="17" fill="#f9a8d4" transform="rotate(-10 37 27)" />
      <ellipse cx="63" cy="27" rx="4.5" ry="17" fill="#f9a8d4" transform="rotate(10 63 27)" />
      <circle cx="50" cy="62" r="28" fill="#fafafa" stroke="#d4d4d8" strokeWidth="1.5" />
      {eye(40, 58)}
      {eye(60, 58)}
      <path d="M46 67 L54 67 L50 72 Z" fill="#ec4899" />
      <path d="M50 72 L50 76 M50 76 Q45 80 42 77 M50 76 Q55 80 58 77" stroke="#71717a" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path d="M30 68 L16 66 M30 72 L17 75 M70 68 L84 66 M70 72 L83 75" stroke="#a1a1aa" strokeWidth="1.4" strokeLinecap="round" />
    </g>
  ),
  tiger: (
    <g>
      <circle cx="24" cy="26" r="11" fill="#f97316" />
      <circle cx="76" cy="26" r="11" fill="#f97316" />
      <circle cx="24" cy="26" r="5.5" fill="#1c1917" />
      <circle cx="76" cy="26" r="5.5" fill="#1c1917" />
      <circle cx="50" cy="54" r="34" fill="#fb923c" />
      <path d="M50 22 L46 34 L50 31 L54 34 Z M34 28 L38 40 M66 28 L62 40 M17 50 L29 52 M16 60 L28 59 M83 50 L71 52 M84 60 L72 59" stroke="#1c1917" strokeWidth="3.4" strokeLinecap="round" fill="#1c1917" />
      <ellipse cx="40" cy="68" rx="13" ry="10" fill="#fff7ed" />
      <ellipse cx="60" cy="68" rx="13" ry="10" fill="#fff7ed" />
      <circle cx="40" cy="49" r="5.5" fill="#fde047" />
      <circle cx="60" cy="49" r="5.5" fill="#fde047" />
      <ellipse cx="40" cy="49" rx="1.8" ry="4.4" fill="#111" />
      <ellipse cx="60" cy="49" rx="1.8" ry="4.4" fill="#111" />
      <path d="M44 60 L56 60 L50 67 Z" fill="#f472b6" stroke="#1c1917" strokeWidth="1.2" />
      <path d="M50 67 L50 72 Q44 77 40 73 M50 72 Q56 77 60 73" stroke="#1c1917" strokeWidth="2" fill="none" strokeLinecap="round" />
    </g>
  ),
  panda: (
    <g>
      <circle cx="24" cy="28" r="12" fill="#18181b" />
      <circle cx="76" cy="28" r="12" fill="#18181b" />
      <circle cx="50" cy="56" r="33" fill="#fafafa" stroke="#d4d4d8" strokeWidth="1.5" />
      <ellipse cx="37" cy="52" rx="9" ry="12" fill="#18181b" transform="rotate(-25 37 52)" />
      <ellipse cx="63" cy="52" rx="9" ry="12" fill="#18181b" transform="rotate(25 63 52)" />
      <circle cx="38" cy="51" r="3.6" fill="#fff" />
      <circle cx="62" cy="51" r="3.6" fill="#fff" />
      <circle cx="38.6" cy="51.6" r="1.8" fill="#111" />
      <circle cx="61.4" cy="51.6" r="1.8" fill="#111" />
      <ellipse cx="50" cy="66" rx="6" ry="4" fill="#18181b" />
      <path d="M50 70 L50 74 Q45 79 41 75 M50 74 Q55 79 59 75" stroke="#18181b" strokeWidth="2" fill="none" strokeLinecap="round" />
    </g>
  ),
  pegeon: (
    <g>
      <ellipse cx="54" cy="66" rx="30" ry="20" fill="#94a3b8" />
      <path d="M40 60 Q60 50 84 64 Q66 76 44 72 Z" fill="#64748b" />
      <path d="M78 70 L96 78 L80 80 Z" fill="#475569" />
      <path d="M30 48 Q34 62 44 64 Q36 72 26 66 Q22 56 30 48 Z" fill="#7c3aed" opacity="0.65" />
      <path d="M28 52 Q30 62 40 62" stroke="#22c55e" strokeWidth="4" fill="none" opacity="0.7" />
      <circle cx="30" cy="38" r="15" fill="#a3b1c6" />
      {eye(26, 35, 3.8)}
      <circle cx="26" cy="35" r="5.6" fill="none" stroke="#f97316" strokeWidth="1.6" />
      <path d="M15 40 L5 44 L15 45 Z" fill="#f5d0a9" stroke="#78716c" strokeWidth="1" />
      <path d="M46 84 L44 92 M54 84 L56 92" stroke="#e11d48" strokeWidth="2.6" strokeLinecap="round" />
    </g>
  ),
  parrot: (
    <g>
      <path d="M58 70 L70 98 L52 80 Z" fill="#2563eb" />
      <path d="M62 68 L82 94 L60 80 Z" fill="#dc2626" />
      <ellipse cx="54" cy="56" rx="22" ry="28" fill="#16a34a" />
      <path d="M58 44 Q80 52 74 80 Q60 72 56 56 Z" fill="#2563eb" />
      <path d="M62 50 Q78 58 72 74" stroke="#facc15" strokeWidth="3" fill="none" />
      <circle cx="46" cy="30" r="18" fill="#ef4444" />
      <circle cx="40" cy="27" r="7" fill="#fff" />
      {eye(40, 27, 3.6)}
      <path d="M30 32 Q20 32 20 42 Q22 50 30 48 Q26 42 32 38 Z" fill="#fde68a" stroke="#78350f" strokeWidth="1.4" />
    </g>
  ),
  eagle: (
    <g>
      <path d="M8 62 Q30 40 52 56 Q74 40 94 62 Q76 60 66 70 Q56 66 52 72 Q46 66 36 70 Q26 60 8 62 Z" fill="#78350f" />
      <path d="M14 62 Q26 54 36 60 M64 60 Q76 54 88 62" stroke="#451a03" strokeWidth="2" fill="none" />
      <ellipse cx="52" cy="70" rx="14" ry="18" fill="#92400e" />
      <path d="M44 86 L48 96 L52 88 L56 96 L60 86 Z" fill="#f5f5f4" />
      <circle cx="52" cy="38" r="16" fill="#fafaf9" />
      <path d="M38 44 Q52 54 66 44 Q60 56 52 58 Q44 56 38 44 Z" fill="#e7e5e4" />
      <circle cx="47" cy="35" r="3.6" fill="#facc15" />
      <circle cx="47" cy="35" r="1.8" fill="#111" />
      <path d="M41 30 L53 32" stroke="#57534e" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M56 36 Q70 36 68 48 Q64 44 58 44 Z" fill="#fbbf24" stroke="#92400e" strokeWidth="1.4" />
    </g>
  ),
  peacock: (
    <g>
      {[-60, -36, -12, 12, 36, 60].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 50 78)`}>
          <ellipse cx="50" cy="36" rx="10" ry="30" fill="#0f766e" />
          <ellipse cx="50" cy="20" rx="7" ry="9" fill="#22d3ee" />
          <ellipse cx="50" cy="20" rx="4" ry="5.5" fill="#1d4ed8" />
          <circle cx="50" cy="20" r="2" fill="#facc15" />
        </g>
      ))}
      <ellipse cx="50" cy="76" rx="12" ry="17" fill="#1d4ed8" />
      <path d="M50 46 Q42 60 46 72 L54 72 Q58 60 50 46 Z" fill="#2563eb" />
      <circle cx="50" cy="46" r="9" fill="#2563eb" />
      <path d="M46 37 L44 30 M50 36 L50 28 M54 37 L56 30" stroke="#1e3a8a" strokeWidth="1.6" />
      <circle cx="44" cy="29.5" r="1.8" fill="#22d3ee" />
      <circle cx="50" cy="27.5" r="1.8" fill="#22d3ee" />
      <circle cx="56" cy="29.5" r="1.8" fill="#22d3ee" />
      <path d="M44 44 Q47 42 50 44" stroke="#fff" strokeWidth="1.8" fill="none" />
      {eye(47, 46, 1.8)}
      <path d="M56 47 L62 48 L56 50 Z" fill="#a8a29e" />
    </g>
  ),
  shark: (
    <g>
      <path d="M4 56 Q22 34 54 36 Q78 38 92 54 Q78 70 54 72 Q24 74 4 56 Z" fill="#3b82f6" />
      <path d="M8 58 Q28 72 56 70 Q78 68 90 56 Q76 62 56 62 Q30 64 8 58 Z" fill="#e0f2fe" />
      <path d="M44 37 L54 12 L64 39 Z" fill="#2563eb" />
      <path d="M88 52 L99 36 L97 56 L99 76 L88 60 Z" fill="#2563eb" />
      <path d="M38 64 L30 82 L48 68 Z" fill="#2563eb" />
      <circle cx="22" cy="50" r="3.4" fill="#0b1220" />
      <path d="M34 48 L32 58 M39 47 L37 58 M44 47 L42 58" stroke="#1e3a8a" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M8 58 Q16 62 26 60" stroke="#0b1220" strokeWidth="2" fill="none" />
      <path d="M11 59 L13 62 L15 59 L17 62 L19 59 L21 62 L23 60" stroke="#fff" strokeWidth="1.2" fill="none" />
    </g>
  ),
  bird: (
    <g>
      <path d="M10 46 Q30 22 50 46 Q70 22 90 46 Q72 38 58 52 L50 62 L42 52 Q28 38 10 46 Z" fill="#fbbf24" stroke="#92400e" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="50" cy="52" r="7" fill="#f59e0b" />
      <path d="M50 66 L44 80 L50 76 L56 80 Z" fill="#f59e0b" stroke="#92400e" strokeWidth="1.5" />
    </g>
  ),
  beast: (
    <g fill="#fbbf24" stroke="#92400e" strokeWidth="2">
      <ellipse cx="50" cy="66" rx="20" ry="16" />
      <ellipse cx="24" cy="44" rx="8" ry="11" transform="rotate(-20 24 44)" />
      <ellipse cx="40" cy="28" rx="8" ry="11" transform="rotate(-6 40 28)" />
      <ellipse cx="60" cy="28" rx="8" ry="11" transform="rotate(6 60 28)" />
      <ellipse cx="76" cy="44" rx="8" ry="11" transform="rotate(20 76 44)" />
    </g>
  ),
};

/** The portrait of `animal` (a backend option value, e.g. "pegeon", "shark", "bird"). */
export function AnimalArt({ animal, className }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {ART[animal] ?? null}
    </svg>
  );
}
