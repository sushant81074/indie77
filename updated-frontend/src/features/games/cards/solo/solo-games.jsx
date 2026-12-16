import { cardGameApi } from "@/api/games";
import { FreeCellBoard, KlondikeBoard, SpiderBoard, TwinTilesBoard } from "@/features/games/cards/solo/boards";

// The single-player games, each played as a same-deal contest.
const contestRules = (
  <p>
    Contests: everyone at the table pays the entry and gets exactly the same deal, then all play at once against the clock. Your game ends when you clear it, get stuck, or tap &quot;I&apos;m done&quot;; the contest ends when every player has finished or the time is up (boards are scored as they stand). Best score wins, ties share. A table that doesn&apos;t fill starts with two or more when the wait runs out; leaving forfeits your entry.
  </p>
);

export const klondike = {
  key: "klondike",
  solo: true,
  api: cardGameApi("klondike"),
  title: "Klondike Solitaire",
  blurb: "The classic patience, as a race: same deal for everyone at the table, best score when the clock stops takes the pool.",
  felt: "cg-felt-gin",
  Board: KlondikeBoard,
  rules: (
    <>
      <p>Seven piles, the top card of each face up; the rest is the stock (draw one, or three on draw-three tables; take the waste back as often as you like). Build down in alternating colours; any face-up run moves together; only a king goes into an empty pile. Foundations go up by suit from the ace.</p>
      <p>Score: waste to tableau +5, a card home +10, a card turned up +5, a card back from a foundation −15, taking the waste back −100 (draw three: −20), never below 0. Clear the deal: +2 for every second left.</p>
      {contestRules}
    </>
  ),
};

export const freecell = {
  key: "freecell",
  solo: true,
  api: cardGameApi("freecell"),
  title: "FreeCell",
  blurb: "Every card face up, four free cells, pure skill. Same deal for everyone at the table; the best score takes the pool.",
  felt: "cg-felt-canasta",
  Board: FreeCellBoard,
  rules: (
    <>
      <p>All 52 cards are dealt face up into eight columns. A free cell holds any one card. Build down in alternating colours; any card goes into an empty column. A run moves together if there&apos;s room to do it a card at a time: (free cells + 1) × 2 for each empty column. Foundations go up by suit from the ace; cards don&apos;t come back.</p>
      <p>Score: +10 a card home; clear the deal: +2 for every second left.</p>
      {contestRules}
    </>
  ),
};

export const spider = {
  key: "spider",
  solo: true,
  api: cardGameApi("spider"),
  title: "Spider Solitaire",
  blurb: "Ten columns, 104 cards: build king-to-ace runs in suit to clear them. One or two suits; same deal for everyone at the table.",
  felt: "cg-felt-handfoot",
  Board: SpiderBoard,
  rules: (
    <>
      <p>104 cards (one suit, or two on two-suit tables) in ten columns, the top cards up; the other 50 deal ten at a time, one on every column (no empty column allowed when you deal). Any card goes on one a rank higher; a run moves together only if it&apos;s one suit in order. A full king-to-ace run of one suit clears off the table.</p>
      <p>Score: start at 500, −1 for every move or deal, +100 for every run cleared; clear all eight: +2 for every second left.</p>
      {contestRules}
    </>
  ),
};

export const twinTiles = {
  key: "twintiles",
  solo: true,
  api: cardGameApi("twintiles"),
  title: "Twin Tiles",
  blurb: "Slide the board, merge matching tiles, climb the numbers. Everyone starts from the same board with the same tiles to come.",
  felt: "cg-felt-rummy",
  Board: TwinTilesBoard,
  rules: (
    <>
      <p>A 4 × 4 board. Slide every tile up, down, left or right; two equal tiles that meet merge into one of double the value, and the new value is added to your score (each tile merges once a slide). After every slide a new tile (a 2, or now and then a 4) appears in an empty square. Your run ends when no slide moves anything.</p>
      {contestRules}
    </>
  ),
};
