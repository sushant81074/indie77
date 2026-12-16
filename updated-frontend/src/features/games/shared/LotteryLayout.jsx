// Three columns on wide screens: room/timer rail, betting area, records.
export function LotteryLayout({ rail, main, records }) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_minmax(0,1fr)] 2xl:grid-cols-[300px_minmax(0,1fr)_420px]">
      <aside className="space-y-4">{rail}</aside>
      <div className="min-w-0 space-y-4">{main}</div>
      <div className="min-w-0 lg:col-span-2 2xl:col-span-1">{records}</div>
    </div>
  );
}
