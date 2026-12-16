const random = require("../../../core/random");
const { choose } = require("./exact");

// The slot machines' shared engine. A slot is a set of reel strips, some
// rows showing (three unless it says otherwise), and paylines read left to
// right; a spin stops every reel at a random position of its strip (each
// equally likely, OS random numbers).
//
// What a machine may have, all of it with an exact expected value:
//   pays            n of a kind on a line, as a multiple of the whole bet
//   groups          "any of these" pays (any seven)
//   wild            substitutes on lines; a win using one is multiplied
//   mystery         every mystery symbol on the screen turns into the same
//                   symbol, drawn by weight, before the lines are read
//   multiplierReel  an extra reel (or wheel) multiplying the spin's line wins
//   scatter         3+ anywhere pay a prize (a wheel of prizes, or a fixed
//                   prize by count) and/or award free spins: a set number
//                   of spins, on their own strips if given, every line win
//                   multiplied; free spins award nothing further
//   coin            enough coins start Hold & Win: the coins lock, every
//                   respin each empty cell may land a coin (new coins reset
//                   the respins), and the coins' values are paid at the end,
//                   plus the grand prize for a full screen. A machine may
//                   light one of three boosters for the feature, mark some
//                   coin values as jackpots, start it by a coin on every
//                   reel instead of a count, and land collectors: each pays
//                   the total of every coin on the screen at the end.
//   buy             the feature can be bought outright: a spin that starts
//                   it, paying the feature alone, at the price that makes
//                   the purchase return exactly what a spin does
//   fullWheel       a screen of one symbol (wilds count as any) spins a
//                   wheel of prizes, some of them named jackpots
//   respin          every reel but one full of the same symbol (wilds count)
//                   and no line win: that reel spins once more
//
// Free spins may make a wild's win pay more than it does in the base game
// (free.wildMultiplier), and a Hold & Win booster may be the one that lands
// collectors (its `collect` chance).
//
// The return of each part is worked out exactly (line wins from the strips'
// symbol counts, scatter and coin counts by convolving the reels, Hold & Win
// as a Markov chain; a machine with a respin or a full-screen wheel by trying
// every stop, so it must be small), and every prize is the machine's own figure scaled by
// rtp / (that return), so a spin returns exactly `rtp`.
const DEFAULT_ROWS = 3;

const totalWeight = (items) => items.reduce((s, item) => s + item.w, 0);
const pickWeighted = (items) => {
  let r = random.uniform() * totalWeight(items);
  for (let i = 0; i < items.length; i += 1) {
    r -= items[i].w;
    if (r < 0) return i;
  }
  return items.length - 1;
};
const meanOf = (items, valueOf) => items.reduce((s, item) => s + item.w * valueOf(item), 0) / totalWeight(items);

/**
 * P(count of `id` showing on the screen = c), reels being independent. With
 * `everyReel`, P(count = c and every reel shows at least one).
 */
const countDistribution = (reels, id, rows = DEFAULT_ROWS, everyReel = false) => {
  let dist = [1];
  for (const strip of reels) {
    const reel = Array(rows + 1).fill(0);
    for (let stop = 0; stop < strip.length; stop += 1) {
      let c = 0;
      for (let row = 0; row < rows; row += 1) if (strip[(stop + row) % strip.length] === id) c += 1;
      reel[c] += 1 / strip.length;
    }
    if (everyReel) reel[0] = 0;
    const next = Array(dist.length + rows).fill(0);
    dist.forEach((p, a) => reel.forEach((q, b) => (next[a + b] += p * q)));
    dist = next;
  }
  return dist;
};

/**
 * Hold & Win from `k` locked coins: the chance of ending with each number of
 * coins (`ends[n]`), the expected number and the chance of a full screen.
 * Each respin every empty cell lands a coin with chance `chance`; any new
 * coin resets the respins.
 */
const holdAndWin = ({ cells, chance, respins }) => {
  const ends = [];
  for (let k = cells; k >= 0; k -= 1) {
    ends[k] = [];
    const empty = cells - k;
    const landing = Array.from({ length: empty + 1 }, (_, j) => choose(empty, j) * chance ** j * (1 - chance) ** (empty - j));
    for (let r = 0; r <= respins; r += 1) {
      const dist = Array(cells + 1).fill(0);
      if (k === cells || r === 0) dist[k] = 1;
      else {
        ends[k][r - 1].forEach((p, n) => (dist[n] += landing[0] * p));
        for (let j = 1; j <= empty; j += 1) ends[k + j][respins].forEach((p, n) => (dist[n] += landing[j] * p));
      }
      ends[k][r] = dist;
    }
  }
  return (k) => {
    const dist = ends[Math.min(cells, k)][respins];
    return { coins: dist.reduce((s, p, n) => s + p * n, 0), full: dist[cells], ends: dist };
  };
};

const makeSlot = (spec) => {
  const { reels, lines } = spec;
  const N = reels.length;
  const ROWS = spec.rows ?? DEFAULT_ROWS;
  const CELLS = N * ROWS;
  const wildId = spec.wild?.id ?? null;
  const wildMultiplier = spec.wild?.multiplier ?? 1;
  const { scatter, coin, multiplierReel, mystery } = spec;
  const free = scatter?.free ?? null;
  const freeReels = free?.reels ?? reels;
  const freeMultiplier = free?.multiplier ?? 1;
  const freeWild = free?.wildMultiplier ?? wildMultiplier;
  const { fullWheel } = spec;
  const RESPIN = Boolean(spec.respin);

  const candidates = [
    ...Object.entries(spec.pays).map(([id, pays]) => ({ key: id, members: new Set([id]), pays })),
    ...(spec.groups ?? []).map((group) => ({ key: group.key, members: new Set(group.members), pays: group.pays })),
  ];

  /** The best win on one line's symbols: `{ key, count, wild, pay }`, or null. */
  const lineWin = (symbols, scale = 1, wm = wildMultiplier) => {
    let best = null;
    for (const c of candidates) {
      let run = 0;
      while (run < N && (symbols[run] === wildId || c.members.has(symbols[run]))) run += 1;
      let count = run;
      while (count > 0 && !c.pays[count]) count -= 1;
      if (!count) continue;
      const wild = wildId != null && symbols.slice(0, count).includes(wildId);
      const pay = c.pays[count] * (wild ? wm : 1) * scale;
      if (!best || pay > best.pay) best = { key: c.key, count, wild, pay };
    }
    return best;
  };

  const gridOn = (strips, stops) => strips.map((strip, r) => Array.from({ length: ROWS }, (_, row) => strip[(stops[r] + row) % strip.length]));
  const gridOf = (stops) => gridOn(reels, stops);
  const cellsOf = (grid, id) => {
    const cells = [];
    grid.forEach((column, r) => column.forEach((symbol, row) => symbol === id && cells.push(r * ROWS + row)));
    return cells;
  };
  /** The screen as the lines read it: every mystery symbol turned into `reveal`. */
  const revealed = (grid, reveal) => (mystery && reveal != null ? grid.map((column) => column.map((symbol) => (symbol === mystery.id ? reveal : symbol))) : grid);
  const lineTotal = (grid, scale = 1, wm = wildMultiplier) => lines.reduce((s, line) => s + (lineWin(line.map((row, r) => grid[r][row]), scale, wm)?.pay ?? 0), 0);

  // ---- The exact return of each part, at the machine's own figures ----
  // Any line's symbols are one from each reel, each by its strip's share.
  const oneLine = (strips, reveal, wm = wildMultiplier) => {
    const shares = strips.map((strip) => {
      const counts = new Map();
      for (const symbol of strip) {
        const shown = mystery && symbol === mystery.id ? reveal : symbol;
        counts.set(shown, (counts.get(shown) ?? 0) + 1 / strip.length);
      }
      return [...counts];
    });
    let total = 0;
    const symbols = [];
    const walk = (r, p) => {
      if (r === N) {
        const win = lineWin(symbols, 1, wm);
        if (win) total += p * win.pay;
        return;
      }
      for (const [symbol, share] of shares[r]) {
        symbols[r] = symbol;
        walk(r + 1, p * share);
      }
    };
    walk(0, 1);
    return total;
  };
  /** A spin's expected line wins on these strips (before any multiplier). */
  const spinLines = (strips, wm = wildMultiplier) =>
    lines.length * (mystery ? mystery.reveals.reduce((s, item) => s + (item.w / totalWeight(mystery.reveals)) * oneLine(strips, item.id, wm), 0) : oneLine(strips, null, wm));

  const reelMean = multiplierReel ? meanOf(multiplierReel, (item) => item.m) : 1;
  let linesReturn = spinLines(reels) * reelMean;

  const scatterCounts = scatter ? countDistribution(reels, scatter.id, ROWS) : [];
  const scatterBoost = (count) => scatter.boost?.[Math.min(count, N)] ?? 1;
  const prizeMean = scatter?.prizes ? meanOf(scatter.prizes, (item) => item.m) : 0;
  const prizeReturn = scatter?.prizes ? scatterCounts.reduce((s, p, c) => s + (c >= scatter.need ? p * scatterBoost(c) : 0), 0) * prizeMean : 0;
  const freeCount = (count) => free.spins[Math.min(count, Math.max(...Object.keys(free.spins).map(Number)))] ?? 0;
  const freeSpinValue = free ? spinLines(freeReels, freeWild) * freeMultiplier : 0;
  const freeReturn = free ? scatterCounts.reduce((s, p, c) => s + (c >= scatter.need ? p * freeCount(c) : 0), 0) * freeSpinValue : 0;
  let scatterReturn = prizeReturn + freeReturn;

  const coinCounts = coin ? countDistribution(reels, coin.id, ROWS) : [];
  // P(the feature starts with k coins): enough coins, or a coin on every reel.
  const everyReel = coin?.trigger === "every-reel";
  const coinStarts = !coin ? [] : everyReel ? countDistribution(reels, coin.id, ROWS, true) : coinCounts.map((p, k) => (k >= coin.need ? p : 0));
  const startsFeature = (grid) => (everyReel ? grid.every((column) => column.includes(coin.id)) : cellsOf(grid, coin.id).length >= coin.need);
  const coinMean = coin ? meanOf(coin.values, (item) => item.v) : 0;
  const collectChance = coin?.collector?.chance ?? 0;
  const modes = (coin ? coin.modes ?? [{ key: "plain", name: "Hold & Win", w: 1 }] : []).map((mode) => ({
    ...mode,
    respins: mode.respins ?? coin.respins,
    boost: mode.boost ?? 0,
    extra: mode.extra ?? 0,
    multipliers: mode.multipliers ?? [{ m: 1, w: 1 }],
    collect: mode.collect ?? collectChance,
  }));
  const anyCollector = modes.some((mode) => mode.collect > 0);
  const modeChain = modes.map((mode) => holdAndWin({ cells: CELLS, chance: coin.chance, respins: mode.respins }));
  /**
   * What Hold & Win returns from `k` coins on the trigger, over the boosters.
   * Ending with n symbols of which K are collectors (each symbol landed in
   * the feature is one with chance c), the n - K coins are paid 1 + K times
   * over: the expected count of coin payments is n + (n - 1) E[K] - E[K^2].
   */
  const featureValue = (k) =>
    modes.reduce((s, mode, i) => {
      const start = Math.min(CELLS, k + mode.extra);
      let value = 0;
      modeChain[i](start).ends.forEach((p, n) => {
        if (!p) return;
        const landed = n - start;
        const meanK = landed * mode.collect;
        const meanK2 = landed * mode.collect * (1 - mode.collect) + meanK ** 2;
        value += p * ((coinMean + mode.boost) * (n + (n - 1) * meanK - meanK2) + (n === CELLS ? coin.grand : 0));
      });
      return s + (mode.w / totalWeight(modes)) * value * meanOf(mode.multipliers, (item) => item.m);
    }, 0);
  const coinChance = coinStarts.reduce((s, p) => s + p, 0);
  const coinReturn = coin ? coinStarts.reduce((s, p, k) => s + (p ? p * featureValue(k) : 0), 0) : 0;

  // ---- The respin and the full-screen wheel ----
  const payingIds = Object.keys(spec.pays).filter((id) => id !== wildId);
  const fullOf = (column, id) => column.every((symbol) => symbol === id || symbol === wildId);
  /** A screen of one symbol, wilds standing in for any (a screen of wilds counts). */
  const isFull = (grid) => grid.every((column) => column.every((symbol) => symbol === wildId)) || payingIds.some((id) => grid.every((column) => fullOf(column, id)));
  /** The reel that spins again (-1 for none): every other reel full of one symbol, and no line win. */
  const respinReel = (grid) => {
    if (!RESPIN || lineTotal(grid) > 0) return -1;
    for (const id of payingIds) {
      const open = [];
      grid.forEach((column, r) => fullOf(column, id) || open.push(r));
      if (open.length === 1) return open[0];
    }
    return -1;
  };
  /** The stops the lines are read on: the respun reel's new stop, if it spun again. */
  const finalStops = (spin) => (spin.respin ? spin.stops.map((stop, r) => (r === spin.respin.reel ? spin.respin.stop : stop)) : spin.stops);
  const wheelMean = fullWheel ? meanOf(fullWheel.prizes, (item) => item.m) : 0;
  let FULL_CHANCE = 0;
  let RESPIN_CHANCE = 0;
  if (RESPIN || fullWheel) {
    // Every set of stops is tried, and for a respin every stop of the reel that spins again.
    const combos = reels.reduce((n, strip) => n * strip.length, 1);
    if (combos > 3e6 || coin || scatter || multiplierReel || mystery) throw new Error(`${spec.key}: a respin or a full-screen wheel needs a small machine with neither scatters nor coins`);
    let lineSum = 0;
    let fullSum = 0;
    let respins = 0;
    const stops = Array(N).fill(0);
    const visit = () => {
      const grid = gridOf(stops);
      const k = respinReel(grid);
      if (k < 0) {
        lineSum += lineTotal(grid);
        if (fullWheel && isFull(grid)) fullSum += 1;
        return;
      }
      respins += 1;
      const again = [...stops];
      for (let stop = 0; stop < reels[k].length; stop += 1) {
        again[k] = stop;
        const next = gridOf(again);
        lineSum += lineTotal(next) / reels[k].length;
        if (fullWheel && isFull(next)) fullSum += 1 / reels[k].length;
      }
    };
    const walk = (r) => {
      if (r === N) return visit();
      for (stops[r] = 0; stops[r] < reels[r].length; stops[r] += 1) walk(r + 1);
      return undefined;
    };
    walk(0);
    linesReturn = lineSum / combos;
    FULL_CHANCE = fullSum / combos;
    RESPIN_CHANCE = respins / combos;
    scatterReturn = FULL_CHANCE * wheelMean;
  }

  const BASE_RETURN = linesReturn + scatterReturn + coinReturn;
  const scaleOf = (rtp) => rtp / BASE_RETURN;

  // Buying the feature: a spin that starts it and pays it alone. Its price
  // (in bets) is what the feature is worth over what a spin returns, so the
  // purchase returns exactly `rtp` too, whatever that is set to.
  const BUY = spec.buy ?? null;
  const BOUGHT_VALUE = BUY === "free" ? freeCount(scatter.need) * freeSpinValue : BUY === "coin" ? coinReturn / coinChance : 0;
  const BUY_PRICE = BUY ? BOUGHT_VALUE / BASE_RETURN : null;

  // The most a spin can pay at the machine's own figures. Line wins: the
  // best screen there is on a set of strips, found exactly by trying the
  // stops reel by reel and dropping any start that can no longer beat the
  // best found (each line's unfinished run is counted at its top prize).
  const everyStop = (visit) => {
    const stops = Array(N).fill(0);
    const walk = (r) => {
      if (r === N) return visit(stops);
      for (stops[r] = 0; stops[r] < reels[r].length; stops[r] += 1) walk(r + 1);
      return undefined;
    };
    walk(0);
  };
  // What a line whose first `d` symbols are these can still pay, at most.
  const stillPays = (symbols, d, wm) => {
    let best = 0;
    for (const c of candidates) {
      let run = 0;
      while (run < d && (symbols[run] === wildId || c.members.has(symbols[run]))) run += 1;
      if (run === d) best = Math.max(best, Math.max(...Object.values(c.pays)) * wm);
      else {
        let count = run;
        while (count > 0 && !c.pays[count]) count -= 1;
        if (count) best = Math.max(best, c.pays[count] * (symbols.slice(0, count).includes(wildId) ? wm : 1));
      }
    }
    return best;
  };
  const bestLines = (strips, wm = wildMultiplier) => {
    if (!candidates.length || !lines.length) return 0;
    const ids = [...new Set([...strips.flat(), ...(mystery ? mystery.reveals.map((item) => item.id) : [])])];
    const code = new Map(ids.map((id, i) => [id, i]));
    const S = ids.length;
    const tables = [];
    for (let d = 1; d <= N; d += 1) {
      const table = new Float64Array(S ** d);
      const symbols = [];
      const fill = (r, index) => {
        if (r === d) {
          table[index] = d === N ? lineWin(symbols, 1, wm)?.pay ?? 0 : stillPays(symbols, d, wm);
          return;
        }
        for (let i = 0; i < S; i += 1) {
          symbols[r] = ids[i];
          fill(r + 1, index * S + i);
        }
      };
      fill(0, 0);
      tables.push(table);
    }
    let best = 0;
    const L = lines.length;
    const search = (encoded) => {
      const index = Array.from({ length: N + 1 }, () => new Int32Array(L));
      const walk = (r) => {
        const strip = encoded[r];
        const table = tables[r];
        for (let stop = 0; stop < strip.length; stop += 1) {
          let bound = 0;
          for (let l = 0; l < L; l += 1) {
            const v = index[r][l] * S + strip[(stop + lines[l][r]) % strip.length];
            index[r + 1][l] = v;
            bound += table[v];
          }
          if (bound <= best) continue;
          if (r === N - 1) best = bound;
          else walk(r + 1);
        }
      };
      walk(0);
    };
    for (const reveal of mystery ? mystery.reveals.map((item) => item.id) : [null]) {
      search(strips.map((strip) => strip.map((id) => code.get(mystery && id === mystery.id ? reveal : id))));
    }
    return best;
  };
  // With collectors, K of them pay the other CELLS - K coins 1 + K times over.
  const MOST_PAYMENTS = anyCollector ? Math.max(...Array.from({ length: CELLS }, (_, K) => (CELLS - K) * (1 + K))) : CELLS;
  const COIN_MAX = coin
    ? Math.max(...modes.map((mode) => (MOST_PAYMENTS * (Math.max(...coin.values.map((item) => item.v)) + mode.boost) + coin.grand) * Math.max(...mode.multipliers.map((item) => item.m))))
    : 0;
  // Worked out on first use (the search takes a moment on the big machines).
  let maxima = null;
  const most = () => {
    if (maxima) return maxima;
    const lineMax = bestLines(reels);
    const freeLineMax = free ? (free.reels || freeWild !== wildMultiplier ? bestLines(freeReels, freeWild) : lineMax) : 0;
    const freeMax = (spins) => spins * freeMultiplier * freeLineMax;
    maxima = {
      lines: lineMax,
      freeLines: freeLineMax,
      spin:
        lineMax * (multiplierReel ? Math.max(...multiplierReel.map((item) => item.m)) : 1) +
        (scatter?.prizes ? Math.max(...scatter.prizes.map((item) => item.m)) * scatterBoost(N) : 0) +
        (free ? freeMax(Math.max(...Object.values(free.spins))) : 0) +
        (fullWheel ? Math.max(...fullWheel.prizes.map((item) => item.m)) : 0) +
        COIN_MAX,
      bought: BUY === "free" ? freeMax(freeCount(scatter.need)) : BUY === "coin" ? COIN_MAX : 0,
    };
    return maxima;
  };

  // ---- A spin ----
  const coinValue = () => {
    const { v, tag } = coin.values[pickWeighted(coin.values)];
    return tag ? { v, tag } : { v };
  };

  /** Hold & Win, played out: every coin with its own value (the machine's figures). */
  const playFeature = (start) => {
    const mode = modes[pickWeighted(modes)];
    const taken = new Set(start.map((c) => c.cell));
    const extra = [];
    for (let i = 0; i < mode.extra && taken.size < CELLS; i += 1) {
      const empty = Array.from({ length: CELLS }, (_, cell) => cell).filter((cell) => !taken.has(cell));
      const cell = empty[random.integer(0, empty.length - 1)];
      taken.add(cell);
      extra.push({ cell, ...coinValue() });
    }
    const rounds = [];
    let left = mode.respins;
    while (left > 0 && taken.size < CELLS) {
      const landed = [];
      for (let cell = 0; cell < CELLS; cell += 1) {
        if (taken.has(cell) || random.uniform() >= coin.chance) continue;
        landed.push(mode.collect > 0 && random.uniform() < mode.collect ? { cell, collector: true } : { cell, ...coinValue() });
      }
      for (const c of landed) taken.add(c.cell);
      left = landed.length ? mode.respins : left - 1;
      rounds.push(landed);
    }
    return { mode: mode.key, extra, rounds, m: mode.multipliers[pickWeighted(mode.multipliers)].m };
  };

  /** The feature's result from its coins: each coin's worth, what the collectors add, the total. */
  const featureResult = (start, feature, scale) => {
    const mode = modes.find((m) => m.key === feature.mode);
    const worth = (c) => (c.collector ? { cell: c.cell, collector: true } : { cell: c.cell, value: (c.v + mode.boost) * scale, ...(c.tag ? { tag: c.tag } : {}) });
    const first = start.map(worth);
    const extra = feature.extra.map(worth);
    const rounds = feature.rounds.map((round) => round.map(worth));
    const all = [...first, ...extra, ...rounds.flat()];
    const sum = all.reduce((s, c) => s + (c.collector ? 0 : c.value), 0);
    const collectors = all.filter((c) => c.collector).length;
    // Every collector pays the total of all the coins.
    for (const c of all) if (c.collector) c.value = sum;
    const full = all.length >= CELLS;
    const grand = full ? coin.grand * scale : 0;
    const collected = sum * collectors;
    return { mode: mode.key, respins: mode.respins, start: first, extra, rounds, coins: all.length, collectors, full, sum, collected, grand, multiplier: feature.m, total: (sum + collected + grand) * feature.m };
  };

  /** One Hold & Win from `k` coins, at the machine's own figures (for the maths checks). */
  const sampleFeature = (k) => {
    const start = Array.from({ length: k }, (_, cell) => ({ cell, ...coinValue() }));
    return featureResult(start, playFeature(start), 1).total;
  };

  /** One set of stops (and what the mystery symbols turn into) on these strips. */
  const spinOn = (strips) => {
    const out = { stops: strips.map((strip) => random.integer(0, strip.length - 1)) };
    if (mystery) out.reveal = pickWeighted(mystery.reveals);
    return out;
  };
  const revealOf = (spin) => (mystery ? mystery.reveals[spin.reveal].id : null);

  // A bought feature: stops that start it (the smallest trigger, for free spins).
  const BUY_TRIES = 200000;
  const startingSpin = () => {
    for (let i = 0; i < BUY_TRIES; i += 1) {
      const spin = spinOn(reels);
      const grid = gridOf(spin.stops);
      if (BUY === "free" ? cellsOf(grid, scatter.id).length === scatter.need : startsFeature(grid)) return spin;
    }
    throw new Error(`${spec.key}: no starting screen found`);
  };

  const draw = (params = {}) => {
    const bought = Boolean(params.buy && BUY);
    const out = bought ? { ...startingSpin(), bought: true } : spinOn(reels);
    const grid = gridOf(out.stops);
    if (RESPIN) {
      const k = respinReel(grid);
      if (k >= 0) out.respin = { reel: k, stop: random.integer(0, reels[k].length - 1) };
    }
    if (fullWheel && isFull(gridOf(finalStops(out)))) out.wheel = pickWeighted(fullWheel.prizes);
    if (multiplierReel) out.reel = pickWeighted(multiplierReel);
    if (scatter) {
      const count = cellsOf(grid, scatter.id).length;
      if (count >= scatter.need && (!bought || BUY === "free")) {
        if (scatter.prizes && !bought) out.wheel = pickWeighted(scatter.prizes);
        if (free) out.free = Array.from({ length: freeCount(count) }, () => spinOn(freeReels));
      }
    }
    if (coin) {
      out.coins = cellsOf(grid, coin.id).map((cell) => ({ cell, ...coinValue() }));
      if (startsFeature(grid) && (!bought || BUY === "coin")) out.feature = playFeature(out.coins);
    }
    return out;
  };

  /** A screen's line wins: `{ grid, shown?, reveal?, wins, total }` (the total before any multiplier). */
  const readLines = (strips, spin, scale, wm = wildMultiplier) => {
    const grid = gridOn(strips, spin.stops);
    const reveal = revealOf(spin);
    const shown = revealed(grid, reveal);
    const wins = [];
    lines.forEach((line, index) => {
      const win = lineWin(line.map((row, r) => shown[r][row]), scale, wm);
      if (win) wins.push({ line: index, ...win });
    });
    const hasMystery = mystery && grid.some((column) => column.includes(mystery.id));
    return { grid, ...(hasMystery ? { shown, reveal } : {}), wins, total: wins.reduce((s, win) => s + win.pay, 0) };
  };

  const settle = (params, result, rtp) => {
    const scale = scaleOf(rtp);
    const bought = Boolean(result.bought);
    const base = readLines(reels, { ...result, stops: finalStops(result) }, scale);
    const reelMultiplier = multiplierReel ? multiplierReel[result.reel].m : 1;
    // A bought feature pays the feature alone.
    const lineTotalNow = bought ? 0 : base.total * reelMultiplier;
    const out = { grid: base.grid, ...(base.shown ? { shown: base.shown, reveal: base.reveal } : {}), wins: bought ? [] : base.wins, line_win: lineTotalNow };
    let multiplier = lineTotalNow;
    if (multiplierReel) out.reel_multiplier = reelMultiplier;
    if (result.respin) out.respin = { reel: result.respin.reel, before: gridOf(result.stops) };
    if (scatter && (result.wheel != null || result.free)) out.scatter_cells = cellsOf(base.grid, scatter.id);
    if (result.wheel != null && fullWheel) {
      // A full screen: the wheel's prize, a jackpot by name for some.
      const { m, tag } = fullWheel.prizes[result.wheel];
      out.wheel = { index: result.wheel, cells: Array.from({ length: CELLS }, (_, cell) => cell), boost: 1, prize: m * scale, ...(tag ? { tag } : {}) };
      multiplier += out.wheel.prize;
    } else if (result.wheel != null) {
      const boost = scatterBoost(out.scatter_cells.length);
      const prize = scatter.prizes[result.wheel].m * boost * scale;
      out.wheel = { index: result.wheel, cells: out.scatter_cells, boost, prize };
      multiplier += prize;
    }
    if (result.free) {
      const spins = result.free.map((spin) => {
        const read = readLines(freeReels, spin, scale, freeWild);
        return { grid: read.grid, ...(read.shown ? { shown: read.shown, reveal: read.reveal } : {}), wins: read.wins, line_win: read.total * freeMultiplier };
      });
      const total = spins.reduce((s, spin) => s + spin.line_win, 0);
      out.free = { multiplier: freeMultiplier, spins, total };
      multiplier += total;
    }
    if (coin) out.coins = result.coins.map((c) => ({ cell: c.cell, value: c.v * scale, ...(c.tag ? { tag: c.tag } : {}) }));
    if (result.feature) {
      out.feature = featureResult(result.coins, result.feature, scale);
      multiplier += out.feature.total;
    }
    // What a bought feature paid, as a multiple of what it cost.
    if (bought) return { ...out, bought: true, bets: multiplier, multiplier: multiplier / BUY_PRICE, won: multiplier > 0 };
    return { ...out, multiplier, won: multiplier > 0 };
  };

  const scaled = (pays, scale) => Object.fromEntries(Object.entries(pays).map(([n, pay]) => [n, pay * scale]));
  const info = (rtp) => {
    const scale = scaleOf(rtp);
    return {
      rows: ROWS,
      reels,
      free_reels: free?.reels ?? null,
      lines,
      symbols: spec.symbols,
      pays: Object.fromEntries(Object.entries(spec.pays).map(([id, pays]) => [id, scaled(pays, scale)])),
      groups: (spec.groups ?? []).map((group) => ({ key: group.key, name: group.name, members: group.members, pays: scaled(group.pays, scale) })),
      wild: spec.wild ?? null,
      mystery: mystery ? { id: mystery.id, reveals: mystery.reveals.map((item) => item.id) } : null,
      respin: RESPIN,
      full_wheel: fullWheel ? { prizes: fullWheel.prizes.map((item) => item.m * scale), tags: fullWheel.prizes.map((item) => item.tag ?? null) } : null,
      multiplier_reel: multiplierReel ? multiplierReel.map((item) => item.m) : null,
      multiplier_style: multiplierReel ? spec.multiplierStyle ?? "reel" : null,
      scatter: scatter
        ? {
            id: scatter.id,
            need: scatter.need,
            boost: scatter.boost ?? null,
            style: scatter.prizes ? scatter.style ?? "wheel" : null,
            prizes: scatter.prizes ? scatter.prizes.map((item) => item.m * scale) : null,
            free: free ? { spins: free.spins, multiplier: freeMultiplier, wild_multiplier: freeWild } : null,
          }
        : null,
      coin: coin
        ? {
            id: coin.id,
            need: coin.need ?? N,
            every_reel: everyReel,
            respins: coin.respins,
            values: coin.values.filter((item) => !item.tag).map((item) => item.v * scale),
            jackpots: coin.values.filter((item) => item.tag).map((item) => ({ tag: item.tag, value: item.v * scale })),
            collector: anyCollector,
            boosters: Boolean(coin.modes) && modes.length > 1,
            grand: coin.grand * scale,
            modes: modes.map((mode) => ({ key: mode.key, name: mode.name, respins: mode.respins, boost: mode.boost * scale, extra: mode.extra, multipliers: mode.multipliers.map((item) => item.m), collect: mode.collect > 0 })),
          }
        : null,
      buy: BUY ? { feature: BUY, price: BUY_PRICE, max_multiplier: (most().bought * scale) / BUY_PRICE } : null,
      max_multiplier: most().spin * scale,
    };
  };

  return {
    key: spec.key,
    name: spec.name,
    kind: "single",
    slot: true,
    info,
    validate: (body) => {
      if (body?.buy && !BUY) return { error: "This machine has no feature to buy." };
      return { params: body?.buy ? { buy: true } : {} };
    },
    // A bought feature costs its price in bets.
    stakeOf: (params, amount) => (params.buy ? amount * BUY_PRICE : amount),
    maxMultiplier: (params, rtp) => (params?.buy ? (most().bought * scaleOf(rtp)) / BUY_PRICE : most().spin * scaleOf(rtp)),
    draw,
    settle,
    // For the tests and the maths checks.
    gridOf,
    lineWin,
    scaleOf,
    parts: (rtp) => ({ lines: linesReturn * scaleOf(rtp), scatter: scatterReturn * scaleOf(rtp), coin: coinReturn * scaleOf(rtp) }),
    expectedReturn: (rtp) => BASE_RETURN * scaleOf(rtp),
    boughtReturn: (rtp) => (BUY ? (BOUGHT_VALUE * scaleOf(rtp)) / BUY_PRICE : null),
    featureValue,
    sampleFeature,
    lineTotal,
    revealed,
    everyStop,
    coinCounts,
    get MAX_LINES() {
      return most().lines;
    },
    get FREE_MAX_LINES() {
      return most().freeLines;
    },
    BUY_PRICE,
    triggerChance: () => ({
      scatter: scatter ? scatterCounts.reduce((s, p, c) => s + (c >= scatter.need ? p : 0), 0) : 0,
      coin: coinChance,
      full: FULL_CHANCE,
      respin: RESPIN_CHANCE,
    }),
    isFull,
    respinReel,
    finalStops,
    BASE_RETURN,
    get BASE_MAX() {
      return most().spin;
    },
    spec,
  };
};

module.exports = { makeSlot, holdAndWin, countDistribution };
