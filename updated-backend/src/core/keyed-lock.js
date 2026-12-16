// Serializes async work per key inside this process, e.g. so two requests
// arriving together can't both create "the next room" for a game.
const tails = new Map();

const withLock = (key, task) => {
  const previous = tails.get(key) ?? Promise.resolve();
  const run = previous.then(task, task);
  const tail = run.catch(() => {});
  tails.set(key, tail);
  tail.then(() => {
    if (tails.get(key) === tail) tails.delete(key);
  });
  return run;
};

module.exports = { withLock };
