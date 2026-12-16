const crypto = require("crypto");

// A deterministic random stream from a secret seed (HMAC-SHA256 in counter
// mode), so every player in a contest gets exactly the same deal, and a
// board's later draws (new tiles) can be replayed from { seed, at }.
const stream = (seed, at = 0) => {
  let counter = at;
  let block = Buffer.alloc(0);
  let offset = 0;
  const bytes = (n) => {
    const out = Buffer.alloc(n);
    for (let i = 0; i < n; i += 1) {
      if (offset >= block.length) {
        block = crypto.createHmac("sha256", String(seed)).update(String(counter)).digest();
        counter += 1;
        offset = 0;
      }
      out[i] = block[offset];
      offset += 1;
    }
    return out;
  };
  /** A whole number in [min, max], without bias (32-bit rejection sampling). */
  const integer = (min, max) => {
    const range = max - min + 1;
    const limit = Math.floor(0x100000000 / range) * range;
    for (;;) {
      const x = bytes(4).readUInt32BE(0);
      if (x < limit) return min + (x % range);
    }
  };
  // Where the stream stands (whole blocks used), to carry on later.
  const position = () => counter;
  return { integer, position };
};

/** `cards` shuffled (Fisher-Yates) by the seed's stream. */
const shuffle = (cards, seed) => {
  const r = stream(seed);
  const out = [...cards];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = r.integer(0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

const newSeed = () => crypto.randomBytes(16).toString("hex");

module.exports = { stream, shuffle, newSeed };
