const crypto = require("crypto");

// Random numbers from the OS CSPRNG, read in blocks for speed.
const POOL_SIZE = 64 * 1024;
let pool = Buffer.alloc(0);
let offset = 0;

const bytes = (count) => {
  if (offset + count > pool.length) {
    pool = crypto.randomBytes(POOL_SIZE);
    offset = 0;
  }
  const slice = pool.subarray(offset, offset + count);
  offset += count;
  return slice;
};

/** A uniform number in [0, 1) with 52 random bits. */
const uniform = () => {
  const b = bytes(7);
  // 52 bits: 4 bits of the first byte, then 6 whole bytes.
  const high = b[0] & 0x0f;
  const low = b.readUIntBE(1, 6);
  return (high * 2 ** 48 + low) / 2 ** 52;
};

/** A uniform whole number in [min, max] (inclusive), without modulo bias. */
const integer = (min, max) => min + Math.floor(uniform() * (max - min + 1));

module.exports = { uniform, integer };
