import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { playersApi } from "@/api/admin";
import { formatDateTime, isoDay } from "@/lib/format";
import { formatINR } from "@/lib/utils";
import { PlayerCell } from "@/shared/cells";
import { DataTable } from "@/shared/data-table";
import { Field, Panel, StatCard } from "@/shared/page";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";

const LEVELS = [1, 2, 3, 4, 5, 6];

export function ReferralsTab({ playerId }) {
  const [level, setLevel] = useState("1");
  const [date, setDate] = useState(isoDay(new Date()));

  const team = useQuery({
    queryKey: ["player", playerId, "team"],
    queryFn: () => playersApi.team(playerId),
    select: (res) => res.referData?.[0],
  });
  const referred = useQuery({
    queryKey: ["player", playerId, "referred"],
    queryFn: () => playersApi.referred(playerId),
    select: (res) => res.referData?.[0]?.referred_users ?? [],
  });
  const levelWise = useQuery({
    queryKey: ["player", playerId, "level", level, date],
    queryFn: () => playersApi.levelWise({ userId: playerId, level, date, limit: 50 }),
  });
  const daily = useQuery({
    queryKey: ["player", playerId, "daily", date],
    queryFn: () => playersApi.teamBetting({ userId: playerId, date }),
    select: (res) => res.data,
  });

  const t = team.data ?? {};
  const totals = levelWise.data?.totals ?? {};

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Direct referrals"
          value={t.direct_subordinates_count ?? 0}
          hint={`${t.NumberOfDirectSubOrdinateThatHaveDoneFirstDeposit ?? 0} made a first deposit`}
        />
        <StatCard
          label="Whole team"
          value={t.team_subordinates_count ?? 0}
          hint={`${t.NumberOfTeamSubOrdinateThatHaveDoneFirstDeposit ?? 0} made a first deposit`}
        />
        <StatCard label="Direct deposits" value={formatINR(t.DirectSubordinatesDepositAmount)} hint={`${t.DirectSubordinatesDepositNumber ?? 0} depositors`} />
        <StatCard label="Team deposits" value={formatINR(t.TeamSubordinatesDepositAmount)} hint={`${t.TeamSubordinatesDepositNumber ?? 0} depositors`} />
      </div>

      <Panel title="Players they referred" description="Signed up with this player's referral code.">
        <DataTable
          loading={referred.isFetching}
          rows={referred.data ?? []}
          rowKey={(row, i) => `${row.mobile}-${i}`}
          empty="No referrals yet"
          columns={[
            {
              key: "player",
              header: "Player",
              cell: (row) => <PlayerCell name={row.name} mobile={row.mobile} />,
            },
            {
              key: "email",
              header: "Email",
              className: "text-muted-foreground",
              cell: (row) => row.email || "—",
            },
          ]}
        />
      </Panel>

      <Panel
        title="Team by level"
        description="Members at one referral depth, with their deposits, Win Go bets and the commission earned from them on the chosen day."
        actions={
          <div className="flex items-end gap-2">
            <Field label="Level" className="w-28">
              <Select value={level} onValueChange={setLevel}>
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LEVELS.map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      Level {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Day" className="w-40">
              <Input type="date" className="h-9" value={date} onChange={(event) => setDate(event.target.value)} />
            </Field>
          </div>
        }
      >
        <dl className="mb-4 grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
          {[
            ["Members", levelWise.data?.totalUsers ?? 0],
            ["Deposits", formatINR(totals.depositAmount)],
            ["Bets", formatINR(totals.betAmount)],
            ["Commission", formatINR(totals.commission)],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <DataTable
          loading={levelWise.isFetching}
          rows={levelWise.data?.users ?? []}
          rowKey={(row) => row.uid}
          empty="No members at this level"
          columns={[
            {
              key: "player",
              header: "Member",
              cell: (row) => <PlayerCell name={row.name} mobile={row.mobile} />,
            },
            {
              key: "deposit",
              header: "Deposits",
              className: "text-right tabular-nums",
              cell: (row) => formatINR(row.depositAmount),
            },
            {
              key: "bets",
              header: "Bets",
              className: "text-right tabular-nums",
              cell: (row) => formatINR(row.betAmount),
            },
            {
              key: "commission",
              header: "Commission",
              className: "text-right tabular-nums",
              cell: (row) => formatINR(row.commission),
            },
            {
              key: "joined",
              header: "Joined",
              className: "text-muted-foreground",
              cell: (row) => formatDateTime(row.time),
            },
          ]}
        />
      </Panel>

      <Panel title="Team activity on the day" description="Win Go bets by the whole downline and commission this player earned.">
        <dl className="grid grid-cols-2 gap-4 text-sm md:grid-cols-5">
          {[
            ["Team members", daily.data?.totalTeamMembers ?? 0],
            ["Players who bet", daily.data?.bettingStats?.totalBetters ?? 0],
            ["Bets placed", daily.data?.bettingStats?.totalBets ?? 0],
            ["Amount bet", formatINR(daily.data?.bettingStats?.totalBetAmount)],
            ["Commission earned", formatINR(daily.data?.commissionStats?.totalCommission)],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </Panel>
    </div>
  );
}
