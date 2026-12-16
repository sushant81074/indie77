import { http } from "@/api/client";
import { beginHandshake } from "@/lib/secure-channel";

/** Sends a login with this device's public key and keeps the derived key on success. */
const withHandshake = async (send) => {
  const handshake = await beginHandshake();
  const res = await send(handshake.clientKey);
  if (res?.status && res.server_key && res.sid) await handshake.finish(res);
  return res;
};

// Unauthenticated auth endpoints (backend routes/authRoutes.js)
export const authApi = {
  // Logins exchange keys for the encrypted channel (lib/secure-channel.js).
  loginWithMobile: ({ mobile, password }) =>
    withHandshake((client_key) => http.post("auth/login-mobile", { mobile, password, client_key }, { skipAuth: true })),

  loginWithEmail: ({ email, password }) =>
    withHandshake((client_key) => http.post("auth/login-email", { email, password, client_key }, { skipAuth: true })),

  register: (payload) => http.post("auth/register", payload, { skipAuth: true }),

  verifyRegistrationOtp: ({ mobile, verificationToken, otp }) =>
    withHandshake((client_key) => http.post("auth/verify-otp", { mobile, verificationToken, otp, client_key }, { skipAuth: true })),

  resendOtp: ({ mobile, verificationToken }) => http.post("auth/resend-otp", { mobile, verificationToken }, { skipAuth: true }),

  forgotPassword: ({ mobile }) => http.post("auth/forgot-password", { mobile }, { skipAuth: true }),

  verifyForgotPasswordOtp: ({ mobile, verificationToken, otp }) =>
    http.post("auth/forget-password-otp-verify", { mobile, verificationToken, otp }, { skipAuth: true }),

  resetPassword: ({ token, mobile, password }) => http.post("auth/reset-password", { token, mobile, password }, { skipAuth: true }),

  // OTP login: with Firebase on (res.firebase) the site sends the code itself; otherwise Fazpass did.
  registerLogin: ({ mobile }) => http.post("auth/register-login", { mobile }, { skipAuth: true }),

  // Firebase's proof of the number (an ID token) instead of our own codes.
  loginWithPhone: ({ idToken }) => withHandshake((client_key) => http.post("auth/login-phone", { id_token: idToken, client_key }, { skipAuth: true })),

  resetPasswordWithPhone: ({ idToken, password }) => http.post("auth/reset-password-phone", { id_token: idToken, password }, { skipAuth: true }),
};
