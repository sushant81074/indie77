const { withLock } = require("../../../core/keyed-lock");
const { broadcast } = require("../../../core/realtime");
const Game = require("../../../models/game.model");

const DUPLICATE_KEY = 11000;
const timers = new Map();

// A switched-off game voids its open round: no more bets on it.
const activeRoomFilter = (now = Date.now()) => ({ room_start_time: { $lte: now }, room_close_time: { $gte: now }, voided: { $ne: true } });

/**
 * Broadcasts `{ secondDetail, betPlaceStatus, roomClosed }` every second
 * until the room closes, on `event` in the game's namespace.
 */
const startCountdown = (timerKey, namespace, event, room) => {
  clearInterval(timers.get(timerKey));
  const tick = () => {
    const now = Date.now();
    const secondsLeft = Math.ceil((room.room_close_time - now) / 1000);
    if (secondsLeft <= 0) {
      clearInterval(timers.get(timerKey));
      timers.delete(timerKey);
      broadcast(namespace, event, { secondDetail: 0, betPlaceStatus: false, roomClosed: true });
      return;
    }
    broadcast(namespace, event, { secondDetail: secondsLeft, betPlaceStatus: now < room.room_bet_close_time, roomClosed: false });
  };
  timers.set(timerKey, setInterval(tick, 1000));
};

/**
 * Rounds run back to back: the round keeper job (jobs/round-keeper.job.js)
 * calls `keepOpen` every second, which opens the next round (numbered after
 * the last) as soon as the current one closes, whether or not anyone is
 * playing. A request finding no open round opens one too. The process that
 * opens a round broadcasts its countdown.
 *
 * config:
 *   key        unique name, used for the per-game creation lock
 *   namespace  realtime namespace for the countdown (none: no countdown)
 *   slug       Game.game_slug holding the round timings
 *   Room       round model
 *   defaults   timing fallbacks: { room_timimer, bet_close_timer, display_result_timer? }
 *   typed      rounds are per `room_type` (Win Go, K3, 5D): the setting is
 *              looked up by game_type and the event is `roomTimmer<type>`
 *   build      optional async (roomType, setting, now) => extra room fields
 */
const roundCycle = ({ key, namespace, slug, Room, defaults, typed = false, build }) => {
  const typeFilter = (roomType) => (typed ? { room_type: roomType } : {});

  const findActive = (roomType) => Room.findOne({ ...activeRoomFilter(), ...typeFilter(roomType) });

  const openNext = async (roomType) => {
    const gameFilter = { game_slug: slug, game_status: true, ...(typed ? { game_type: roomType } : {}) };
    const game = await Game.findOne(gameFilter).select("setting -_id");
    if (!game) return null;

    const setting = { ...defaults, ...(game.setting ?? {}) };
    const last = await Room.findOne(typeFilter(roomType), {}, { sort: { createdAt: -1 } });
    if (last && !last.room_status) await Room.updateOne({ _id: last._id }, { $set: { room_status: true } });

    const now = Date.now();
    const fields = {
      room_id: (last ? last.room_id : 100000) + 1,
      room_start_time: now,
      room_close_time: now + setting.room_timimer * 1000,
      room_bet_close_time: now + setting.bet_close_timer * 1000,
      room_status: false,
      ...(typed ? { room_type: roomType } : {}),
      ...(setting.display_result_timer != null && defaults.display_result_timer != null
        ? { result_display_time: now + setting.display_result_timer * 1000 }
        : {}),
      ...(build ? await build(roomType, setting, now) : {}),
    };

    try {
      const room = await Room.create(fields);
      if (namespace) startCountdown(timerKey(roomType), namespace, eventFor(roomType), room);
      return room;
    } catch (error) {
      // Another server instance opened this round first.
      if (error.code === DUPLICATE_KEY) return findActive(roomType);
      throw error;
    }
  };

  const timerKey = (roomType) => `${key}:${roomType ?? ""}`;
  const eventFor = (roomType) => (typed ? `roomTimmer${roomType}` : "roomTimmer");

  /**
   * The open round, creating it when none is open; null when the game is
   * disabled. A round opened before a restart gets its countdown back.
   */
  const currentRoom = (roomType) =>
    withLock(`room:${key}:${roomType ?? ""}`, async () => {
      const active = await findActive(roomType);
      if (!active) return openNext(roomType);
      if (namespace && !timers.has(timerKey(roomType))) startCountdown(timerKey(roomType), namespace, eventFor(roomType), active);
      return active;
    });

  // When each room type next needs looking at: its round's close time, or a
  // few seconds later for a disabled game.
  const nextCheck = new Map();
  const DISABLED_RECHECK_MS = 5000;

  /** Makes sure `roomType` (or the game, untyped) has an open round. */
  const keepOpen = async (roomType) => {
    const k = timerKey(roomType);
    if (Date.now() < (nextCheck.get(k) ?? 0)) return;
    const room = await currentRoom(roomType);
    nextCheck.set(k, room ? room.room_close_time + 1 : Date.now() + DISABLED_RECHECK_MS);
  };

  return { currentRoom, findActive, keepOpen, slug, typed };
};

const formattedTimes = (room) => ({
  formatted_start_date: new Date(room.room_start_time).toLocaleString(),
  formatted_close_date: new Date(room.room_close_time).toLocaleString(),
  formatted_bet_close_date: new Date(room.room_bet_close_time).toLocaleString(),
});

module.exports = { roundCycle, formattedTimes, activeRoomFilter };
