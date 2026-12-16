import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Crown, Radio, Timer } from "lucide-react";

import { roundApi } from "@/api/admin";
import { optionLabel } from "@/config/round-games";
import { useConfirm } from "@/app/confirm";
import { countdown, formatTime } from "@/lib/format";
import { useNow } from "@/lib/hooks/use-now";
import { notifySuccess } from "@/lib/notify";
import { cn, formatINR } from "@/lib/utils";
import { PlayerCell } from "@/shared/cells";
import { DataTable } from "@/shared/data-table";
import { Panel } from "@/shared/page";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";

// What the player paid for a bet: the stake plus the platform fee taken from
// it. Wins pay their odds on this (as the game settles them).
const paidIn = (bet) => Math.round(((bet.bet_amount ?? 0) + (bet.platform_service_amt ?? 0)) * 100) / 100;

const LIVE_LIMIT = 200;

// The dice/faces a K3 bet was on (pairs, triples, faces); none for plain options.
const pickDetail = (row) =>
  (row.select_format ?? [])
    .flat()
    .filter((value) => typeof value === "number" && value !== row.choose_option_id)
    .join(" ");

/**
 * The open round: countdown, what every option would cost the house if it
 * won, the bets so far, and (where the game allows) a winner override.
 */
export function LiveRound({ game, roomType, options, optionsById }) {
  const api = roundApi(game.prefix);
  const confirm = useConfirm();
  const now = useNow();
  const [pick, setPick] = useState("");
  const [picked, setPicked] = useState({});
  const [saving, setSaving] = useState(false);

  const { data, isFetching } = useQuery({
    queryKey: ["live-round", game.id, roomType],
    queryFn: () =>
      api.current({
        limit: LIVE_LIMIT,
        ...(roomType ? { game_type: roomType } : {}),
      }),
    refetchInterval: 2000,
  });

  const round = data?.roomDetail;
  const bets = useMemo(() => data?.bettingDetails ?? [], [data]);
  const betsOpen = round && now < round.room_bet_close_time;
  const total = data?.pagination?.totalBettingDocuments ?? bets.length;

  // Stake and payout per option (Win Go's server totals include colour and
  // size bets a number would also pay).
  const exposure = useMemo(() => {
    if (game.winGo && data?.consolidated_winning) {
      return options
        .filter((option) => option.id >= 4 && option.id <= 13)
        .map((option) => {
          const entry = data.consolidated_winning[option.id] ?? {};
          return {
            option,
            stake: entry.total_bet_amount ?? 0,
            payout: entry.color_plus_number_win_amount ?? 0,
          };
        });
    }
    const totals = new Map();
    for (const bet of bets) {
      const id = Array.isArray(bet.choose_option_id) ? bet.choose_option_id.join("-") : bet.choose_option_id;
      const option = bet.result ?? optionsById.get(bet.choose_option_id);
      const entry = totals.get(id) ?? {
        option: option ?? { id, option_name: String(id) },
        stake: 0,
        payout: 0,
      };
      entry.stake += paidIn(bet);
      entry.payout += bet.winning_amount ?? bet.potential_winning_amount ?? paidIn(bet) * (option?.times ?? 0);
      totals.set(id, entry);
    }
    return [...totals.values()].sort((a, b) => b.payout - a.payout);
  }, [bets, data, game.winGo, options, optionsById]);

  const winnerChoices = options.filter((option) => (game.winnerFilter ? game.winnerFilter(option) : true));
  const stakeTotal = bets.reduce((sum, bet) => sum + paidIn(bet), 0);
  const roundKey = round?._id;
  // A new round starts with no result picked (a pick belongs to its round).
  useEffect(() => setPick(""), [roundKey]);

  const chooseWinner = async () => {
    const option = optionsById.get(Number(pick));
    const ok = await confirm({
      title: `Set the result to ${optionLabel(game, option)}?`,
      description: `Round ${round.room_period ?? round.room_id} will settle as ${optionLabel(game, option)} instead of the automatic pick. You can change it until bets close.`,
      confirmLabel: "Set result",
    });
    if (!ok) return;
    setSaving(true);
    try {
      const res = await api.chooseWinner({
        roomId: round._id,
        optionId: Number(pick),
      });
      if (res.status) {
        notifySuccess(`Result set to ${optionLabel(game, option)}`);
        setPicked((current) => ({ ...current, [roundKey]: option }));
      }
    } catch {
      // Shown by the API client.
    } finally {
      setSaving(false);
    }
  };

  if (!round) {
    return (
      <Panel title="Live round">
        <p className="py-8 text-center text-sm text-muted-foreground">
          {isFetching ? "Looking for the open round…" : "No round is open right now. A round opens as soon as a player opens the game."}
        </p>
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      <Panel
        title={
          <span className="flex flex-wrap items-center gap-3">
            <Radio className="size-4 text-success" /> Round {round.room_period ?? round.room_id}
            <Badge variant={betsOpen ? "success" : "default"}>{betsOpen ? "Bets open" : "Bets closed · settling"}</Badge>
          </span>
        }
        description={`Started ${formatTime(round.room_start_time)}`}
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[auto_1fr]">
          <dl className="grid grid-cols-3 gap-6 lg:grid-cols-1 lg:gap-3">
            <div>
              <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Timer className="size-3.5" /> {betsOpen ? "Bets close in" : "Round ends in"}
              </dt>
              <dd className="font-display text-3xl font-semibold tabular-nums">{countdown(betsOpen ? round.room_bet_close_time : round.room_close_time)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Bets</dt>
              <dd className="font-display text-xl font-semibold tabular-nums">{total}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Staked</dt>
              <dd className="font-display text-xl font-semibold tabular-nums">{formatINR(stakeTotal)}</dd>
            </div>
          </dl>

          {game.chooseWinner ? (
            <div className="rounded-xl border bg-secondary/40 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <Crown className="size-4 text-primary" /> Set this round’s result
              </p>
              <p className="mb-3 text-xs text-muted-foreground">
                Leave it alone and the result is drawn fairly.
                {game.winGo && " Picking a colour or Big/Small draws one of the numbers showing it."}
                {game.multiWinner && ` Picking an option draws a ${game.id === "k3" ? "roll" : "result"} that hits it.`} The result is fixed when
                bets close.
              </p>
              <div className="flex flex-wrap gap-2">
                <Select value={pick} onValueChange={setPick} disabled={!betsOpen}>
                  <SelectTrigger className="w-56">
                    <SelectValue placeholder="Choose a result" />
                  </SelectTrigger>
                  <SelectContent>
                    {winnerChoices.map((option) => (
                      <SelectItem key={option.id} value={String(option.id)}>
                        <span className="capitalize">{optionLabel(game, option)}</span>
                        {option.times ? <span className="ml-2 text-muted-foreground">×{option.times}</span> : null}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button onClick={chooseWinner} disabled={pick === "" || !betsOpen} loading={saving}>
                  Set result
                </Button>
              </div>
              {picked[roundKey] && (
                <p className="mt-3 text-xs text-primary">
                  You set this round to <span className="font-semibold capitalize">{optionLabel(game, picked[roundKey])}</span>.
                </p>
              )}
            </div>
          ) : (
            <p className="self-center text-sm text-muted-foreground">This game&apos;s result is always drawn fairly.</p>
          )}
        </div>
      </Panel>

      <Panel
        title="Exposure"
        description={
          game.winGo
            ? "What the round would pay out if each number came up (number, colour and Big/Small bets together)."
            : "Stake and payout on each option bet so far."
        }
      >
        {exposure.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No bets yet.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
            {exposure.map(({ option, stake, payout }) => {
              const worst = Math.max(...exposure.map((entry) => entry.payout));
              return (
                <div
                  key={option.id}
                  className={cn("rounded-lg border px-3 py-2.5", payout > 0 && payout === worst ? "border-destructive/40 bg-destructive/5" : "bg-secondary/30")}
                >
                  <p className="text-sm font-semibold capitalize">{optionLabel(game, option)}</p>
                  <p className="text-xs text-muted-foreground">Staked {formatINR(stake)}</p>
                  <p className="text-xs">
                    Pays <span className="font-semibold tabular-nums">{formatINR(payout)}</span>
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      <Panel title="Bets in this round" description={total > bets.length ? `Latest ${bets.length} of ${total}.` : undefined}>
        <DataTable
          rows={bets}
          empty="No bets yet"
          columns={[
            {
              key: "player",
              header: "Player",
              cell: (row) => <PlayerCell name={row.UserDetails?.name} mobile={row.UserDetails?.mobile} />,
            },
            {
              key: "pick",
              header: "Pick",
              cell: (row) => (
                <span className="capitalize">
                  {optionLabel(game, row.result)}
                  {pickDetail(row) && <span className="ml-1 text-muted-foreground">({pickDetail(row)})</span>}
                  {Array.isArray(row.choose_option_id) && <span className="text-muted-foreground">{row.choose_option_id.join(", ")}</span>}
                </span>
              ),
            },
            {
              key: "stake",
              header: "Stake",
              className: "text-right tabular-nums",
              cell: (row) => formatINR(paidIn(row)),
            },
            {
              key: "pays",
              header: "Pays if it wins",
              className: "text-right tabular-nums text-muted-foreground",
              cell: (row) => formatINR(row.winning_amount ?? row.potential_winning_amount ?? paidIn(row) * (row.result?.times ?? 0)),
            },
            {
              key: "time",
              header: "Placed",
              className: "text-muted-foreground",
              cell: (row) => formatTime(row.createdAt),
            },
          ]}
        />
      </Panel>
    </div>
  );
}
