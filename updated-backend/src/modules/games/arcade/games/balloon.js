const { hold } = require("./hold");

// Balloon: press and hold to pump the balloon, release before it pops. The
// prize grows with the balloon up to x5000.
module.exports = hold({ key: "balloonx", name: "Balloon", rate: 0.2, max: 5000 });
