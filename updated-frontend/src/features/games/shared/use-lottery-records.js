import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { RECORD_TABS } from "@/features/games/shared/RecordsPanel";

const PAGE_SIZE = 10;

/**
 * Room details plus the paged "Game History" and "My History" lists for one
 * lottery room type. `api` supplies getRoom/getGameHistory/getMyBets; the
 * `select*` mappers adapt each game's response shape.
 */
export function useLotteryRecords({ game, api, roomType, selectHistory, selectMyBets }) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState(RECORD_TABS.GAME);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [roomType, tab]);

  const room = useQuery({
    queryKey: [game, "room", roomType],
    queryFn: () => api.getRoom({ type: roomType }),
    select: (res) => (res?.status ? res.data : null),
  });

  const params = { limit: PAGE_SIZE, page, room_type: roomType };
  // Page 1 of game history always backs the "latest results" displays.
  const latest = useQuery({
    queryKey: [game, "history", roomType, 1],
    queryFn: () => api.getGameHistory({ ...params, page: 1 }),
    select: (res) => (res?.status ? selectHistory(res, 1) : { rows: [] }),
  });
  const history = useQuery({
    queryKey: [game, "history", roomType, page],
    queryFn: () => api.getGameHistory(params),
    select: (res) => (res?.status ? selectHistory(res, page) : { rows: [] }),
  });
  const myBets = useQuery({
    queryKey: [game, "my-bets", roomType, page],
    queryFn: () => api.getMyBets(params),
    select: (res) => (res?.status ? selectMyBets(res, page) : { rows: [] }),
    enabled: tab === RECORD_TABS.MINE,
  });

  const active = tab === RECORD_TABS.MINE ? myBets : history;

  // After each round: fresh room, back to the first page of game history.
  const refreshAfterRound = () => {
    setTab(RECORD_TABS.GAME);
    setPage(1);
    queryClient.invalidateQueries({ queryKey: [game] });
  };

  return {
    room: room.data,
    roomLoading: room.isPending,
    latestRounds: latest.data?.rows ?? [],
    historyRows: history.data?.rows ?? [],
    myBetRows: myBets.data?.rows ?? [],
    tab,
    setTab,
    tableLoading: active.isFetching,
    pager: {
      page,
      hasNext: Boolean(active.data?.hasNext),
      hasPrev: Boolean(active.data?.hasPrev),
      onChange: setPage,
    },
    refreshAfterRound,
  };
}
