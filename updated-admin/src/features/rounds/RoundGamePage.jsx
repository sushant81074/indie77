import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";

import { gamesApi, roundApi } from "@/api/admin";
import { roundGame } from "@/config/round-games";
import { FairRtpPanel } from "@/features/rounds/FairRtpPanel";
import { LiveRound } from "@/features/rounds/LiveRound";
import { RoundBetsDialog } from "@/features/rounds/RoundBetsDialog";
import { RoundResult } from "@/features/rounds/results";
import { formatDateTime } from "@/lib/format";
import { usePagedQuery } from "@/lib/hooks/use-paged-query";
import { DataTable } from "@/shared/data-table";
import { PageHeader, Panel } from "@/shared/page";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { EmptyState } from "@/ui/empty-state";
import { Tabs, TabsList, TabsTrigger } from "@/ui/tabs";
import { GameSwitchBar } from "@/features/switches/game-switch";

const PAGE_SIZE = 15;
// Win Go's options list leaves out Small/Big; they can still be picked.
const WIN_GO_SIZES = [
  { id: 14, option_name: "Small (0-4)" },
  { id: 15, option_name: "Big (5-9)" },
];

function RoundHistory({ game, roomType, optionsById }) {
  const api = roundApi(game.prefix);
  const [open, setOpen] = useState(null);
  const list = usePagedQuery({
    queryKey: ["rounds", game.id, roomType],
    fetchPage: (page) =>
      api.rounds({
        page,
        limit: PAGE_SIZE,
        ...(roomType ? { game_type: roomType } : {}),
      }),
    select: (res, page) => ({
      rows: res.roomDetails,
      hasNext: Boolean(res.pagination?.nextPageLink),
      hasPrev: page > 1,
    }),
    resetKey: roomType,
    refetchInterval: 10_000,
  });

  return (
    <Panel title="Settled rounds" description="Newest first. Open a round to see every bet on it.">
      <DataTable
        loading={list.isFetching}
        rows={list.rows}
        pager={list}
        empty="No settled rounds yet"
        onRowClick={setOpen}
        columns={[
          {
            key: "round",
            header: "Round",
            className: "font-mono text-xs",
            cell: (row) => row.room_period ?? row.room_id,
          },
          {
            key: "time",
            header: "Started",
            className: "whitespace-nowrap text-muted-foreground",
            cell: (row) => formatDateTime(row.room_start_time),
          },
          {
            key: "result",
            header: "Result",
            cell: (row) => <RoundResult game={game} round={row} optionsById={optionsById} />,
          },
          {
            key: "bets",
            header: "",
            className: "text-right",
            cell: () => (
              <Button variant="ghost" size="sm">
                View bets
              </Button>
            ),
          },
        ]}
      />
      <RoundBetsDialog game={game} round={open} onClose={() => setOpen(null)} />
    </Panel>
  );
}

export default function RoundGamePage() {
  const { gameId } = useParams();
  const game = roundGame(gameId);
  const [roomType, setRoomType] = useState(null);

  const { data: games = [] } = useQuery({
    queryKey: ["games"],
    queryFn: gamesApi.list,
    select: (res) => res.data ?? [],
  });
  const settings = useMemo(() => games.filter((entry) => entry.game_slug === game?.slug), [games, game]);
  const types = useMemo(() => (game?.typed ? settings.map((entry) => entry.game_type).filter(Boolean) : []), [game, settings]);
  const enabled = settings.length === 0 ? null : settings.some((entry) => entry.game_status);

  useEffect(() => {
    if (game?.typed && types.length > 0 && !types.includes(roomType)) setRoomType(types[0]);
  }, [game, types, roomType]);

  const { data: options = [] } = useQuery({
    queryKey: ["options", game?.id],
    queryFn: () => (game.staticOptions ? Promise.resolve({ status: true, data: game.staticOptions }) : roundApi(game.prefix).options()),
    select: (res) => [...(res?.data ?? []), ...(game.winGo ? WIN_GO_SIZES : [])],
    enabled: Boolean(game),
    staleTime: Infinity,
  });
  const optionsById = useMemo(() => new Map(options.map((option) => [option.id, option])), [options]);

  if (!game) return <EmptyState title="Unknown game" />;
  const ready = !game.typed || roomType;

  return (
    <div className="space-y-4">
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            {game.name}
            {enabled === false && <Badge variant="destructive">Disabled</Badge>}
          </span>
        }
        description="Watch the open round live, override its result, and review past rounds."
        actions={
          types.length > 0 && (
            <Tabs value={roomType ?? ""} onValueChange={setRoomType}>
              <TabsList>
                {types.map((type) => (
                  <TabsTrigger key={type} value={type}>
                    {type.replace(/^(wingo|k3lotre|fiveD)/i, "")}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          )
        }
      />
      <GameSwitchBar gameKey={game.id === "5d" ? "five-d" : game.id} />
      <FairRtpPanel gameId={game.id} />
      {ready && (
        <>
          <LiveRound key={`${game.id}-${roomType}`} game={game} roomType={roomType} options={options} optionsById={optionsById} />
          <RoundHistory game={game} roomType={roomType} optionsById={optionsById} />
        </>
      )}
    </div>
  );
}
