const BoardMatch = require("../../../../models/games/board/match.model");
const { BoardError, START_MS, createMatchEngine } = require("../match-engine");
const { poolOutcome } = require("../cardgame.engine");
const { newSeed } = require("./seeded");

// Same-deal contests for the single-player games (Klondike, FreeCell,
// Spider, Twin Tiles), on the shared match engine: a table fills (or, when
// the wait runs out, starts with at least two), everyone pays the entry and
// gets exactly the same deal, and all play at once against the contest's
// clock. Each player's board is their own (match.cs.runs[seat]), changed
// only by their own moves, checked by the game's rules on the server.
//
// A run ends when the player clears it, gets stuck (Twin Tiles), or says so.
// The contest ends when every player still in has ended their run, or when
// the time is up (runs are scored as they stand). Places go by score; tied
// scores share the prizes of the places they cover. A player who leaves
// forfeits: they place last; if one player is left, they win.
//
// Rules contract: newRun(seed, variant) → a run; act(run, action, {
// secondsLeft }) → the next run (rule errors marked `rule`); viewOf(run) →
// what the player sees; parse(body) → the action; VARIANTS.
const createSoloGame = (def) => {
  const { KEY, GAME, rules } = def;
  const variants = Object.keys(rules.VARIANTS);
  const scoresOf = (m) => (m.cs?.runs ?? []).map((r) => r.score ?? 0).concat(Array(Math.max(0, m.players.length - (m.cs?.runs?.length ?? 0))).fill(0));

  const engine = createMatchEngine({
    KEY,
    GAME,
    label: def.label,
    tables: def.tables,
    // A table that doesn't fill starts with two or more when the wait runs out.
    minPlayers: 2,
    fromTable: (table) => ({ variant: variants.includes(table.variant) ? table.variant : variants[0], money: "pool" }),
    startSet: (match) => {
      const seed = newSeed();
      const run = { ...rules.newRun(seed, match.variant ?? variants[0]), v: 0 };
      // No turns: the contest's own clock (ends_at) is all there is.
      return { cs: { seed, runs: Array.from({ length: match.seats }, () => structuredClone(run)) }, turn_ends_at: null };
    },
    turnSet: {},
    viewPlayer: (p, m) => {
      const run = m.cs?.runs?.[m.players.indexOf(p)];
      return { total: p.total ?? run?.score ?? 0, done: Boolean(run?.done), won_run: Boolean(run?.won) };
    },
    viewMatch: (m) => ({ variant: m.variant, variant_name: rules.VARIANTS[m.variant]?.name, money: "pool", scores: m.cs ? scoresOf(m) : [] }),
    viewSeat: (m, seat) => (m.cs?.runs?.[seat] ? { run: rules.viewOf(m.cs.runs[seat]) } : {}),
    rankStill: (a, b) => (b.total ?? 0) - (a.total ?? 0),
    // There are no turns to time out.
    autoPlay: async (m) => m,
    alwaysAuto: () => true,
    outcome: (m, players) => poolOutcome(m, players, scoresOf(m)),
  });

  /** Whether every player still in has ended their run. */
  const allDone = (m) => m.players.every((p, seat) => p.state !== "active" || m.cs.runs[seat]?.done);

  /** A player's move on their own board. */
  const move = async (matchId, userId, body = {}) => {
    let action;
    try {
      action = rules.parse(body);
    } catch (error) {
      if (error.rule) throw new BoardError(error.message);
      throw error;
    }
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const m = await BoardMatch.findOne({ _id: matchId, game: GAME, "players.user": userId }).lean().catch(() => null);
      if (!m) throw new BoardError("Match not found.", "NOT_FOUND");
      if (m.status !== "playing") throw new BoardError(m.status === "waiting" ? "The contest hasn't started yet." : "This contest is over.");
      const now = Date.now();
      if (now < new Date(m.started_at).getTime() + START_MS - 500) throw new BoardError("The contest is about to start.");
      if (now >= new Date(m.ends_at).getTime()) throw new BoardError("Time is up.");
      const seat = m.players.findIndex((p) => String(p.user) === String(userId));
      if (m.players[seat].state !== "active") throw new BoardError("You're out of this contest.");
      const run = m.cs.runs[seat];
      if (run.done) throw new BoardError("Your game is over: waiting for the others.");
      let next;
      try {
        next = rules.act(run, action, { secondsLeft: (new Date(m.ends_at).getTime() - now) / 1000 });
      } catch (error) {
        if (error.rule) throw new BoardError(error.message);
        throw error;
      }
      next.v = (run.v ?? 0) + 1;
      const updated = await BoardMatch.findOneAndUpdate({ _id: m._id, status: "playing", [`cs.runs.${seat}.v`]: run.v ?? 0 }, { $set: { [`cs.runs.${seat}`]: next } }, { new: true }).lean();
      if (!updated) continue;
      if (allDone(updated)) return engine.settle(updated, "finished");
      engine.emit(updated);
      return updated;
    }
    throw new BoardError("Please try again.");
  };

  /** After a player leaves: the contest may now be over for everyone still in. */
  const leave = async (matchId, userId) => {
    const m = await engine.leave(matchId, userId);
    if (m?.status === "playing" && m.cs && allDone(m)) return engine.settle(m, "finished");
    return m;
  };

  return { ...engine, leave, move, rules, VARIANTS: variants, VARIANT_NAMES: Object.fromEntries(Object.entries(rules.VARIANTS).map(([k, v]) => [k, v.name])), SEATS: def.seats ?? [2, 3, 4, 5, 6] };
};

const contest = (t) => ({ turn_seconds: 60, max_missed: 3, wait_seconds: 90, ...t });
const GAMES = Object.fromEntries(
  [
    {
      KEY: "klondike",
      GAME: "klondike",
      label: "Klondike Solitaire",
      rules: require("./klondike.rules"),
      tables: [
        { name: "Draw one · head to head ₹10", seats: 2, entry: 10, prizes: [1], variant: "draw1", match_minutes: 8, sort: 1 },
        { name: "Draw one · four players ₹20", seats: 4, entry: 20, prizes: [0.7, 0.3], variant: "draw1", match_minutes: 8, sort: 2 },
        { name: "Draw three · head to head ₹50", seats: 2, entry: 50, prizes: [1], variant: "draw3", match_minutes: 10, sort: 3 },
      ].map(contest),
    },
    {
      KEY: "freecell",
      GAME: "freecell",
      label: "FreeCell",
      rules: require("./freecell.rules"),
      tables: [
        { name: "Head to head ₹10", seats: 2, entry: 10, prizes: [1], match_minutes: 8, sort: 1 },
        { name: "Four players ₹20", seats: 4, entry: 20, prizes: [0.7, 0.3], match_minutes: 10, sort: 2 },
        { name: "Head to head ₹100", seats: 2, entry: 100, prizes: [1], match_minutes: 10, sort: 3 },
      ].map(contest),
    },
    {
      KEY: "spider",
      GAME: "spider",
      label: "Spider Solitaire",
      rules: require("./spider.rules"),
      tables: [
        { name: "One suit · head to head ₹10", seats: 2, entry: 10, prizes: [1], variant: "onesuit", match_minutes: 10, sort: 1 },
        { name: "One suit · four players ₹20", seats: 4, entry: 20, prizes: [0.7, 0.3], variant: "onesuit", match_minutes: 10, sort: 2 },
        { name: "Two suits · head to head ₹50", seats: 2, entry: 50, prizes: [1], variant: "twosuits", match_minutes: 15, sort: 3 },
      ].map(contest),
    },
    {
      KEY: "twintiles",
      GAME: "twintiles",
      label: "Twin Tiles",
      rules: require("./merge.rules"),
      tables: [
        { name: "Sprint · head to head ₹10", seats: 2, entry: 10, prizes: [1], match_minutes: 3, sort: 1 },
        { name: "Sprint · four players ₹20", seats: 4, entry: 20, prizes: [0.7, 0.3], match_minutes: 4, sort: 2 },
        { name: "Marathon · head to head ₹50", seats: 2, entry: 50, prizes: [1], match_minutes: 8, sort: 3 },
      ].map(contest),
    },
  ].map((d) => [d.GAME, createSoloGame(d)])
);

module.exports = { createSoloGame, GAMES };
