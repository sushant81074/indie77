// Requests and server errors (5xx) over the last 15 minutes, in one-minute
// buckets, for the provider's control panel (GET /platform/info), which raises
// an alert when a panel starts failing. In memory, per instance.
const MINUTES = 15;
const buckets = new Map();

const minute = () => Math.floor(Date.now() / 60000);

const bucket = (m) => {
  let row = buckets.get(m);
  if (!row) {
    row = { requests: 0, errors: 0 };
    buckets.set(m, row);
    for (const key of buckets.keys()) if (key <= m - MINUTES) buckets.delete(key);
  }
  return row;
};

/** Counts every API request once it has been answered. */
const requestStats = (req, res, next) => {
  res.once("finish", () => {
    const row = bucket(minute());
    row.requests += 1;
    if (res.statusCode >= 500) row.errors += 1;
  });
  next();
};

/** { requests, errors } over the last 15 minutes. */
const recent = () => {
  const from = minute() - MINUTES + 1;
  let requests = 0;
  let errors = 0;
  for (const [m, row] of buckets) {
    if (m < from) continue;
    requests += row.requests;
    errors += row.errors;
  }
  return { requests, errors };
};

module.exports = { requestStats, recent };
