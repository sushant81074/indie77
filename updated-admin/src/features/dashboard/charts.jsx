import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { formatINR } from "@/lib/utils";

// Validated on the dark card surface (#0f121a): blue = house profit,
// red = house loss (diverging by sign); blue alone for magnitudes.
export const CHART = {
  profit: "#3987e5",
  loss: "#e66767",
  grid: "hsl(228 20% 15%)",
  axis: "hsl(226 14% 62%)",
};

const compact = (value) =>
  Math.abs(value) >= 100000 ? `${(value / 100000).toFixed(1)}L` : Math.abs(value) >= 1000 ? `${(value / 1000).toFixed(1)}k` : String(Math.round(value));

function TooltipCard({ title, rows }) {
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-xl">
      <p className="mb-1 font-semibold">{title}</p>
      {rows.map(([label, value, swatch]) => (
        <p key={label} className="flex items-center gap-2 text-muted-foreground">
          {swatch && <span className="size-2 rounded-sm" style={{ background: swatch }} />}
          <span>{label}</span>
          <span className="ml-auto pl-4 font-medium tabular-nums text-foreground">{value}</span>
        </p>
      ))}
    </div>
  );
}

// Daily house result: bars above zero are profit, below are loss.
export function ProfitChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap={2}>
        <CartesianGrid vertical={false} stroke={CHART.grid} />
        <XAxis dataKey="_id" tick={{ fill: CHART.axis, fontSize: 11 }} tickLine={false} axisLine={{ stroke: CHART.grid }} minTickGap={16} />
        <YAxis tickFormatter={compact} tick={{ fill: CHART.axis, fontSize: 11 }} tickLine={false} axisLine={false} width={48} />
        <Tooltip
          cursor={{ fill: "hsl(228 22% 15% / 0.6)" }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const row = payload[0].payload;
            return (
              <TooltipCard
                title={row._id}
                rows={[
                  ["Bets", formatINR(row.totalBetAmount)],
                  ["Paid to players", formatINR(row.totalWinningAmount)],
                  [
                    row.totalProfit >= 0 ? "House profit" : "House loss",
                    formatINR(Math.abs(row.totalProfit)),
                    row.totalProfit >= 0 ? CHART.profit : CHART.loss,
                  ],
                ]}
              />
            );
          }}
        />
        <Bar dataKey="totalProfit" maxBarSize={28} radius={[4, 4, 0, 0]}>
          {data.map((row) => (
            <Cell key={row._id} fill={row.totalProfit >= 0 ? CHART.profit : CHART.loss} radius={row.totalProfit >= 0 ? [4, 4, 0, 0] : [0, 0, 4, 4]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

// Total bets per game, largest first.
export function BetsByGameChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, data.length * 40)}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 76, left: 0, bottom: 0 }} barCategoryGap={8}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="game" width={110} tick={{ fill: CHART.axis, fontSize: 12 }} tickLine={false} axisLine={false} />
        <Tooltip
          cursor={{ fill: "hsl(228 22% 15% / 0.6)" }}
          content={({ active, payload }) =>
            active && payload?.length ? <TooltipCard title={payload[0].payload.game} rows={[["Total bets", formatINR(payload[0].payload.amount)]]} /> : null
          }
        />
        <Bar
          dataKey="amount"
          fill={CHART.profit}
          radius={[0, 4, 4, 0]}
          maxBarSize={22}
          label={{
            position: "right",
            fill: "hsl(var(--foreground))",
            fontSize: 11,
            // No space after ₹: the chart wraps labels at spaces.
            formatter: (value) => `₹${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`,
          }}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
