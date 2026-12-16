const { ladder } = require("./ladder");

// Coin Flip: call heads or tails. Multiply mode: each right call doubles the
// win (fair odds, the house edge taken once), up to 20 flips: rtp x 2^k,
// collect any time. Instant mode: a single flip paid at once (rtp x 2).
module.exports = ladder({ key: "coinflip", name: "Coin Flip", choices: ["heads", "tails"], maxSteps: 20, modes: { multiply: 20, instant: 1 } });
