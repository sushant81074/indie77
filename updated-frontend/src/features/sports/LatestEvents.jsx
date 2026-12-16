import { Link } from "react-router-dom";

import { cn } from "@/lib/utils";

// The exchange's strip of current matches: in play first, then the soonest. Each chip
// blinks (fades out and back every second), like the reference exchange's.
// `strip` is the phone version (on the saffron bar, smaller text).
const Ball = ({ className }) => (
  <svg viewBox="0 0 20 20" className={cn("size-4 shrink-0", className)} aria-hidden="true">
    <circle cx="10" cy="10" r="9" fill="#f2f2f2" />
    <path d="M4.2 4.6c2.6 2.3 4 5.6 3.8 9.4M15.8 4.6c-2.6 2.3-4 5.6-3.8 9.4" fill="none" stroke="#9e9e9e" strokeWidth="1.2" />
  </svg>
);

/** "05/12/2026 13:50". */
const when = (iso) => {
  const d = new Date(iso);
  const two = (n) => String(n).padStart(2, "0");
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()} ${two(d.getHours())}:${two(d.getMinutes())}`;
};

export function LatestEvents({ fixtures, strip = false }) {
  const list = [...(fixtures ?? [])].sort((a, b) => Number(b.inPlay) - Number(a.inPlay) || new Date(a.startTime) - new Date(b.startTime)).slice(0, 10);
  if (!list.length) return null;
  return (
    <div className={cn("flex overflow-x-auto whitespace-nowrap scrollbar-thin", strip ? "px-0 pb-1" : "pb-1")}>
      {list.map((f) => (
        <div key={f.id} className={cn("mr-[5px] inline-flex shrink-0 items-center rounded-[4px] bg-exch-slate text-white", strip ? "px-[5px] py-[3px]" : "p-[5px]")}>
          <Link to={`/sports/${f.id}`} className="exch-blink flex items-center gap-1 px-px">
            <Ball className={strip ? "size-4" : "size-4"} />
            <span className="flex flex-col items-center leading-normal">
              <span className={cn("ml-[5px] font-bold capitalize", strip ? "max-w-[190px] truncate text-[13px]" : "text-sm")}>
                {f.home} v {f.away}
              </span>
              <b className="block w-[110px] rounded-[5px] bg-[#167122] p-0.5 text-center text-xs font-bold">{when(f.startTime)}</b>
            </span>
          </Link>
        </div>
      ))}
    </div>
  );
}
