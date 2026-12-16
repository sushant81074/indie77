/**
 * For a query whose page can't work without its data (a game's settings or
 * bet options): an unsuccessful reply becomes a failure, which the query
 * client retries, instead of being kept as "no data" until a reload.
 */
export const requireOk = (fetch, what = "This data") => async (...args) => {
  const res = await fetch(...args);
  if (res?.status || res?.success) return res;
  throw new Error(res?.message ?? `${what} couldn't be loaded.`);
};
