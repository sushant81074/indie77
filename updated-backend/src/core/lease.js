const crypto = require("crypto");
const mongoose = require("mongoose");

const DUPLICATE_KEY = 11000;
const OWNER = `${process.pid}-${crypto.randomBytes(4).toString("hex")}`;

const leases = () => mongoose.connection.db.collection("job_leases");

/**
 * Whether this process holds the named lease, taking or renewing it for
 * `ttlMs`. Only one instance holds a lease at a time; if its holder stops
 * renewing it, another instance takes it over once it expires.
 */
const holdLease = async (name, ttlMs) => {
  const now = new Date();
  try {
    const lease = await leases().findOneAndUpdate(
      { _id: name, $or: [{ owner: OWNER }, { expiresAt: { $lt: now } }] },
      { $set: { owner: OWNER, expiresAt: new Date(now.getTime() + ttlMs) } },
      { upsert: true, returnDocument: "after" }
    );
    return (lease?.value ?? lease)?.owner === OWNER;
  } catch (error) {
    // Upserting a lease someone else holds collides on _id.
    if (error.code === DUPLICATE_KEY) return false;
    throw error;
  }
};

module.exports = { holdLease, OWNER };
