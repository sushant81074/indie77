const vortex = require("./vortex");

// Twist: the same game as Vortex in a jewel skin. Green, orange and purple
// circles (the Water, Earth and Fire circles of Vortex: the same sectors,
// values, x7.5 / x21 completions and x100-x500 bonus), the dark gem (no
// win, the circles stay) and the stone (every circle back one step).
module.exports = { ...vortex, key: "twist", name: "Twist" };
