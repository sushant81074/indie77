const express = require("express");

const { authenticateUser } = require("../../middleware/authenticate");
const auth = require("./auth.controller");
const { refuseBlocked } = require("../../core/blocklist");

const router = express.Router();

router.post("/register", refuseBlocked, auth.register);
// Sign-up with a number verified by Firebase (services/phone-verify.service.js).
router.post("/register-phone", auth.registerWithPhone);
router.post("/login-phone", auth.loginWithPhone);
router.post("/reset-password-phone", auth.resetPasswordWithPhone);
router.post("/login-email", refuseBlocked, auth.loginWithEmail);
router.post("/login-mobile", refuseBlocked, auth.loginWithMobile);
router.post("/forget-password-otp-verify", refuseBlocked, auth.verifyResetOtp);
router.post("/reset-password", refuseBlocked, auth.resetPassword);
router.post("/forgot-password", refuseBlocked, auth.forgotPassword);
router.post("/register-login", refuseBlocked, auth.registerLogin);
router.post("/verify-otp", refuseBlocked, auth.verifyOtp);
router.delete("/logout", authenticateUser, auth.logout);
router.post("/refresh", auth.refresh);
router.post("/resend-otp", refuseBlocked, auth.resendOtp);

module.exports = router;
