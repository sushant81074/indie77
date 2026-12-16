// Mines outcomes are decided when the bet is placed: a win reveals 1-3
// multipliers from the board's sequence (capped by the reserve fund and
// the player's history), a loss reveals the bomb. Win odds start at 25%
// and rise with a losing streak, staying within 15-50% (60% after ten bets
// without a win). Player history is kept per process for two hours.
const SESSION_TTL_MS = 2 * 60 * 60 * 1000;
const sessions = new Map();

const sessionOf = (userId) => {
  const key = String(userId);
  const existing = sessions.get(key);
  if (existing && Date.now() - existing.startedAt <= SESSION_TTL_MS) return existing;
  const session = { startedAt: Date.now(), betCount: 0, totalBet: 0, totalPayout: 0, consecutiveLosses: 0, winCount: 0, lastWinBet: -10 };
  sessions.set(key, session);
  return session;
};

setInterval(() => {
  for (const [key, session] of sessions) if (Date.now() - session.startedAt > SESSION_TTL_MS) sessions.delete(key);
}, 30 * 60 * 1000).unref();

const winProbability = (session, amount) => {
  let probability = 0.25;
  if (session.consecutiveLosses >= 3) probability += 0.15;
  if (session.consecutiveLosses >= 5) probability += 0.1;
  if (session.consecutiveLosses >= 8) probability += 0.15;
  if (session.totalPayout / (session.totalBet || 1) < 0.3) probability += 0.1;
  if (amount > 1000) probability *= 0.8;
  if (session.betCount - session.lastWinBet > 10) probability = 0.6;
  return Math.min(0.5, Math.max(0.15, probability));
};

const maxWin = (session, amount, reserveFund) => {
  let cap = amount * 5;
  if (session.betCount > 50) cap = amount * 4;
  if (session.betCount > 100) cap = amount * 3;
  if (session.betCount > 200) cap = amount * 2;
  if (session.winCount > 0) cap *= 0.8;
  return Math.min(reserveFund * 0.1, cap);
};

const LOSS = { isWin: false, sequence: ["bomb"], winAmount: 0 };

/** Decides a bet: `{ isWin, sequence, winAmount }`, and records it in the player's session. */
const decide = (userId, amount, setting) => {
  const session = sessionOf(userId);
  session.betCount += 1;
  session.totalBet += amount;

  let result = LOSS;
  if (Math.random() < winProbability(session, amount)) {
    const multipliers = (setting.multipication_sequense ?? []).filter((value) => typeof value === "number");
    const cap = maxWin(session, amount, setting.reserveFund);
    const sequence = [];
    let total = 0;
    const count = Math.floor(Math.random() * 3) + 1;
    for (const multiplier of multipliers.slice(0, count)) {
      if (total + amount * multiplier > cap) break;
      sequence.push(multiplier);
      total += amount * multiplier;
    }
    if (sequence.length > 0) result = { isWin: true, sequence, winAmount: total };
  }

  if (result.isWin) {
    session.totalPayout += result.winAmount;
    session.consecutiveLosses = 0;
    session.winCount += 1;
    session.lastWinBet = session.betCount;
  } else {
    session.consecutiveLosses += 1;
  }
  return result;
};

module.exports = { decide };
