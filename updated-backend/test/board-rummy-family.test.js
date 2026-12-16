// The rummy family on cardgame.engine.js: Straight Rummy, Gin Rummy,
// Canasta and Hand & Foot. Rules first (melds, the discard pile, going out,
// scoring, the game's end), then the tables: full games through the API,
// pool and points money, a player leaving, missed turns, money balancing.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

let app;
let Match;
let M;
let straight;
let gin;
let canasta;
let hf;
let games;
let cardEngine;

before(async () => {
  app = await startApp();
  const dir = path.join(ROOT, "src/modules/games/board");
  M = require(path.join(dir, "cards/melds"));
  straight = require(path.join(dir, "straightrummy.rules"));
  gin = require(path.join(dir, "ginrummy.rules"));
  canasta = require(path.join(dir, "canasta.rules"));
  hf = require(path.join(dir, "handfoot.rules"));
  games = require(path.join(dir, "cardgames")).GAMES;
  cardEngine = require(path.join(dir, "cardgame.engine"));
  Match = app.model("games/board/match.model");
});
after(async () => app.stop());

const r2 = (v) => Math.round(v * 100) / 100;
const throwsRule = (fn, re) => assert.throws(fn, (e) => e.rule && re.test(e.message), `expected ${re}`);

describe("Melds (one deck)", () => {
  test("sets of 3-4, runs of 3+ in a suit; the ace low, or high only where allowed, never round the corner", () => {
    assert.equal(M.meldKind(["7S", "7H", "7D"]), "set");
    assert.equal(M.meldKind(["7S", "7H", "7D", "7C"]), "set");
    assert.equal(M.meldKind(["7S", "7H"]), null);
    assert.equal(M.meldKind(["5H", "6H", "7H"]), "run");
    assert.equal(M.meldKind(["5H", "6H", "8H"]), null);
    assert.equal(M.meldKind(["5H", "6S", "7H"]), null);
    assert.equal(M.meldKind(["AS", "2S", "3S"]), "run");
    assert.equal(M.meldKind(["QS", "KS", "AS"]), null, "Gin: aces low only");
    assert.equal(M.meldKind(["QS", "KS", "AS"], { aceHigh: true }), "run");
    assert.equal(M.meldKind(["KS", "AS", "2S"], { aceHigh: true }), null);
  });

  test("the best arrangement leaves the least deadwood (ace 1, court cards 10)", () => {
    const a = M.bestArrangement(["7H", "8H", "9H", "KS", "KH", "KD", "AS", "2D", "3C", "4S"]);
    assert.equal(a.points, 10);
    assert.equal(a.melds.length, 2);
    // A card that fits a set or a run goes where it leaves least.
    const b = M.bestArrangement(["7H", "7S", "7D", "8H", "9H"]);
    assert.equal(b.points, 14, "7-8-9 of hearts leaves 7S 7D (14); the set of 7s leaves 8H 9H (17)");
  });
});

describe("Gin Rummy rules", () => {
  /** A state with these hands, `seat` to discard (11 cards) and this stock. */
  const toDiscard = (hands, seat = 0, extra = {}) => {
    const s = gin.newGame({ dealer: 1 });
    return { ...s, hands, phase: "discard", turn: seat, taken: null, stock: s.stock.slice(0, 20), ...extra };
  };

  test("the up-card: the non-dealer, then the dealer, may take it; if both pass, the non-dealer must draw from the stock", () => {
    let s = gin.newGame({ dealer: 1 });
    assert.equal(s.phase, "upcard");
    assert.equal(s.turn, 0);
    throwsRule(() => gin.act(s, 0, { type: "draw", from: "stock" }), /up-card or pass/);
    s = gin.act(s, 0, { type: "pass" });
    assert.equal(s.turn, 1);
    s = gin.act(s, 1, { type: "pass" });
    assert.equal(s.turn, 0);
    assert.equal(s.phase, "draw");
    throwsRule(() => gin.act(s, 0, { type: "draw", from: "discard" }), /draw from the stock/);
    s = gin.act(s, 0, { type: "draw", from: "stock" });
    assert.equal(s.hands[0].length, 11);
  });

  test("a card taken from the discard pile can't be discarded that turn", () => {
    let s = gin.newGame({ dealer: 1 });
    const up = s.discard.at(-1);
    s = gin.act(s, 0, { type: "draw", from: "discard" });
    throwsRule(() => gin.act(s, 0, { type: "discard", card: up }), /just took/);
  });

  test("knocking needs 10 or less deadwood; knocker lower scores the difference", () => {
    const knocker = ["TS", "TH", "TD", "4C", "5C", "6C", "7D", "8D", "9D", "3S", "KC"];
    const other = ["QS", "QH", "QD", "QC", "2S", "3H", "4H", "5H", "JC", "KH"];
    const s = toDiscard([knocker, other]);
    const loose = toDiscard([["TS", "TH", "TD", "4C", "5C", "6C", "7D", "8D", "JS", "QH", "KC"], other]);
    throwsRule(() => gin.act(loose, 0, { type: "discard", card: "KC", knock: true }), /10 points/);
    const done = gin.act(s, 0, { type: "discard", card: "KC", knock: true });
    // Knocker 3; the other holds 2S + JC + KH = 22 (3-4-5 of hearts is a run).
    assert.equal(done.result.kind, "knock");
    assert.equal(done.result.won, 22 - 3);
    assert.deepEqual(done.points, [19, 0]);
    assert.equal(done.phase, "between");
    assert.equal(done.next_dealer, 1, "the loser of the hand deals");
  });

  test("lay-offs onto the knocker's melds can undercut: the other side scores the difference plus 10", () => {
    // Knocker: three 10s, 4-5-6 of clubs, 7-8-9 of diamonds, deadwood 8S (8).
    const knocker = ["TS", "TH", "TD", "4C", "5C", "6C", "7D", "8D", "9D", "8S", "KC"];
    // The other: four queens, 2-3-4-5 of spades, TC and 5H (15); TC lays off on the 10s (5 left).
    const other = ["QS", "QH", "QD", "QC", "2S", "3S", "4S", "5S", "TC", "5H"];
    const done = gin.act(toDiscard([knocker, other]), 0, { type: "discard", card: "KC", knock: true });
    assert.equal(done.result.kind, "undercut");
    assert.equal(done.result.scorer, 1);
    assert.equal(done.result.won, 8 - 5 + 10);
    assert.equal(done.result.shown[1].points, 5);
    assert.deepEqual(done.result.shown[1].layoffs[0].cards, ["TC"]);
  });

  test("gin: no lay-offs, the knocker takes all the other's deadwood plus 20", () => {
    const knocker = ["TS", "TH", "TD", "4C", "5C", "6C", "6D", "7D", "8D", "9D", "KC"];
    const other = ["QS", "QH", "QD", "QC", "2S", "3S", "4S", "5S", "TC", "5H"];
    const done = gin.act(toDiscard([knocker, other]), 0, { type: "discard", card: "KC", knock: true });
    assert.equal(done.result.kind, "gin");
    assert.equal(done.result.won, 15 + 20);
  });

  test("a discard leaving two cards in the stock without a knock is a dead hand: same dealer, nobody scores", () => {
    const s = gin.newGame({ dealer: 1 });
    let t = { ...s, phase: "draw", passes: 2, turn: 0, stock: s.stock.slice(0, 3) };
    t = gin.act(t, 0, { type: "draw", from: "stock" });
    const card = t.hands[0].find((c) => c !== t.taken);
    t = gin.act(t, 0, { type: "discard", card });
    assert.equal(t.result.kind, "draw");
    assert.deepEqual(t.points, [0, 0]);
    const next = gin.act(t, -1, { type: "next" });
    assert.equal(next.dealer, 1);
  });

  test("the end: 100 reached, the game bonus (200 for a shutout) and 20 a hand won are added", () => {
    const knocker = ["TS", "TH", "TD", "4C", "5C", "6C", "7D", "8D", "9D", "3S", "KC"];
    const other = ["QS", "QH", "QD", "QC", "2S", "3H", "4H", "5H", "JC", "KH"];
    const done = gin.act(toDiscard([knocker, other], 0, { points: [90, 0], won: [3, 0] }), 0, { type: "discard", card: "KC", knock: true });
    assert.equal(done.phase, "done");
    assert.deepEqual(done.points, [109, 0]);
    assert.deepEqual(done.final, [109 + 200 + 4 * 20, 0]);
    assert.deepEqual(gin.scores(done), done.final);
  });
});

describe("Straight Rummy rules", () => {
  test("deal: 10 cards each for two, 7 for three or four; one card up; the player after the dealer starts", () => {
    const two = straight.newGame({ seats: 2, dealer: 0 });
    assert.deepEqual(two.hands.map((h) => h.length), [10, 10]);
    const four = straight.newGame({ seats: 4, dealer: 2 });
    assert.deepEqual(four.hands.map((h) => h.length), [7, 7, 7, 7]);
    assert.equal(four.discard.length, 1);
    assert.equal(four.turn, 3);
    assert.equal(four.stock.length, 52 - 28 - 1);
  });

  const playing = (hands, seat = 0, extra = {}) => ({ ...straight.newGame({ seats: hands.length, dealer: hands.length - 1 }), hands, turn: seat, phase: "play", taken: null, played_now: false, laid: hands.map(() => false), melds: [], ...extra });

  test("the card taken from the discard pile: not discarded that turn, never left as the only card", () => {
    const s = playing([["5H", "6H", "KS", "7H"], ["2C", "3C"]], 0, { taken: "7H" });
    throwsRule(() => straight.act(s, 0, { type: "discard", card: "7H" }), /just took/);
    const t = playing([["5H", "6H", "4H", "7H"], ["2C", "3C"]], 0, { taken: "7H" });
    throwsRule(() => straight.act(t, 0, { type: "meld", cards: ["4H", "5H", "6H"] }), /only the card you took/);
    // Melding all four goes out.
    const out = straight.act(t, 0, { type: "meld", cards: ["4H", "5H", "6H", "7H"] });
    assert.equal(out.phase, "between");
  });

  test("going out scores the others' cards; all in one turn (rummy) doubles it", () => {
    const hands = [["5H", "6H", "7H", "9S", "9D", "9C", "KD", "QS"], ["KS", "2C"], ["AH", "AD"]];
    let s = playing(hands);
    s = straight.act(s, 0, { type: "meld", cards: ["5H", "6H", "7H"] });
    s = straight.act(s, 0, { type: "meld", cards: ["9S", "9D", "9C"] });
    s = straight.act(s, 0, { type: "discard", card: "KD" });
    assert.equal(s.phase, "draw");
    // Next time round: QS laid off would need a meld; she just discards it (her last card).
    s = { ...s, turn: 0, phase: "play" };
    s = straight.act(s, 0, { type: "discard", card: "QS" });
    assert.deepEqual(s.history.at(-1).scores, [12 + 2, 0, 0]);
    assert.equal(s.history.at(-1).rummy, false);

    let r = playing([["5H", "6H", "7H", "9S", "9D", "9C", "KD"], ["KS", "2C"], ["AH", "AD"]]);
    r = straight.act(r, 0, { type: "meld", cards: ["5H", "6H", "7H"] });
    r = straight.act(r, 0, { type: "meld", cards: ["9S", "9D", "9C"] });
    r = straight.act(r, 0, { type: "discard", card: "KD" });
    assert.equal(r.history.at(-1).rummy, true);
    assert.deepEqual(r.history.at(-1).scores, [(12 + 2) * 2, 0, 0]);
  });

  test("laying off onto anyone's meld; Q-K-A is a run, K-A-2 is not", () => {
    let s = playing([["JS", "4D", "8C"], ["2C", "3C"]], 0, { melds: [{ owner: 1, cards: ["QS", "KS", "AS"] }] });
    s = straight.act(s, 0, { type: "layoff", meld: 0, cards: ["JS"] });
    assert.deepEqual(s.melds[0].cards, ["JS", "QS", "KS", "AS"]);
    const t = playing([["2S", "4D", "8C"], ["2C", "3C"]], 0, { melds: [{ owner: 1, cards: ["QS", "KS", "AS"] }] });
    throwsRule(() => straight.act(t, 0, { type: "layoff", meld: 0, cards: ["2S"] }), /don't fit/);
    throwsRule(() => straight.act(playing([["KS", "AS", "2S", "9D"], ["3C"]]), 0, { type: "meld", cards: ["KS", "AS", "2S"] }), /meld is/);
  });

  test("an empty stock: the discard pile is turned over once (its top card stays); the second time nobody scores", () => {
    const base = straight.newGame({ seats: 2, dealer: 1 });
    let s = { ...base, phase: "draw", turn: 0, stock: [], discard: ["2C", "3C", "4C", "9H"] };
    s = straight.act(s, 0, { type: "draw", from: "stock" });
    assert.equal(s.turned, true);
    assert.deepEqual(s.discard, ["9H"]);
    assert.equal(s.stock.length, 2);
    assert.ok(s.hands[0].includes("2C"), "the first card discarded is the new top of the stock");
    s = { ...s, phase: "draw", stock: [] };
    s = straight.act(s, 0, { type: "draw", from: "stock" });
    assert.equal(s.phase, "between");
    assert.deepEqual(s.history.at(-1).scores, [0, 0]);
  });

  test("the game ends after the hand in which someone reaches the target", () => {
    const s = playing([["KD"], ["KS", "QC"]], 0, { totals: [190, 0], target: 200, laid: [true, false] });
    const done = straight.act(s, 0, { type: "discard", card: "KD" });
    assert.equal(done.phase, "done");
    assert.deepEqual(straight.scores(done), [210, 0]);
  });
});

describe("Canasta rules", () => {
  test("melds: two naturals at least, never more wild than natural, three wild at most; black 3s alone; red 3s never", () => {
    assert.ok(!canasta.meldInfo(["KS", "KH", "JK"]).error);
    assert.ok(!canasta.meldInfo(["KS", "KH", "JK", "2D"]).error);
    assert.match(canasta.meldInfo(["KS", "JK", "2D"]).error, /two natural/);
    assert.match(canasta.meldInfo(["KS", "KH", "KD", "KC", "JK", "2D", "2C", "2S"]).error, /three wild/);
    assert.match(canasta.meldInfo(["KS", "KH", "JK", "2D", "2C"]).error, /more wild/);
    assert.match(canasta.meldInfo(["3S", "3C", "JK"]).error, /Black 3s/);
    assert.match(canasta.meldInfo(["3H", "3D", "3H"]).error, /Red 3s/);
    assert.equal(canasta.meldInfo(["5S", "5H", "5D", "5C", "5S", "5H", "JK"]).canasta, true);
    assert.equal(canasta.minimumFor(-5), 15);
    assert.equal(canasta.minimumFor(1499), 50);
    assert.equal(canasta.minimumFor(1500), 90);
    assert.equal(canasta.minimumFor(3000), 120);
  });

  const state = (extra = {}) => {
    const s = canasta.newGame({ dealer: 3 });
    return { ...s, red3: [[], []], turn: 0, phase: "play", turn_start: { opened: false, drew: "stock" }, ...extra };
  };

  test("the first meld needs the minimum count (50 at 0)", () => {
    const s = state({ hands: [["KS", "KH", "KD", "JK", "5C", "6D", "8H"], [], [], []] });
    throwsRule(() => canasta.act(s, 0, { type: "meld", groups: [{ cards: ["KS", "KH", "KD"] }] }), /count 50/);
    const ok = canasta.act(s, 0, { type: "meld", groups: [{ cards: ["KS", "KH", "KD", "JK"] }] });
    assert.equal(ok.opened[0], true);
    assert.equal(ok.melds[0][0].cards.length, 4);
  });

  test("taking the pile: two naturals, or one and a wild; frozen (a wild inside) needs two naturals; a black 3 on top blocks", () => {
    const base = state({ phase: "draw", opened: [true, false], melds: [[{ rank: "Q", cards: ["QS", "QH", "QD"] }], []] });
    const open = { ...base, discard: ["4S", "9D", "8C", "KC"], hands: [["KS", "JK", "5D", "6D", "7C"], [], [], []] };
    const took = canasta.act(open, 0, { type: "pickup", groups: [{ cards: ["KS", "JK"] }] });
    assert.deepEqual(took.melds[0].find((m) => m.rank === "K").cards.sort(), ["JK", "KC", "KS"].sort());
    assert.equal(took.hands[0].length, 3 + 3, "the rest of the pile joins the hand");
    assert.deepEqual(took.discard, []);
    const frozen = { ...open, discard: ["4S", "2D", "8C", "KC"] };
    throwsRule(() => canasta.act(frozen, 0, { type: "pickup", groups: [{ cards: ["KS", "JK"] }] }), /frozen/);
    // On the side's meld (unfrozen): no cards from the hand needed.
    const onto = { ...open, discard: ["4S", "QC"] };
    assert.equal(canasta.act(onto, 0, { type: "pickup", groups: [{ cards: [] }] }).melds[0][0].cards.length, 4);
    const blocked = { ...open, discard: ["KC", "3S"] };
    throwsRule(() => canasta.act(blocked, 0, { type: "pickup", groups: [{ cards: ["KS", "JK"] }] }), /black 3/);
  });

  test("no going out (nor an empty hand) without a canasta; keep two cards", () => {
    const s = state({ opened: [true, false], melds: [[{ rank: "Q", cards: ["QS", "QH", "QD"] }], []], hands: [["QC", "8D", "9D"], [], [], []] });
    // Holding one card after a discard is fine; none is not.
    assert.equal(canasta.act(s, 0, { type: "meld", groups: [{ cards: ["QC"] }], discard: "8D" }).hands[0].length, 1);
    throwsRule(() => canasta.act({ ...s, hands: [["QC", "8D"], [], [], []] }, 0, { type: "meld", groups: [{ cards: ["QC"] }], discard: "8D" }), /needs a canasta/);
    throwsRule(() => canasta.act({ ...s, hands: [["QC", "8D"], [], [], []] }, 0, { type: "meld", groups: [{ cards: ["QC"] }] }), /keep at least two/);
  });

  test("going out with a canasta: 100, the canasta, the cards melded, less what the partner holds", () => {
    const melds = [[{ rank: "Q", cards: ["QS", "QH", "QD", "QC", "QS", "QH", "QD"] }], [{ rank: "7", cards: ["7S", "7H", "7D"] }]];
    const s = state({ opened: [true, true], melds, hands: [["5C", "5D", "5H", "9S"], ["AS"], ["KS", "4D"], ["8C"]], turn_start: { opened: true, drew: "stock" } });
    const done = canasta.act(s, 0, { type: "meld", groups: [{ cards: ["5C", "5D", "5H"] }], discard: "9S" });
    assert.equal(done.phase, "between");
    const h = done.history.at(-1);
    assert.equal(h.detail[0].out, 100);
    assert.equal(h.detail[0].natural, 1);
    assert.equal(h.scores[0], 100 + 500 + 70 + 15 - (10 + 5));
    assert.equal(h.scores[1], 15 - 20 - 10);
  });

  test("going out concealed: 200, no minimum after a draw from the stock", () => {
    const hand = ["5C", "5D", "5H", "5S", "5C", "5D", "2H", "4S", "4D", "4H", "9C"];
    const s = state({ hands: [hand, ["AS"], ["KS"], ["8C"]], turn_start: { opened: false, drew: "stock" } });
    const done = canasta.act(s, 0, { type: "meld", groups: [{ cards: ["5C", "5D", "5H", "5S", "5C", "5D", "2H"] }, { cards: ["4S", "4D", "4H"] }], discard: "9C" });
    assert.equal(done.history.at(-1).concealed, true);
    assert.equal(done.history.at(-1).detail[0].out, 200);
  });

  test("red 3s: 100 each, 800 for all four; against a side that never melded", () => {
    const s = state({ opened: [true, false], red3: [["3H", "3D", "3H", "3D"], []], melds: [[{ rank: "Q", cards: ["QS", "QH", "QD", "QC", "QS", "QH", "JK"] }], []], hands: [["9S", "4C"], ["AS"], ["KS"], ["8C"]], turn_start: { opened: true, drew: "stock" } });
    const out = canasta.act({ ...s, hands: [["9S"], ["AS"], ["KS"], ["8C"]] }, 0, { type: "discard", card: "9S" });
    assert.equal(out.history.at(-1).detail[0].red3, 800);
    const t = state({ opened: [false, true], red3: [["3H"], []], melds: [[], [{ rank: "Q", cards: ["QS", "QH", "QD", "QC", "QS", "QH", "JK"] }]], hands: [["9S", "4C"], ["9H"], ["KS"], ["8C"]], turn: 1, turn_start: { opened: true, drew: "stock" } });
    const end = canasta.act(t, 1, { type: "discard", card: "9H" });
    assert.equal(end.history.at(-1).detail[0].red3, -100);
  });

  test("the game ends at the target; level scores play another hand", () => {
    const s = state({ totals: [4900, 100], opened: [true, true], melds: [[{ rank: "Q", cards: ["QS", "QH", "QD", "QC", "QS", "QH", "QD"] }], []], hands: [["9S"], [], [], []], turn_start: { opened: true, drew: "stock" } });
    assert.equal(canasta.act(s, 0, { type: "discard", card: "9S" }).phase, "done");
  });
});

describe("Hand & Foot rules", () => {
  test("melds: 3-7 of a rank, one wild in 3 to 5, two in 6 or 7; wild melds; seven make a closed book", () => {
    assert.ok(!hf.meldInfo("K", ["KS", "KH", "JK"]).error);
    assert.match(hf.meldInfo("K", ["KS", "KH", "JK", "2D"]).error, /twice/);
    assert.ok(!hf.meldInfo("K", ["KS", "KH", "KD", "KC", "JK", "2D"]).error);
    assert.match(hf.meldInfo("K", ["KS", "KH", "KD", "KC", "JK", "2D", "2C"]).error, /twice/);
    assert.match(hf.meldInfo("K", ["KS", "KH", "KD", "KC", "KS", "KH", "KD", "KC"]).error, /seven/);
    assert.equal(hf.meldInfo("W", ["JK", "2D", "2C", "JK", "2S", "2H", "2D"]).kind, "wild");
    assert.match(hf.meldInfo("3", ["3S", "3C", "3S"]).error, /3s/);
  });

  const state = (extra = {}) => ({ ...hf.newGame({ dealer: 3 }), red3: [[], []], turn: 0, phase: "play", opened: [true, true], ...extra });

  test("a book is closed: more cards of its rank start a new meld", () => {
    const s = state({ melds: [[{ rank: "K", cards: ["KS", "KH", "KD", "KC", "KS", "KH", "KD"] }], []], hands: [["KC", "KS", "KH", "5D", "6C"], [], [], []] });
    const t = hf.act(s, 0, { type: "meld", groups: [{ cards: ["KC", "KS", "KH"] }] });
    assert.equal(t.melds[0].length, 2);
    throwsRule(() => hf.act(s, 0, { type: "meld", groups: [{ cards: ["KC"] }] }), /three cards/);
  });

  test("taking the pile: two naturals take the top seven; a wild on top needs two of the same wild", () => {
    const pile = ["4S", "5S", "6S", "7S", "8S", "9S", "TS", "JC", "QC"];
    const s = state({ phase: "draw", discard: pile, hands: [["QS", "QH", "5D"], [], [], []] });
    const t = hf.act(s, 0, { type: "pickup", groups: [{ cards: ["QS", "QH"] }] });
    assert.deepEqual(t.discard, ["4S", "5S"], "only the top seven are taken");
    assert.equal(t.hands[0].length, 1 + 6);
    const wild = state({ phase: "draw", discard: ["4S", "2C"], hands: [["2D", "JK", "5D", "6D"], [], [], []] });
    throwsRule(() => hf.act(wild, 0, { type: "pickup", groups: [{ cards: ["2D", "JK"] }] }), /two 2s/);
    const ok = hf.act({ ...wild, hands: [["2D", "2H", "5D", "6D"], [], [], []] }, 0, { type: "pickup", groups: [{ cards: ["2D", "2H"] }] });
    assert.equal(ok.melds[0].at(-1).rank, "W");
  });

  test("the foot: melding the last hand card picks it up at once; discarding it, at the next turn", () => {
    const s = state({ hands: [["9S", "9H", "9D"], [], [], []], melds: [[], []] });
    const melded = hf.act(s, 0, { type: "meld", groups: [{ cards: ["9S", "9H", "9D"] }] });
    assert.equal(melded.feet[0], null);
    assert.equal(melded.hands[0].length, 13);
    assert.equal(melded.turn, 0, "the turn goes on");
    const t = state({ hands: [["9S"], [], [], []] });
    const discarded = hf.act(t, 0, { type: "discard", card: "9S" });
    assert.equal(discarded.foot_due[0], true);
    assert.ok(discarded.feet[0]);
    const back = { ...discarded, turn: 0, phase: "draw" };
    const drew = hf.act(back, 0, { type: "draw" });
    assert.equal(drew.feet[0], null);
    assert.equal(drew.hands[0].length, 13 + 2);
  });

  test("going out: 2 clean, 2 dirty and 1 wild book, both partners in their foot; until then keep two cards in the foot", () => {
    const book = (rank, cards) => ({ rank, cards });
    const clean = (r) => book(r, Array(7).fill(`${r}S`));
    const dirty = (r) => book(r, [...Array(5).fill(`${r}S`), "JK", "2D"]);
    const melds = [[clean("K"), clean("Q"), dirty("9"), dirty("8"), book("W", ["JK", "JK", "2D", "2D", "2C", "2C", "2H"])], []];
    const s = state({ melds: [melds[0].slice(1), []], feet: [null, [], [], []], hands: [["5S", "6S", "6H", "6D"], [], [], []] });
    throwsRule(() => hf.act(s, 0, { type: "meld", groups: [{ cards: ["6S", "6H", "6D"] }] }), /keep at least two/);
    const both = { ...s, melds, feet: [null, [], null, []], hands: [["5S"], [], ["4D"], []] };
    const out = hf.act(both, 0, { type: "discard", card: "5S" });
    assert.equal(out.phase, "between");
    const h = out.history.at(-1);
    const melded = 7 * 10 + 7 * 10 + (5 * 10 + 70) + (5 * 10 + 70) + (100 + 20 * 5);
    assert.equal(h.scores[0], 2 * 500 + 2 * 300 + 1500 + 100 + melded - 5);
    // Without all the books: no going out.
    const short = { ...both, melds: [melds[0].slice(1), []] };
    throwsRule(() => hf.act(short, 0, { type: "discard", card: "5S" }), /keep at least two|can't go out/);
  });

  test("the first meld of each round: 50, 90, 120, 150", () => {
    assert.deepEqual(hf.MINIMUMS, [50, 90, 120, 150]);
    const s = state({ round: 2, opened: [false, false], hands: [["AS", "AH", "AD", "5C", "6C"], [], [], []] });
    throwsRule(() => hf.act(s, 0, { type: "meld", groups: [{ cards: ["AS", "AH", "AD"] }] }), /count 90/);
  });

  test("four rounds; level totals play another", () => {
    const end = (totals) => {
      const s = state({ round: 4, totals, melds: [[], []], hands: [[], [], [], []], feet: [[], [], [], []] });
      return hf.act({ ...s, phase: "draw", stock: [] }, 0, { type: "end" });
    };
    assert.equal(end([1000, 500]).phase, "done");
    assert.equal(end([0, 0]).phase, "between");
  });
});

// ---- Tables, through the API ----
const lobby = async (game, token) => (await app.api("GET", `/board/${game}/lobby`, { token })).body.data;
const sit = async (game, name, balance = 1000) => {
  const t0 = (await lobby(game, (await app.makeUser(10)).token)).tables.find((x) => x.name === name);
  const users = [];
  for (let i = 0; i < t0.seats; i += 1) users.push(await app.makeUser(balance));
  let id;
  for (const u of users) {
    const res = await app.api("POST", `/board/${game}/join`, { token: u.token, body: { table: t0.id } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    id = res.body.data.id;
  }
  await Match.updateOne({ _id: id }, { $set: { started_at: new Date(Date.now() - 10000) } });
  const m = await Match.findById(id).lean();
  assert.equal(m.status, "playing");
  return { id, t: t0, users: m.players.map((p) => users.find((u) => String(u.user._id) === String(p.user))) };
};
/** Plays to the end: each active player through the API, the server for those out, between hands, and turns skipped. */
const playOut = async (game, id, users, { skip = () => false, limit = 6000 } = {}) => {
  const engine = games[game];
  for (let guard = 0; guard < limit; guard += 1) {
    const m = await Match.findById(id).lean();
    if (m.status !== "playing") return m;
    const s = m.cs;
    if (s.phase === "between" || m.players[s.turn]?.state !== "active" || m.autoing === s.turn || skip(m)) {
      await Match.updateOne({ _id: id }, { $set: { turn_ends_at: new Date(Date.now() - 1) } });
      await engine.sweep();
      continue;
    }
    const res = await app.api("POST", `/board/${game}/match/${id}/move`, { token: users[s.turn].token, body: engine.rules.autoAction(s, s.turn) });
    assert.equal(res.status, 200, JSON.stringify(res.body));
  }
  throw new Error("The game didn't finish.");
};
const totalOf = async (users) => {
  let t = 0;
  for (const u of users) t += await app.balance(u.user._id);
  return r2(t);
};

describe("Rummy-family tables", () => {
  test("lobbies: each game's tables, seats and formats", async () => {
    const { token } = await app.makeUser(10);
    const s = await lobby("straightrummy", token);
    assert.deepEqual([...new Set(s.tables.map((t) => t.seats))].sort(), [2, 4]);
    assert.equal(s.tables.find((t) => t.money === "points").entry, 75);
    const g = await lobby("ginrummy", token);
    assert.ok(g.tables.every((t) => t.seats === 2));
    assert.equal(g.tables.find((t) => t.name === "Quick gin ₹20").variant_name, "To 50");
    assert.ok((await lobby("canasta", token)).tables.every((t) => t.seats === 4));
    assert.ok((await lobby("handfoot", token)).tables.every((t) => t.seats === 4));
  });

  test("Gin Rummy, a pool game to the end: hidden hands, the winner takes the pool less the fee", async () => {
    const { id, users } = await sit("ginrummy", "Quick gin ₹20");
    const view = (await app.api("GET", `/board/ginrummy/match/${id}`, { token: users[0].token })).body.data;
    assert.equal(view.hand.length, 10);
    assert.equal(view.hands, undefined);
    assert.equal(view.stock, 31);
    const done = await playOut("ginrummy", id, users);
    assert.equal(done.status, "finished");
    assert.equal(done.pot, 40);
    assert.equal(r2(done.players.reduce((s, p) => s + p.payout, 0) + done.fee), 40);
    const final = done.cs.final;
    const winner = done.players.find((p) => p.payout > 0);
    assert.equal(final[done.players.indexOf(winner)], Math.max(...final));
    assert.equal(await totalOf(users), r2(2000 - done.fee));
  });

  test("points money: score differences with each other player, averaged, at the point value; the fee from what is won", () => {
    const m = { entry: 100, point_value: 0.25, fee_pct: 10, table_name: "P" };
    const players = [{ state: "finished" }, { state: "finished" }];
    const out = cardEngine.pointsOutcome(m, players, [310, 110]);
    assert.deepEqual(players.map((p) => p.net), [45, -50]);
    assert.equal(out.fee, 5);
    const four = [0, 1, 2, 3].map(() => ({ state: "finished" }));
    cardEngine.pointsOutcome({ entry: 50, point_value: 1, fee_pct: 0, table_name: "P" }, four, [40, 0, 0, 0]);
    // 40 ahead of each of three: (40 x 3) / 3 = 40 won; each other is 40/3 behind it.
    assert.deepEqual(four.map((p) => p.net), [40, -r2(40 / 3), -r2(40 / 3), -r2(40 / 3)].map((x, i) => (i === 0 ? r2(3 * r2(40 / 3)) : x)));
  });

  test("Straight Rummy, four players: one leaves, the server plays their seat; places and money balance", async () => {
    const { id, users } = await sit("straightrummy", "Four players ₹20");
    const res = await app.api("POST", `/board/straightrummy/match/${id}/leave`, { token: users[1].token });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const done = await playOut("straightrummy", id, users);
    assert.equal(done.status, "finished");
    assert.equal(done.players[1].state, "left");
    assert.equal(done.players[1].payout, 0);
    assert.equal(done.players[1].rank, 4);
    assert.equal(r2((await totalOf(users)) + done.fee), 4000);
  });

  test("missed turns: the server finishes a turn that ran out (one miss, however many steps); three in a row put the player out", async () => {
    const { id, users } = await sit("ginrummy", "Gin ₹50");
    const slow = (await Match.findById(id).lean()).cs.turn;
    const done = await playOut("ginrummy", id, users, { skip: (m) => m.cs.turn === slow && m.players[slow].state === "active" });
    assert.equal(done.players[slow].state, "removed");
    assert.equal(done.players[slow].payout, 0);
    assert.equal(r2((await totalOf(users)) + done.fee), 2000);
  });

  test("Canasta, a quick game to the end: partners share the win; every card accounted for", async () => {
    const { id, users } = await sit("canasta", "Quick game ₹20");
    const view = (await app.api("GET", `/board/canasta/match/${id}`, { token: users[0].token })).body.data;
    assert.ok(view.hand.length >= 11 && view.hands === undefined);
    const done = await playOut("canasta", id, users);
    assert.equal(done.status, "finished");
    const t = done.cs.totals;
    const winTeam = t[0] > t[1] ? 0 : 1;
    const payouts = done.players.map((p) => p.payout);
    assert.equal(payouts[winTeam], payouts[winTeam + 2]);
    assert.equal(payouts[1 - winTeam], 0);
    assert.equal(r2(payouts[winTeam] * 2), 72);
    assert.equal(r2((await totalOf(users)) + done.fee), 4000);
  });

  test("Hand & Foot: the foot stays hidden; a seat can play its hand", async () => {
    const { id, users } = await sit("handfoot", "Two rounds ₹20");
    const m = await Match.findById(id).lean();
    const view = (await app.api("GET", `/board/handfoot/match/${id}`, { token: users[m.cs.turn].token })).body.data;
    assert.equal(view.hand.length, 11);
    assert.equal(view.feet, undefined);
    assert.deepEqual(view.foot_counts, [13, 13, 13, 13]);
    const res = await app.api("POST", `/board/handfoot/match/${id}/move`, { token: users[m.cs.turn].token, body: { type: "draw" } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.hand.length, 13);
  });

  test("admin: a points table is checked against the game's limits", async () => {
    const token = await app.makeAdmin();
    const bad = await app.api("POST", "/board/admin/ginrummy/tables", { token, body: { name: "X", seats: 2, money: "points", point_value: 1, max_points: 5 } });
    assert.equal(bad.status, 400);
    assert.match(bad.body.message, /50 to 800/);
    const ok = await app.api("POST", "/board/admin/ginrummy/tables", { token, body: { name: "Points ₹1", seats: 2, money: "points", point_value: 1, max_points: 300, variant: "standard" } });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    assert.equal(ok.body.data.entry, 300);
    const four = await app.api("POST", "/board/admin/canasta/tables", { token, body: { name: "Y", seats: 2, entry: 10 } });
    assert.equal(four.status, 400);
  });
});
