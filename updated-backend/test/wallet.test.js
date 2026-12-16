// Paisa rounding: half up on the decimal value, never the binary
// approximation (toFixed gave 23.895 -> 23.89).
const assert = require("node:assert/strict");
const { describe, test } = require("node:test");

const { round2 } = require("../src/services/wallet.service");

describe("wallet rounding", () => {
  test("half-paisa amounts round up, exact ones stay", () => {
    for (const [value, expected] of [
      [23.895, 23.9],
      [1.005, 1.01],
      [2.675, 2.68],
      [0.125, 0.13],
      [420.82000000000005, 420.82],
      [10.1, 10.1],
      [1.234, 1.23],
      [99999.995, 100000],
      [123456.785, 123456.79],
      [-1.005, -1.01],
      [0, 0],
    ]) {
      assert.equal(round2(value), expected, String(value));
    }
  });

  test("matches exact integer rounding on a million random amounts", () => {
    for (let i = 0; i < 1_000_000; i += 1) {
      const value = Math.round(Math.random() * 1e9) / 1000;
      const [whole, fraction = ""] = String(value).split(".");
      const digits = `${fraction}000`.slice(0, 3);
      let paise = BigInt(whole) * 100n + BigInt(digits.slice(0, 2));
      if (Number(digits[2]) >= 5) paise += 1n;
      assert.equal(round2(value), Number(paise) / 100, String(value));
    }
  });
});
