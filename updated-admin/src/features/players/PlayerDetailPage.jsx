import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Ban, CheckCircle2, ShieldBan, Wallet } from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { minesApi, playersApi, roundApi } from "@/api/admin";
import { useConfirm } from "@/app/confirm";
import { AdjustBalanceDialog } from "@/features/players/AdjustBalanceDialog";
import { BanDialog } from "@/features/players/BanDialog";
import { BanHistoryTab } from "@/features/players/BanHistoryTab";
import { ReferralsTab } from "@/features/players/ReferralsTab";
import { StatementTab } from "@/features/players/StatementTab";
import { formatDate, formatDateTime } from "@/lib/format";
import { usePagedQuery } from "@/lib/hooks/use-paged-query";
import { notifySuccess } from "@/lib/notify";
import { formatINR } from "@/lib/utils";
import { BanBadge } from "@/shared/cells";
import { DataTable } from "@/shared/data-table";
import { PageHeader, Panel, StatCard } from "@/shared/page";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { EmptyState } from "@/ui/empty-state";
import { Skeleton } from "@/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/tabs";
import { useRole } from "@/features/team/role";

const PAGE_SIZE = 15;

// Which agent the player belongs to; owners, admins and managers can change it.
function AgentCard({ player, onChanged }) {
  const { assign_agents: canAssign } = useRole();
  const { data: agents = [] } = useQuery({ queryKey: ["agents"], queryFn: () => playersApi.agents().then((r) => r.data), staleTime: 60 * 1000 });
  const current = player.agent?._id ?? player.agent ?? null;
  const change = async (value) => {
    try {
      const res = await playersApi.assignAgent(player._id, value === "none" ? null : value);
      if (res.status) {
        notifySuccess(res.message);
        onChanged();
      }
    } catch {
      // Shown by the API client.
    }
  };
  return (
    <StatCard
      label="Agent"
      value={
        canAssign && agents.length ? (
          <Select value={current ? String(current) : "none"} onValueChange={change}>
            <SelectTrigger className="h-9 w-full max-w-56 text-base" aria-label="Agent">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No agent</SelectItem>
              {agents
                .filter((a) => !a.disabled || a.id === String(current))
                .map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        ) : (
          player.agent?.name ?? "None"
        )
      }
      hint={player.agent?.agent_code ? `Code ${player.agent.agent_code}` : "Not an agent's player"}
    />
  );
}
const WIN_GO_SIZES = { 14: "Small", 15: "Big" };
// Stored option names spell violet "voilet".
const winGoPick = (option) => option?.option_name?.replace(/^voilet$/i, "violet");

function WinGoBetsTab({ playerId }) {
  const list = usePagedQuery({
    queryKey: ["player", playerId, "win-go"],
    fetchPage: (page) => playersApi.winGoBets({ userId: playerId, page, limit: PAGE_SIZE }),
    select: (res, page) => ({
      rows: res.data,
      hasNext: page * PAGE_SIZE < res.total,
      hasPrev: page > 1,
    }),
  });
  // Bets store the option id; names come from the game's option list.
  const { data: optionNames = new Map() } = useQuery({
    queryKey: ["options", "win-go", "names"],
    queryFn: () => roundApi("color").options(),
    select: (res) => new Map((res?.data ?? []).map((option) => [option.id, winGoPick(option)])),
    staleTime: Infinity,
  });
  const pick = (id) => WIN_GO_SIZES[id] ?? optionNames.get(id) ?? (id != null ? `#${id}` : "—");
  return (
    <Panel title="Win Go bets">
      <DataTable
        loading={list.isFetching}
        rows={list.rows}
        pager={list}
        empty="No Win Go bets"
        columns={[
          {
            key: "time",
            header: "Time",
            className: "whitespace-nowrap text-muted-foreground",
            cell: (row) => formatDateTime(row.createdAt),
          },
          {
            key: "room",
            header: "Round",
            className: "font-mono text-xs",
            cell: (row) => `${row.room_id?.room_type ?? ""} · ${row.room_id?.room_id ?? ""}`,
          },
          {
            key: "pick",
            header: "Pick",
            className: "capitalize",
            cell: (row) => pick(row.choose_option_id?.id ?? row.choose_option_id),
          },
          {
            key: "stake",
            header: "Stake",
            className: "text-right tabular-nums",
            cell: (row) => formatINR(row.bet_amount),
          },
          {
            key: "won",
            header: "Won",
            className: "text-right tabular-nums",
            cell: (row) => (row.winning_amt > 0 ? <span className="text-success">+{formatINR(row.winning_amt)}</span> : "—"),
          },
        ]}
      />
    </Panel>
  );
}

function MinesBetsTab({ playerId }) {
  const list = usePagedQuery({
    queryKey: ["player", playerId, "mines"],
    fetchPage: (page) => minesApi.playerBets({ user_id: playerId, page, limit: PAGE_SIZE }),
    select: (res, page) => ({
      rows: res.bets,
      hasNext: page < (res.pagination?.totalPages ?? 0),
      hasPrev: page > 1,
    }),
  });
  return (
    <Panel title="Mines bets">
      <DataTable
        loading={list.isFetching}
        rows={list.rows}
        pager={list}
        empty="No Mines bets"
        columns={[
          {
            key: "time",
            header: "Time",
            className: "whitespace-nowrap text-muted-foreground",
            cell: (row) => formatDateTime(row.createdAt),
          },
          { key: "mines", header: "Mines", cell: (row) => row.game_option },
          {
            key: "stake",
            header: "Stake",
            className: "text-right tabular-nums",
            cell: (row) => formatINR(row.bet_amount),
          },
          {
            key: "result",
            header: "Result",
            cell: (row) =>
              row.is_win ? <Badge variant="success">{row.multiple_percentage_sequence?.join(" · ")}x</Badge> : <Badge variant="destructive">Bomb</Badge>,
          },
        ]}
      />
    </Panel>
  );
}

export default function PlayerDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [adjusting, setAdjusting] = useState(false);
  const [banning, setBanning] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data: player, isPending } = useQuery({
    queryKey: ["player", id, "profile"],
    queryFn: () => playersApi.list({ userId: id, limit: 1 }),
    select: (res) => res.data?.[0] ?? null,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["player", id] });

  const role = useRole();
  const banned = player?.status === false;
  const changed = () => {
    refresh();
    queryClient.invalidateQueries({ queryKey: ["players"] });
  };

  const unban = async () => {
    const ok = await confirm({
      title: "Lift this ban?",
      description: "The player can log in, play and withdraw again straight away.",
      confirmLabel: "Lift ban",
    });
    if (!ok) return;
    setSaving(true);
    try {
      const res = await playersApi.unban(player._id);
      if (res.status) {
        notifySuccess(res.message);
        changed();
      }
    } catch {
      // Shown by the API client.
    } finally {
      setSaving(false);
    }
  };

  if (isPending) return <Skeleton className="h-64 rounded-xl" />;
  if (!player) return <EmptyState title="Player not found" description="Go back to the list and open the player again." />;

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to="/players">
          <ArrowLeft /> Players
        </Link>
      </Button>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {player.name || "Unnamed player"} <BanBadge player={player} />
          </span>
        }
        description={`${player.mobile}${player.email ? ` · ${player.email}` : ""} · joined ${formatDate(player.createdAt)}`}
        actions={
          <>
            {role.money && (
              <Button variant="outline" onClick={() => setAdjusting(true)}>
                <Wallet /> Adjust balance
              </Button>
            )}
            {!role.players ? null : banned ? (
              <Button variant="success" onClick={unban} loading={saving}>
                <CheckCircle2 /> Lift ban
              </Button>
            ) : (
              <Button variant="destructive" onClick={() => setBanning(true)}>
                <Ban /> Ban player
              </Button>
            )}
          </>
        }
      />

      {banned && (
        <div className="flex gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          <ShieldBan className="mt-0.5 size-5 shrink-0 text-destructive" />
          <div className="min-w-0 space-y-1">
            <p className="font-semibold text-destructive">
              {player.ban?.until ? `Banned until ${formatDateTime(player.ban.until)}` : "Banned permanently"}
            </p>
            <p className="break-words">{player.ban?.reason ?? "Blocked before ban reasons were recorded."}</p>
            {player.ban?.at && (
              <p className="text-muted-foreground">
                Since {formatDateTime(player.ban.at)}
                {player.ban.by?.name ? ` · by ${player.ban.by.name}` : ""}
              </p>
            )}
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Main wallet" value={formatINR(player.wallet_balance)} />
        <StatCard label="Bonus wallet" value={formatINR(player.bonus_wallet_balance)} hint="Up to 10% of a bet can come from here" />
        <StatCard
          label="Referral code"
          value={<span className="font-mono text-xl">{player.referral_code}</span>}
          hint={player.referred_by ? `Referred by ${player.referred_by}` : "Not referred"}
        />
        <StatCard label="KYC" value={player.aadhar_no ? "Aadhaar on file" : "Not provided"} hint={player.aadhar_no ?? undefined} />
        <AgentCard player={player} onChanged={changed} />
      </div>

      <Tabs defaultValue="transactions">
        <TabsList>
          <TabsTrigger value="transactions">Statement</TabsTrigger>
          <TabsTrigger value="win-go">Win Go bets</TabsTrigger>
          <TabsTrigger value="mines">Mines bets</TabsTrigger>
          <TabsTrigger value="referrals">Referrals</TabsTrigger>
          <TabsTrigger value="bans">Ban history</TabsTrigger>
        </TabsList>
        <TabsContent value="transactions" className="mt-4">
          <StatementTab playerId={player._id} canVoid={role.money} />
        </TabsContent>
        <TabsContent value="win-go" className="mt-4">
          <WinGoBetsTab playerId={player._id} />
        </TabsContent>
        <TabsContent value="mines" className="mt-4">
          <MinesBetsTab playerId={player._id} />
        </TabsContent>
        <TabsContent value="referrals" className="mt-4">
          <ReferralsTab playerId={player._id} />
        </TabsContent>
        <TabsContent value="bans" className="mt-4">
          <BanHistoryTab playerId={player._id} />
        </TabsContent>
      </Tabs>

      <AdjustBalanceDialog player={player} open={adjusting} onOpenChange={setAdjusting} onDone={refresh} />
      <BanDialog player={player} open={banning} onOpenChange={setBanning} onDone={changed} />
    </div>
  );
}
