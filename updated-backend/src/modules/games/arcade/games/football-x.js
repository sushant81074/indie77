const { hold } = require("./hold");

// Football X: press and hold while the footballer juggles the ball; release
// before he falls. Up to x100, paid at once if he gets there.
module.exports = hold({ key: "footballx", name: "Football X", rate: 0.16, max: 100 });
