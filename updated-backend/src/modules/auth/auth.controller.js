const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const validator = require("validator");
const { StatusCodes } = require("http-status-codes");

const { clearFailures, isLocked, recordFailure } = require("../../core/attempts");
const { BadRequestError, UnauthenticatedError } = require("../../core/errors");
const { hasErrors, rejectForm } = require("../../core/http");
const { disconnectSession } = require("../../core/realtime");
const { endSession } = require("../../core/secure-channel");
const { CHANNEL_REQUIRED, addSession, openChannel, replaceSession, reuseOrCreateSession } = require("../../core/session");
const { issueSessionTokens, tokenUserOf, verifyJWT } = require("../../core/tokens");
const Admin = require("../../models/admin.model");
const PaymentSetting = require("../../models/payment-setting.model");
const Token = require("../../models/token.model");
const User = require("../../models/user.model");
const site = require("../../core/site");
const WalletTransaction = require("../../models/wallet-transaction.model");
const { otpFor, randomOtp, sendOtp } = require("../../services/sms.service");
const { banMessage, isBanned, liftIfExpired } = require("../../services/ban.service");
const blocklist = require("../../core/blocklist");
const { credit } = require("../../services/wallet.service");
const phoneVerify = require("../../services/phone-verify.service");

const OTP_TTL_MS = 6 * 60 * 1000;
const RESET_TTL_MS = 10 * 60 * 1000;

const randomToken = (bytes = 40) => crypto.randomBytes(bytes).toString("hex");
const md5 = (value) => crypto.createHash("md5").update(value).digest("hex");
const maskedMobile = (mobile) => `xxx-xxx-${mobile.substring(6)}`;

// Failed-guess counters for the sign-in and password-reset codes.
const otpKey = (mobile) => `otp:${mobile}`;
// Wrong passwords per account (5 an hour, then the account's password login waits).
const passwordKey = (login) => `password:${String(login).toLowerCase()}`;
const TOO_MANY_PASSWORDS = "Too many incorrect passwords. Please try again in an hour or reset your password.";
const resetKey = (mobile) => `reset:${mobile}`;
const TOO_MANY_ATTEMPTS = "Too many incorrect attempts. Please request a new OTP.";
// The token issued after the reset OTP is verified (never the OTP itself).
const RESET_TOKEN_PATTERN = /^[0-9a-f]{32}$/;

const REFERRAL_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const randomReferralCode = () => Array.from({ length: 8 }, () => REFERRAL_ALPHABET.charAt(Math.floor(Math.random() * REFERRAL_ALPHABET.length))).join("");

const uniqueReferralCode = async () => {
  let code;
  do code = randomReferralCode();
  while (await User.exists({ referral_code: code }));
  return code;
};

/**
 * Answers a banned player's login (after their password or OTP checked out,
 * so a ban never tells strangers anything) and returns true. A temporary ban
 * that has run out is lifted instead, and the login goes ahead.
 */
const refuseBanned = async (res, user) => {
  // The account's own number or email is on the provider's blocklist: banned now.
  const listed = await blocklist.enforce(user);
  if (listed) Object.assign(user, { status: false, ban: listed });
  if (user.status !== false) return false;
  if (await liftIfExpired(user)) {
    user.status = true;
    user.ban = null;
    return false;
  }
  res.status(StatusCodes.FORBIDDEN).json({
    status: false,
    code: "ACCOUNT_BANNED",
    message: banMessage(user.ban),
    ban: { reason: user.ban?.reason ?? null, until: user.ban?.until ?? null },
  });
  return true;
};

const settingAmount = async (type) => (await PaymentSetting.findOne({ type }))?.commission || 0;

// Players get their accounts from the admin panel unless it opens sign-up (core/site.js).
const SIGNUP_CLOSED = "New accounts are made by the admin. Ask your admin or agent for one.";
// With Firebase set up, new numbers sign up only through POST /auth/register-phone.
const PHONE_VERIFY_REQUIRED = { status: false, code: "PHONE_VERIFY_REQUIRED", message: "Sign up with your mobile number: we send you a code to verify it." };
// With Firebase set up, every code comes from Firebase, never Fazpass. OTP login and forgot
// password then only say the number may go ahead (so no SMS is paid for numbers without an
// account), and the site sends the code with Firebase; the proof comes back through
// /auth/login-phone or /auth/reset-password-phone.
const FIREBASE_CODES = { status: true, firebase: true, message: "We'll text you a code." };

// OTP login: sends an OTP to an existing (or new) number.
const registerLogin = async (req, res) => {
  const { mobile } = req.body;
  const verificationToken = randomToken();
  const otp = otpFor(mobile);
  const otp_expire = Date.now() + OTP_TTL_MS;

  const existing = await User.findOne({ mobile });
  // A new number is a sign-up: only while the panel lets players sign up themselves.
  if (!existing && !(await site.signupOpen())) return res.status(StatusCodes.FORBIDDEN).json({ status: false, code: "SIGNUP_CLOSED", message: SIGNUP_CLOSED });
  if (phoneVerify.enabled()) {
    // An unfinished sign-up is not an account: it signs up with a Firebase code first.
    if (!existing?.isVerified) return res.status(StatusCodes.BAD_REQUEST).json(PHONE_VERIFY_REQUIRED);
    if (await refuseBanned(res, existing)) return;
    return res.status(StatusCodes.OK).json(FIREBASE_CODES);
  }
  if (existing) {
    Object.assign(existing, { otp, verificationToken, otp_expire });
    await existing.save();
  } else {
    await User.create({ name: null, email: null, mobile, otp, otp_expire, role: "user", verificationToken });
  }

  clearFailures(otpKey(mobile));
  await sendOtp({ mobile, otp });
  res.status(StatusCodes.OK).json({
    message: ` Success! Verify from Fazpass Whatsapp OTP sent to ${maskedMobile(mobile)}`,
    verificationToken,
    status: true,
  });
};

// Completes registration / OTP login. First verification pays the referrer.
const verifyOtp = async (req, res) => {
  const { verificationToken, mobile, otp } = req.body;
  const user = await User.findOne({ mobile });
  if (!user) throw new BadRequestError("User not exist.");
  if (user.verificationToken !== verificationToken) throw new BadRequestError("Verification token not valid.");
  if (user.otp_expire < Date.now()) throw new BadRequestError("OTP has been expired.");
  if (isLocked(otpKey(mobile))) throw new BadRequestError(TOO_MANY_ATTEMPTS);
  if (String(user.otp) !== String(otp)) {
    recordFailure(otpKey(mobile));
    throw new BadRequestError("OTP does not match.");
  }
  clearFailures(otpKey(mobile));
  // A banned account is refused whether or not it was ever verified (verifying would let it in).
  if (await refuseBanned(res, user)) return;

  let isNewUser = false;
  if (user.isVerified === false) {
    Object.assign(user, { isVerified: true, status: true, verified: Date.now() });
    if (user.referred_by !== null) {
      const referrer = await User.findOne({ referral_code: user.referred_by });
      if (referrer) await credit(referrer._id, await settingAmount("referalAmount"), "referal", false);
    }
    isNewUser = true;
  }

  user.otp_expire = Date.now();
  user.verificationToken = "";
  await user.save();

  const channel = await openChannel(req, user, "user");
  if (!channel) return res.status(StatusCodes.BAD_REQUEST).json(CHANNEL_REQUIRED);
  const session = await addSession(req, res, user, channel);
  res.status(StatusCodes.OK).json({
    user: session.tokenUser,
    access_token: session.accessTokenJWT,
    referesh_token: session.refreshTokenJWT,
    sid: session.sid,
    server_key: session.serverKey,
    server_time: Date.now(),
    status: true,
    is_new_user: isNewUser,
    message: "Auth Success",
  });
};

const resendOtp = async (req, res) => {
  if (phoneVerify.enabled()) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, code: "FIREBASE_CODES", message: "Reload the page and ask for a new code." });
  const { verificationToken, mobile } = req.body;
  const user = await User.findOne({ mobile });
  if (!user) throw new BadRequestError("User not exist.");
  if (user.verificationToken !== verificationToken) throw new BadRequestError("Verification token not valid.");

  const otp = otpFor(mobile);
  const nextToken = randomToken();
  Object.assign(user, { otp, verificationToken: nextToken, otp_expire: Date.now() + OTP_TTL_MS });
  await user.save();

  clearFailures(otpKey(mobile));
  await sendOtp({ mobile, otp });
  res.status(StatusCodes.OK).json({ message: `OTP resent to ${maskedMobile(mobile)}`, verificationToken: nextToken, status: true });
};

const logout = async (req, res) => {
  await Token.findOneAndDelete({ user: req.user.userId });
  await endSession(req.channel.sid);
  await User.updateOne({ _id: req.user.userId, active_session: req.channel.sid }, { $set: { active_session: null } });
  disconnectSession(req.channel.sid);
  const expired = { httpOnly: true, expires: new Date(Date.now()) };
  res.cookie("accessToken", "logout", expired);
  res.cookie("refreshToken", "logout", expired);
  res.status(StatusCodes.OK).json({ message: "user logged out!", status: true });
};

/**
 * POST /auth/refresh { refresh_token }: a new 6-hour access token and 2-day
 * refresh token for the same session. Sealed like every signed-in request
 * (the run-out access token still names the session), so a refresh token on
 * its own is no use to anyone. Refused once the session has ended (logout, a
 * newer login, a ban) or the refresh token has run out.
 */
const refresh = async (req, res) => {
  const ended = () => new UnauthenticatedError("Your session has ended. Please log in again.", "SESSION_ENDED");
  if (!req.channel) throw ended();
  let payload;
  try {
    payload = verifyJWT(String(req.body?.refresh_token ?? ""));
  } catch {
    throw ended();
  }
  const accountId = String(payload.user?.userId ?? "");
  if (payload.sid !== req.channel.sid || accountId !== req.channel.account || !payload.refreshToken) throw ended();
  const stored = await Token.findOne({ refreshToken: payload.refreshToken, user: accountId }).select("isValid").lean();
  if (!stored?.isValid) throw ended();
  if (req.channel.kind === "user") {
    const account = await User.findById(accountId).select("status ban is_deleted active_session mobile email").lean();
    if (!account || account.is_deleted) throw ended();
    const listed = await blocklist.enforce(account);
    if (listed) throw new UnauthenticatedError(banMessage(listed), "ACCOUNT_BANNED");
    if (account.status === false) {
      if (isBanned(account)) throw new UnauthenticatedError(banMessage(account.ban), "ACCOUNT_BANNED");
      throw ended();
    }
    if (account.active_session !== req.channel.sid) throw new UnauthenticatedError("You signed in on another device.", "SESSION_REPLACED");
  } else if (!(await Admin.exists({ _id: accountId, delete_status: { $ne: true } }))) throw ended();
  const { accessTokenJWT, refreshTokenJWT } = issueSessionTokens({ res, user: payload.user, refreshToken: payload.refreshToken, sid: payload.sid });
  res.status(StatusCodes.OK).json({ status: true, access_token: accessTokenJWT, referesh_token: refreshTokenJWT });
};

const forgotPassword = async (req, res) => {
  const { mobile } = req.body;
  if (!mobile) throw new BadRequestError("Please provide valid mobile");

  const user = await User.findOne({ mobile, isVerified: true });
  if (!user) return res.status(StatusCodes.BAD_REQUEST).json({ message: "Mobile not registered", status: false });
  if (phoneVerify.enabled()) return res.status(StatusCodes.OK).json(FIREBASE_CODES);

  const passwordToken = randomOtp();
  const verificationToken = randomToken();
  await User.updateOne({ mobile }, { passwordToken, verificationToken, passwordTokenExpirationDate: new Date(Date.now() + RESET_TTL_MS) });

  clearFailures(resetKey(mobile));
  await sendOtp({ mobile, otp: passwordToken });
  res.status(StatusCodes.OK).json({ message: "OTP sent successfully", verificationToken, status: true });
};

const register = async (req, res) => {
  if (!(await site.signupOpen())) return res.status(StatusCodes.FORBIDDEN).json({ status: false, code: "SIGNUP_CLOSED", message: SIGNUP_CLOSED });
  if (phoneVerify.enabled()) return res.status(StatusCodes.BAD_REQUEST).json(PHONE_VERIFY_REQUIRED);
  const { referral_code, mobile, email, password, confirm_password, dialCode, tandc, name, username } = req.body;

  const formErrors = {};
  if (await User.exists({ mobile, isVerified: true })) {
    formErrors.mobile = "Mobile number already exists. Kindly do login.";
  }

  let referred_by = null;
  let agent = null;
  if (referral_code) {
    const code = String(referral_code).trim();
    if (await User.exists({ referral_code: code })) referred_by = code;
    // An agent's code: the player becomes that agent's.
    else if ((agent = await Admin.findOne({ agent_code: code.toUpperCase(), role: "agent", delete_status: { $ne: true } }).select("_id").lean())) referred_by = null;
    else formErrors.referral_code = "Referral code user does not exist.";
  }

  if (!password) formErrors.password = "Password is required.";
  else if (password.length < 8) formErrors.password = "Password must be at least 8 characters long.";

  if (!confirm_password) formErrors.confirm_password = "Confirm password is required.";
  else if (confirm_password !== password) formErrors.confirm_password = "Confirm password does not match.";

  if (!tandc || tandc !== 1) formErrors.tandc = "You must accept the Terms & Conditions.";
  if (!dialCode) formErrors.dialCode = "Dial code is required.";

  if (hasErrors(formErrors)) return rejectForm(res, formErrors, "Validation error occurred.");

  const otp = otpFor(mobile);
  const verificationToken = randomToken();
  const bonusAmount = await settingAmount("bonus");

  const userData = {
    referred_by,
    agent: agent?._id ?? null,
    referral_code: await uniqueReferralCode(),
    email,
    mobile,
    password,
    dial_code: dialCode,
    otp,
    otp_expire: Date.now() + OTP_TTL_MS,
    role: "user",
    verificationToken,
    bonus_wallet_balance: bonusAmount,
  };
  if (name) userData.name = name;
  if (username !== undefined && username !== null) userData.username = username;

  // Re-registering an unverified number refreshes its details. The model's
  // update hook hashes the password.
  const result = await User.updateOne({ mobile }, userData, { upsert: true });
  if (result.upsertedId) {
    await WalletTransaction.create({
      user_id: result.upsertedId,
      amount_type: "cr",
      amount: bonusAmount,
      balance_before: 0,
      balance_after: bonusAmount,
      transaction_type: "bonus",
      is_withdrawable: false,
      wallet_type: "bonus",
    });
  }

  clearFailures(otpKey(mobile));
  await sendOtp({ mobile, otp });
  res.status(StatusCodes.CREATED).json({
    message: "Registration successful. Verify from Fazpass Whatsapp Please login to receive OTP",
    verificationToken,
    status: true,
  });
};

/**
 * POST /auth/register-phone — sign-up with a mobile number verified by Firebase:
 * { id_token, password, confirm_password, referral_code?, tandc: 1, client_key }. The number comes
 * only from the token (services/phone-verify.service.js). Makes a verified player and signs them in.
 */
const registerWithPhone = async (req, res) => {
  if (!(await site.signupOpen())) return res.status(StatusCodes.FORBIDDEN).json({ status: false, code: "SIGNUP_CLOSED", message: SIGNUP_CLOSED });
  if (!phoneVerify.enabled()) return res.status(StatusCodes.SERVICE_UNAVAILABLE).json({ status: false, code: "PHONE_VERIFY_OFF", message: "Phone verification is not set up on this panel." });
  const { id_token, password, confirm_password, referral_code, tandc } = req.body ?? {};

  const formErrors = {};
  if (!password) formErrors.password = "Password is required.";
  else if (typeof password !== "string" || password.length < 8) formErrors.password = "Password must be at least 8 characters long.";
  else if (password.length > 200) formErrors.password = "That password is too long.";
  if (confirm_password !== password) formErrors.confirm_password = "Confirm password does not match.";
  if (!tandc || Number(tandc) !== 1) formErrors.tandc = "You must accept the Terms & Conditions.";

  let referred_by = null;
  let agent = null;
  if (referral_code) {
    const code = String(referral_code).trim();
    if (await User.exists({ referral_code: code })) referred_by = code;
    else if ((agent = await Admin.findOne({ agent_code: code.toUpperCase(), role: "agent", delete_status: { $ne: true } }).select("_id").lean())) referred_by = null;
    else formErrors.referral_code = "Referral code user does not exist.";
  }
  if (hasErrors(formErrors)) return rejectForm(res, formErrors, "Validation error occurred.");

  let phone;
  try {
    phone = await phoneVerify.verifiedPhone(id_token);
  } catch (error) {
    if (error instanceof phoneVerify.PhoneVerifyError) return rejectForm(res, { mobile: error.message }, error.message);
    throw error;
  }
  const { mobile, dialCode } = phone;
  if (await blocklist.isBlocked({ mobile })) return rejectForm(res, { mobile: "This number can't be used here." }, "This number can't be used here.");
  const existing = await User.findOne({ mobile }).select("isVerified").lean();
  if (existing?.isVerified) return res.status(StatusCodes.CONFLICT).json({ status: false, code: "MOBILE_TAKEN", message: "This number already has an account. Log in instead." });
  // An unfinished sign-up (never verified) gives way.
  if (existing) await User.deleteOne({ _id: existing._id, isVerified: { $ne: true } });

  const bonusAmount = await settingAmount("bonus");
  const user = await User.create({
    name: null,
    email: null,
    mobile,
    dial_code: dialCode,
    password,
    role: "user",
    referred_by,
    agent: agent?._id ?? null,
    referral_code: await uniqueReferralCode(),
    bonus_wallet_balance: bonusAmount,
    isVerified: true,
    status: true,
    verified: Date.now(),
  });
  await WalletTransaction.create({ user_id: user._id, amount_type: "cr", amount: bonusAmount, balance_before: 0, balance_after: bonusAmount, transaction_type: "bonus", is_withdrawable: false, wallet_type: "bonus" });
  if (referred_by) {
    const referrer = await User.findOne({ referral_code: referred_by });
    if (referrer) await credit(referrer._id, await settingAmount("referalAmount"), "referal", false);
  }

  const channel = await openChannel(req, user, "user");
  if (!channel) return res.status(StatusCodes.BAD_REQUEST).json(CHANNEL_REQUIRED);
  const session = await addSession(req, res, user, channel);
  res.status(StatusCodes.CREATED).json({
    user: session.tokenUser,
    access_token: session.accessTokenJWT,
    referesh_token: session.refreshTokenJWT,
    sid: session.sid,
    server_key: session.serverKey,
    server_time: Date.now(),
    status: true,
    is_new_user: true,
    message: "Account created",
  });
};

const loginWithEmail = async (req, res) => {
  const { email, password } = req.body;

  const formErrors = {};
  if (!email) formErrors.email = "Email is required.";
  else if (!validator.isEmail(email)) formErrors.email = "Email id is not valid.";
  if (!password) formErrors.password = "Password is required.";
  if (hasErrors(formErrors)) return rejectForm(res, formErrors);

  if (isLocked(passwordKey(email))) return rejectForm(res, { password: TOO_MANY_PASSWORDS });
  const user = await User.findOne({ email });
  if (!user) return rejectForm(res, { email: "Email id does not exit." });
  if (!(await user.comparePassword(password))) {
    recordFailure(passwordKey(email));
    return rejectForm(res, { password: "Password does not exit." });
  }
  clearFailures(passwordKey(email));
  if (!user.isVerified) return rejectForm(res, { email: "User account does not verify." });
  if (await refuseBanned(res, user)) return;

  const channel = await openChannel(req, user, "user");
  if (!channel) return res.status(StatusCodes.BAD_REQUEST).json(CHANNEL_REQUIRED);
  const session = await reuseOrCreateSession(req, res, user, channel);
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

const loginWithMobile = async (req, res) => {
  const { mobile, password } = req.body;

  const formErrors = {};
  if (!mobile) formErrors.mobile = "Mobile Number is required.";
  if (!password) formErrors.password = "Password is required.";
  if (hasErrors(formErrors)) {
    return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Validation Error occurs.", formErrors });
  }

  if (isLocked(passwordKey(mobile))) return res.status(StatusCodes.TOO_MANY_REQUESTS).json({ status: false, message: TOO_MANY_PASSWORDS });
  const user = await User.findOne({ mobile });
  if (!user?.isVerified) {
    return res.status(StatusCodes.BAD_REQUEST).json({
      status: false,
      message: "User either does not exist or not verified or is not active",
    });
  }
  if (!user.password) {
    return res.status(StatusCodes.UNPROCESSABLE_ENTITY).json({ status: false, message: "Invalid Format Of User-" });
  }
  if (!(await bcrypt.compare(password, user.password))) {
    recordFailure(passwordKey(mobile));
    return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Incorrect Password" });
  }
  clearFailures(passwordKey(mobile));
  if (await refuseBanned(res, user)) return;

  const channel = await openChannel(req, user, "user");
  if (!channel) return res.status(StatusCodes.BAD_REQUEST).json(CHANNEL_REQUIRED);
  const session = await replaceSession(req, res, user, channel);
  res.status(StatusCodes.OK).json({
    status: true,
    message: "Auth Success",
    is_new_user: false,
    user: { ...tokenUserOf(user), email: user.email || null, mobile },
    access_token: session.accessTokenJWT,
    referesh_token: session.refreshTokenJWT,
    sid: session.sid,
    server_key: session.serverKey,
    server_time: Date.now(),
  });
};

// Exchanges the reset OTP for a short-lived password-reset token.
const verifyResetOtp = async (req, res) => {
  const { mobile, otp } = req.body;
  const user = await User.findOne({ mobile, status: true });
  if (!user) throw new BadRequestError("User not exist.");
  if (isLocked(resetKey(mobile))) throw new BadRequestError(TOO_MANY_ATTEMPTS);
  if (!user.passwordToken || RESET_TOKEN_PATTERN.test(user.passwordToken) || String(user.passwordToken) !== String(otp)) {
    recordFailure(resetKey(mobile));
    throw new BadRequestError("OTP does not match.");
  }
  if (user.passwordTokenExpirationDate && user.passwordTokenExpirationDate < new Date()) {
    throw new BadRequestError("OTP has been expired.");
  }

  clearFailures(resetKey(mobile));
  user.passwordToken = md5(randomToken(70));
  user.passwordTokenExpirationDate = new Date(Date.now() + RESET_TTL_MS);
  await user.save();

  res.status(StatusCodes.OK).json({
    message: "Reset password has been valid for next 10 minutes only.",
    password_token: user.passwordToken,
    status: true,
  });
};

const resetPassword = async (req, res) => {
  const { token, mobile, password } = req.body;

  const formErrors = {};
  if (!mobile) formErrors.mobile = "Mobile is required.";
  if (!password) formErrors.password = "Password is required.";
  if (!token) formErrors.token = "Reset password token is required.";
  if (hasErrors(formErrors)) return rejectForm(res, formErrors);

  const user = await User.findOne({ mobile, status: true });
  if (!user) {
    return res.status(StatusCodes.BAD_REQUEST).json({
      message: "Validation error occurs. ",
      formErrors: { mobile: "User does not exits." },
      status: true,
    });
  }
  const tokenValid =
    !isLocked(resetKey(mobile)) && RESET_TOKEN_PATTERN.test(String(token)) && user.passwordToken === token && user.passwordTokenExpirationDate > new Date();
  if (!tokenValid) {
    recordFailure(resetKey(mobile));
    return res.status(StatusCodes.BAD_REQUEST).json({
      message: "Validation error occurs. ",
      formErrors: { passwordToken: "Reset password token has been expired or not valid." },
      status: true,
    });
  }

  clearFailures(resetKey(mobile));
  Object.assign(user, { password, passwordToken: null, passwordTokenExpirationDate: null });
  await user.save();
  res.status(StatusCodes.OK).json({ message: "reset password successfully", status: true });
};

const NO_ACCOUNT = { status: false, code: "NO_ACCOUNT", message: "This number has no account. Sign up first." };

/** The number Firebase verified (id_token), or null once the refusal has been sent. */
const phoneProof = async (res, idToken) => {
  if (!phoneVerify.enabled()) {
    res.status(StatusCodes.SERVICE_UNAVAILABLE).json({ status: false, code: "PHONE_VERIFY_OFF", message: "Phone verification is not set up on this panel." });
    return null;
  }
  try {
    return await phoneVerify.verifiedPhone(idToken);
  } catch (error) {
    if (!(error instanceof phoneVerify.PhoneVerifyError)) throw error;
    res.status(StatusCodes.BAD_REQUEST).json({ status: false, code: "PHONE_VERIFY_FAILED", message: error.message });
    return null;
  }
};

/** POST /auth/login-phone { id_token, client_key }: log in with a Firebase code instead of the password. */
const loginWithPhone = async (req, res) => {
  const phone = await phoneProof(res, req.body?.id_token);
  if (!phone) return;
  const { mobile } = phone;
  const user = await User.findOne({ mobile });
  if (!user?.isVerified) return res.status(StatusCodes.NOT_FOUND).json(NO_ACCOUNT);
  if (await refuseBanned(res, user)) return;
  clearFailures(passwordKey(mobile));

  const channel = await openChannel(req, user, "user");
  if (!channel) return res.status(StatusCodes.BAD_REQUEST).json(CHANNEL_REQUIRED);
  const session = await replaceSession(req, res, user, channel);
  res.status(StatusCodes.OK).json({
    status: true,
    message: "Auth Success",
    is_new_user: false,
    user: { ...tokenUserOf(user), email: user.email || null, mobile },
    access_token: session.accessTokenJWT,
    referesh_token: session.refreshTokenJWT,
    sid: session.sid,
    server_key: session.serverKey,
    server_time: Date.now(),
  });
};

/** POST /auth/reset-password-phone { id_token, password }: a new password for the number Firebase verified. */
const resetPasswordWithPhone = async (req, res) => {
  const { password } = req.body ?? {};
  const formErrors = {};
  if (!password) formErrors.password = "Password is required.";
  else if (typeof password !== "string" || password.length < 8) formErrors.password = "Password must be at least 8 characters long.";
  else if (password.length > 200) formErrors.password = "That password is too long.";
  if (hasErrors(formErrors)) return rejectForm(res, formErrors, "Validation error occurred.");

  const phone = await phoneProof(res, req.body?.id_token);
  if (!phone) return;
  const user = await User.findOne({ mobile: phone.mobile, isVerified: true });
  if (!user) return res.status(StatusCodes.NOT_FOUND).json(NO_ACCOUNT);
  Object.assign(user, { password, passwordToken: null, passwordTokenExpirationDate: null });
  await user.save();
  clearFailures(passwordKey(phone.mobile));
  clearFailures(resetKey(phone.mobile));
  res.status(StatusCodes.OK).json({ status: true, message: "Your password has been changed. Log in with the new one." });
};

module.exports = {
  loginWithPhone,
  resetPasswordWithPhone,
  registerLogin,
  verifyOtp,
  resendOtp,
  logout,
  refresh,
  forgotPassword,
  register,
  registerWithPhone,
  loginWithEmail,
  loginWithMobile,
  verifyResetOtp,
  resetPassword,
};
