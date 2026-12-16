const crypto = require("crypto");
const { EventEmitter } = require("events");

const config = require("../config/env");

// Messages between API instances (e.g. "drop this player's live connections").
//
// One instance (the default): delivered in process. Several instances behind
// a load balancer: set CLUSTER_BUS=redis and every instance receives every
// message through Redis pub/sub. Each message carries the sender's id, so a
// sender can skip its own copy when it has already acted locally.
const INSTANCE = `${process.pid}-${crypto.randomBytes(4).toString("hex")}`;
const PREFIX = "logo:bus:";
const local = new EventEmitter();
local.setMaxListeners(50);

let publisher;
let subscriber;
const subscribed = new Set();

const redisClient = () => {
  const asyncRedis = require("async-redis");
  const client = asyncRedis.createClient(config.redis);
  client.on("error", (error) => console.error("Bus Redis error:", error.message));
  return client;
};

const ensureSubscriber = () => {
  if (subscriber) return subscriber;
  subscriber = redisClient();
  subscriber.on("message", (channel, text) => {
    if (!channel.startsWith(PREFIX)) return;
    let message;
    try {
      message = JSON.parse(text);
    } catch {
      return;
    }
    local.emit(channel.slice(PREFIX.length), message);
  });
  return subscriber;
};

/** Sends `message` to every instance's `topic` handlers (this one's too). */
const publish = async (topic, message) => {
  const envelope = { ...message, from: INSTANCE };
  if (config.clusterBus !== "redis") {
    setImmediate(() => local.emit(topic, envelope));
    return;
  }
  publisher ??= redisClient();
  await publisher.publish(PREFIX + topic, JSON.stringify(envelope));
};

/** Runs `handler(message)` for every message on `topic`. */
const subscribe = (topic, handler) => {
  local.on(topic, handler);
  if (config.clusterBus === "redis" && !subscribed.has(topic)) {
    subscribed.add(topic);
    ensureSubscriber().subscribe(PREFIX + topic);
  }
};

module.exports = { publish, subscribe, INSTANCE };
