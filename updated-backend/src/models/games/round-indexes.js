/**
 * Indexes every round-game room collection needs. Rounds open back to back
 * all day whether or not anyone plays, so these collections only grow; without
 * these indexes the per-second results job and the round keeper scan the whole
 * round history on every query.
 *
 *   dueField  the time the results job compares with now: room_bet_close_time,
 *             result_display_time (Car / Zoo Roulette) or room_close_time (Number)
 *   typed     rounds are per room_type (Win Go, K3, 5D)
 *   winnerArray  winner_option is an array, unsettled while empty (K3, 5D)
 *   cycle     false for games outside the round keeper (Number)
 */
const addRoundIndexes = (schema, { dueField = "room_bet_close_time", typed = false, winnerArray = false, cycle = true } = {}) => {
  // Results job: the unsettled rounds whose time has passed.
  schema.index({ [winnerArray ? "winner_option.0" : "winner_option"]: 1, [dueField]: 1 });
  if (!cycle) return schema;
  // Round keeper: the open round (room_close_time >= now) and the latest one.
  schema.index(typed ? { room_type: 1, room_close_time: 1 } : { room_close_time: 1 });
  schema.index(typed ? { room_type: 1, createdAt: -1 } : { createdAt: -1 });
  return schema;
};

module.exports = { addRoundIndexes };
