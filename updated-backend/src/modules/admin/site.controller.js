const { StatusCodes } = require("http-status-codes");

const site = require("../../core/site");
const { imageProblem, removeUpload, storeUpload } = require("../../core/uploads");
const { createPlayer, Refused } = require("../../services/player-accounts.service");

// The player site's banners, notice, lobby order, sign-up switch and help WhatsApp (core/site.js), and players made
// from the admin panel. Settings: owners and admins. Adding players: owners, admins, managers.

const by = (req) => (req.platform ? "provider" : req.admin?.id ?? null);
const refuse = (res, error) => {
  if (error instanceof site.Invalid) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: error.message });
  if (error instanceof Refused) return res.status(error.status).json({ status: false, message: error.message });
  throw error;
};

/** Everything the "Player site" page shows: the three settings and the games to arrange. */
const get = async (req, res) => {
  const [notice, lobby, signupOpen, help, banners] = await Promise.all([site.notice(), site.lobby(), site.signupOpen(), site.help(), site.banners()]);
  res.json({ status: true, data: { notice, lobby, signup: { open: signupOpen }, help, banners: banners.items, catalog: site.CATALOG } });
};

const saveNotice = async (req, res) => {
  try {
    res.json({ status: true, message: "Notice saved.", data: await site.setNotice(req.body, by(req)) });
  } catch (error) {
    refuse(res, error);
  }
};

const saveLobby = async (req, res) => {
  try {
    const lobby = await site.setLobby(req.body, by(req));
    res.json({ status: true, message: lobby ? "Lobby order saved." : "Back to the site's own order.", data: lobby });
  } catch (error) {
    refuse(res, error);
  }
};

const saveSignup = async (req, res) => {
  res.json({ status: true, message: req.body?.open ? "Players can sign up on the site." : "Sign-up closed: players get their accounts from the admin panel.", data: await site.setSignup(req.body, by(req)) });
};

/** The WhatsApp number for IDs and help: { whatsapp } ("" = the brand's support WhatsApp). */
const saveHelp = async (req, res) => {
  try {
    const help = await site.setHelp(req.body, by(req));
    res.json({ status: true, message: help.whatsapp ? `Players are sent to WhatsApp ${help.whatsapp}.` : "Players are sent to the brand's support WhatsApp.", data: help });
  } catch (error) {
    refuse(res, error);
  }
};

const MAX_BANNER_BYTES = 2 * 1024 * 1024;

/** Uploads a home banner: multipart image, with title and link (optional). The image goes to S3. */
const addBanner = async (req, res) => {
  const image = req.files?.image;
  const problem = imageProblem(image, { missing: "Choose the banner image.", tooLarge: "The banner image must be under 2 MB.", maxBytes: MAX_BANNER_BYTES });
  if (problem) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: problem });
  try {
    const text = await site.checkNewBanner(req.body ?? {});
    const location = await storeUpload(image, "banners");
    const saved = await site.addBanner({ image: location, ...text }, by(req));
    res.json({ status: true, message: "Banner added: players see it on the home page.", data: saved.items });
  } catch (error) {
    refuse(res, error);
  }
};

/** Saves the banners' order, titles, links and on/off: { items: [{ id, title, link, active }] }. */
const saveBanners = async (req, res) => {
  try {
    const saved = await site.saveBanners(req.body, by(req));
    res.json({ status: true, message: "Banners saved.", data: saved.items });
  } catch (error) {
    refuse(res, error);
  }
};

/** Deletes a banner and its image. */
const removeBanner = async (req, res) => {
  const removed = await site.removeBanner(req.params.id, by(req));
  if (!removed) return res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "That banner is already gone." });
  await removeUpload(removed.image).catch(() => false);
  res.json({ status: true, message: "Banner deleted." });
};

/** Adds a player: { name?, mobile, password, email?, agent? }. */
const addPlayer = async (req, res) => {
  try {
    const body = req.body ?? {};
    // Who made it (a manager's player counts towards that manager); a manager may only pick its own agents.
    const actor = req.platform ? null : req.admin?.id ?? null;
    const user = await createPlayer({ ...body, added_by: actor, manager: req.admin?.role === "manager" ? actor : null });
    res.status(StatusCodes.CREATED).json({
      status: true,
      message: "Player added.",
      data: { _id: String(user._id), name: user.name, mobile: user.mobile, email: user.email, referral_code: user.referral_code, agent: user.agent ? String(user.agent) : null },
    });
  } catch (error) {
    refuse(res, error);
  }
};

module.exports = { get, saveNotice, saveLobby, saveSignup, saveHelp, addBanner, saveBanners, removeBanner, addPlayer };
