const { StatusCodes } = require("http-status-codes");

const blocklist = require("../core/blocklist");
const Admin = require("../models/admin.model");
const User = require("../models/user.model");

// Players made from the admin panel (an owner, admin or manager adds them; players don't sign
// themselves up unless the panel opens sign-up). They sign in with the mobile and password.

const REFERRAL_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

class Refused extends Error {
  constructor(message, status = StatusCodes.BAD_REQUEST) {
    super(message);
    this.status = status;
  }
}

const uniqueReferralCode = async () => {
  let code;
  do code = Array.from({ length: 8 }, () => REFERRAL_ALPHABET.charAt(Math.floor(Math.random() * REFERRAL_ALPHABET.length))).join("");
  while ((await User.exists({ referral_code: code })) || (await Admin.exists({ agent_code: code })));
  return code;
};

/**
 * Makes a player: { name?, mobile, password, email?, agent? (an agent's id), added_by? (the admin
 * making it), manager? (when set, the agent must be this manager's) }. Throws Refused.
 */
const createPlayer = async ({ name, mobile, password, email, agent, added_by = null, manager = null } = {}) => {
  const number = String(mobile ?? "").trim();
  if (!/^[3-9]\d{9}$/.test(number)) throw new Refused("Give a 10-digit mobile number.");
  if (typeof password !== "string" || password.length < 8 || password.length > 200) throw new Refused("The password needs at least 8 characters.");
  const address = email == null || email === "" ? null : String(email).trim().toLowerCase();
  if (address && !/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{1,60}$/.test(address)) throw new Refused("That email isn't valid.");
  let agentId = null;
  if (agent) {
    const found = /^[a-f\d]{24}$/i.test(String(agent)) ? await Admin.findOne({ _id: agent, role: "agent", delete_status: { $ne: true } }).select("_id manager created_by").lean() : null;
    if (!found) throw new Refused("That agent wasn't found.");
    if (manager && String(found.manager ?? found.created_by) !== String(manager)) throw new Refused("Pick one of your own agents.");
    agentId = found._id;
  }
  if (await blocklist.isBlocked({ mobile: number, email: address })) throw new Refused("This number or email can't be used here.", StatusCodes.FORBIDDEN);
  const existing = await User.findOne({ mobile: number }).select("isVerified").lean();
  // An unfinished OTP sign-up (never verified) gives way to the account the admin makes.
  if (existing?.isVerified) throw new Refused("A player with this mobile number already exists.", StatusCodes.CONFLICT);
  if (existing) await User.deleteOne({ _id: existing._id, isVerified: { $ne: true } });
  if (address && (await User.exists({ email: address }))) throw new Refused("A player with this email already exists.", StatusCodes.CONFLICT);
  return User.create({
    name: String(name ?? "").trim().slice(0, 80) || null,
    mobile: number,
    email: address,
    password,
    dial_code: "+91",
    role: "user",
    isVerified: true,
    verified: Date.now(),
    referral_code: await uniqueReferralCode(),
    agent: agentId,
    added_by: added_by && /^[a-f\d]{24}$/i.test(String(added_by)) ? added_by : null,
  });
};

module.exports = { createPlayer, Refused, uniqueReferralCode };
