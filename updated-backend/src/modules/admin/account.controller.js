const bcrypt = require("bcryptjs");
const { body, validationResult } = require("express-validator");
const { StatusCodes } = require("http-status-codes");

const { clearFailures, isLocked, recordFailure } = require("../../core/attempts");

const ADMIN_LOCK_MS = 5 * 60 * 1000;
const { hasErrors, rejectForm } = require("../../core/http");
const { endSession } = require("../../core/secure-channel");
const { CHANNEL_REQUIRED, openChannel, reuseOrCreateSession } = require("../../core/session");
const { currentState } = require("../../core/platform");
const Admin = require("../../models/admin.model");
const Token = require("../../models/token.model");

const login = async (req, res) => {
  // The provider's switch (core/platform.js): a locked panel's admins can't sign in.
  const state = await currentState();
  if (state.level !== "active") return res.status(state.level === "suspended" ? StatusCodes.SERVICE_UNAVAILABLE : StatusCodes.LOCKED).json({ status: false, code: "PANEL_LOCKED", message: state.message });
  const { email, password } = req.body;
  const formErrors = {};
  if (!email) formErrors.email = "email is required.";
  if (!password) formErrors.password = "Password is required.";
  if (hasErrors(formErrors)) return rejectForm(res, formErrors);

  // 5 wrong passwords lock the admin login for 5 minutes.
  const lockKey = `admin-password:${String(email).toLowerCase()}`;
  if (isLocked(lockKey, ADMIN_LOCK_MS)) return res.status(StatusCodes.TOO_MANY_REQUESTS).json({ message: "Too many incorrect passwords. Try again in 5 minutes.", status: false });
  const admin = await Admin.findOne({ email, delete_status: { $ne: true } });
  if (!admin || !(await bcrypt.compare(String(password), admin.password))) {
    recordFailure(lockKey, ADMIN_LOCK_MS);
    return res.status(StatusCodes.BAD_REQUEST).json({ message: "Username Or Password Is Not Correct", status: false });
  }
  clearFailures(lockKey);

  const channel = await openChannel(req, admin, "admin");
  if (!channel) return res.status(StatusCodes.BAD_REQUEST).json(CHANNEL_REQUIRED);
  const session = await reuseOrCreateSession(req, res, admin, channel);
  if (!session) return rejectForm(res, { password: "Password does not exit." });

  res.status(StatusCodes.OK).json({
    user: session.tokenUser,
    access_token: session.accessTokenJWT,
    referesh_token: session.refreshTokenJWT,
    sid: session.sid,
    server_key: session.serverKey,
    server_time: Date.now(),
    status: true,
    message: "Auth Success",
  });
};

const logout = async (req, res) => {
  await Token.findOneAndDelete({ user: req.user.userId });
  await endSession(req.channel.sid);
  const expired = { httpOnly: true, expires: new Date(Date.now()) };
  res.cookie("accessToken", "logout", expired);
  res.cookie("refreshToken", "logout", expired);
  res.status(StatusCodes.OK).json({ message: "user logged out!", status: true });
};

// Changes the signed-in admin's own password, after checking the current one.
const changePassword = async (req, res) => {
  await Promise.all([
    body("oldPassword").notEmpty().withMessage("Current password is required").run(req),
    body("newPassword")
      .notEmpty()
      .withMessage("New password is required")
      .isLength({ min: 6 })
      .withMessage("Password must be at least 6 characters long")
      .run(req),
  ]);
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, errors: errors.array() });

  const admin = await Admin.findById(req.user.userId);
  if (!admin) return res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "Admin not found" });
  if (!(await bcrypt.compare(req.body.oldPassword, admin.password))) {
    return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Current password is incorrect" });
  }

  admin.password = await bcrypt.hash(req.body.newPassword, await bcrypt.genSalt(10));
  await admin.save();
  res.status(StatusCodes.OK).json({ status: true, message: "Password changed successfully" });
};

module.exports = { login, logout, changePassword };
