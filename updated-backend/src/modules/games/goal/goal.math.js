// Goal: a pitch of COLUMNS columns and ROWS rows. Each column hides
// `defenders` defenders in distinct random rows (1 easy, 2 medium, 3 hard),
// fixed when the bet is placed. The ball moves forward one column at a time
// into the row the player picks; a free cell clears the column, a defender
// ends the game. After k cleared columns the win is
//   rtp x (ROWS / (ROWS - defenders))^k
// times the stake: every kick is at its fair odds and the house edge is
// taken once, so collecting after any number of columns (or reaching the
// goal) returns exactly `rtp` on average. Paid to the paisa.
const random = require("../../../core/random");

const ROWS = 4;
const COLUMNS = 6;
const DIFFICULTIES = { easy: 1, medium: 2, hard: 3 };

const stepOdds = (difficulty) => ROWS / (ROWS - DIFFICULTIES[difficulty]);
const multiplierAfter = (difficulty, cleared, rtp) => (cleared === 0 ? 0 : rtp * stepOdds(difficulty) ** cleared);
const ladder = (difficulty, rtp) => Array.from({ length: COLUMNS }, (_, i) => multiplierAfter(difficulty, i + 1, rtp));

/** Distinct random rows for each column's defenders. */
const layDefenders = (difficulty) =>
  Array.from({ length: COLUMNS }, () => {
    const rows = Array.from({ length: ROWS }, (_, i) => i);
    for (let i = rows.length - 1; i > 0; i -= 1) {
      const j = random.integer(0, i);
      [rows[i], rows[j]] = [rows[j], rows[i]];
    }
    return rows.slice(0, DIFFICULTIES[difficulty]).sort((a, b) => a - b);
  });

module.exports = { ROWS, COLUMNS, DIFFICULTIES, stepOdds, multiplierAfter, ladder, layDefenders };
