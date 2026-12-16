// Counts failed guesses of one-time codes per key (e.g. "otp:<mobile>"),
// so a code can't be brute-forced: after MAX_FAILURES the code is void
// until a new one is issued. Per process; entries expire after an hour.
const MAX_FAILURES = 5;
const TTL_MS = 60 * 60 * 1000;
const failures = new Map();

// `ttlMs`: how long a count (and so a lock) lasts; an hour unless the caller says otherwise.
const failureCount = (key, ttlMs = TTL_MS) => {
  const entry = failures.get(key);
  if (!entry) return 0;
  if (Date.now() - entry.firstAt > ttlMs) {
    failures.delete(key);
    return 0;
  }
  return entry.count;
};

const isLocked = (key, ttlMs = TTL_MS) => failureCount(key, ttlMs) >= MAX_FAILURES;

const recordFailure = (key, ttlMs = TTL_MS) => {
  const count = failureCount(key, ttlMs);
  failures.set(key, { count: count + 1, firstAt: failures.get(key)?.firstAt ?? Date.now() });
};

// A fresh code (or a success) starts the count again.
const clearFailures = (key) => failures.delete(key);

module.exports = { isLocked, recordFailure, clearFailures, MAX_FAILURES };
