const axios = require("axios");
const jwt = require("jsonwebtoken");

const config = require("../config/env");

// Phone numbers are verified by Firebase (phone sign-in): the player site sends the code with
// the Firebase SDK, the player types it there, and Firebase hands the site an ID token for that
// number. We accept the number only from a token Google signed for our project. Checking the
// token needs only the project id (no service account): Google's public certificates are fetched
// and cached for as long as Google says.

const CERTS_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
let certs = null;
let certsUntil = 0;

const publicCerts = async () => {
  if (certs && Date.now() < certsUntil) return certs;
  const res = await axios.get(CERTS_URL, { timeout: 10000 });
  const maxAge = Number(/max-age=(\d+)/.exec(res.headers["cache-control"] ?? "")?.[1] ?? 3600);
  certs = res.data;
  certsUntil = Date.now() + maxAge * 1000;
  return certs;
};

class PhoneVerifyError extends Error {}

/** True when this panel verifies phone numbers with Firebase (FIREBASE_PROJECT_ID is set). */
const enabled = () => Boolean(config.firebase.projectId);

/** The public Firebase web settings the player site needs, or null (not secret: they ship in every page). */
const webConfig = () =>
  enabled() && config.firebase.apiKey
    ? { apiKey: config.firebase.apiKey, authDomain: config.firebase.authDomain || `${config.firebase.projectId}.firebaseapp.com`, projectId: config.firebase.projectId, appId: config.firebase.appId || undefined }
    : null;

// Tests swap in their own check (setVerifier); everything else uses Google's.
let verifier = null;

/**
 * Checks a Firebase ID token and returns the verified number as { dialCode: "+91", mobile: "98…" }.
 * Throws PhoneVerifyError when the token is not good for our project, or has no Indian mobile.
 */
const verifiedPhone = async (idToken) => {
  if (!enabled()) throw new PhoneVerifyError("Phone verification is not set up on this panel.");
  if (typeof idToken !== "string" || idToken.length < 20) throw new PhoneVerifyError("Verify your number first.");
  let claims;
  if (verifier) claims = await verifier(idToken);
  else {
    const kid = jwt.decode(idToken, { complete: true })?.header?.kid;
    const cert = kid && (await publicCerts())[kid];
    if (!cert) throw new PhoneVerifyError("The verification has expired. Send a new code.");
    try {
      claims = jwt.verify(idToken, cert, { algorithms: ["RS256"], audience: config.firebase.projectId, issuer: `https://securetoken.google.com/${config.firebase.projectId}` });
    } catch {
      throw new PhoneVerifyError("The verification has expired. Send a new code.");
    }
  }
  // A fresh verification only (the code was entered in the last 15 minutes).
  if (!claims?.sub || !claims.auth_time || Date.now() / 1000 - claims.auth_time > 15 * 60) throw new PhoneVerifyError("The verification has expired. Send a new code.");
  const match = /^\+91([3-9]\d{9})$/.exec(String(claims.phone_number ?? ""));
  if (!match) throw new PhoneVerifyError("Use an Indian mobile number (+91).");
  return { dialCode: "+91", mobile: match[1], uid: claims.sub };
};

const setVerifier = (fn) => {
  verifier = fn;
};

module.exports = { enabled, webConfig, verifiedPhone, PhoneVerifyError, setVerifier };
