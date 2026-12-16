// /api/v1/game-switch: every game's on/off state for the player site, and
// the admin's switches (turning one off refunds its open bets at once).
const express = require("express");
const { StatusCodes } = require("http-status-codes");

const { requireAdmin } = require("../../../middleware/authenticate");
const { listSwitches, setSwitch } = require("./game-switch");

const router = express.Router();
// Public: the lobby marks switched-off games.
router.get("/", async (req, res) => {
  const rows = await listSwitches();
  res.json({ status: true, data: Object.fromEntries(rows.map((row) => [row.key, row.on])) });
});

const adminRouter = express.Router();
adminRouter.use(requireAdmin);
adminRouter.get("/", async (req, res) => res.json({ status: true, data: await listSwitches() }));
adminRouter.put("/:game", async (req, res) => {
  if (typeof req.body.on !== "boolean") return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Send on: true or false." });
  const { error, data } = await setSwitch(req.params.game, req.body.on, { reason: req.body.reason, by: req.user?.userId });
  if (error) return res.status(StatusCodes.NOT_FOUND).json({ status: false, message: error });
  const { count, amount, players } = data.refunded;
  const message = data.on
    ? `${data.name} is on.`
    : `${data.name} is off.${count ? ` Refunded ${count} open bet${count === 1 ? "" : "s"} (₹${amount.toFixed(2)}) to ${players} player${players === 1 ? "" : "s"}.` : " No open bets to refund."}`;
  res.json({ status: true, message, data });
});

module.exports = { router, adminRouter };
