import { useCallback, useMemo, useRef } from "react";

import { usePhoneVerify } from "@/config/site";
import { notifyError } from "@/lib/notify";

// Codes by text message through Firebase phone sign-in, for sign-up, code login and forgot
// password (GET /common/site → phone_verify). Firebase sends the code and checks it; what the
// backend gets is Firebase's signed proof of the number (an ID token), never the code.

let firebase = null;
const loadFirebase = async (config) => {
  if (!firebase) {
    const [{ initializeApp, getApps }, auth] = await Promise.all([import("firebase/app"), import("firebase/auth")]);
    const app = getApps()[0] ?? initializeApp(config);
    firebase = { ...auth, auth: auth.getAuth(app) };
  }
  return firebase;
};

const FIREBASE_ERRORS = {
  "auth/invalid-phone-number": "Enter a valid 10-digit mobile number.",
  "auth/too-many-requests": "Too many tries from this device. Wait a while and try again.",
  "auth/quota-exceeded": "Codes can't be sent right now. Try again later.",
  "auth/invalid-verification-code": "That code is wrong. Check the SMS and try again.",
  "auth/code-expired": "The code has expired. Send a new one.",
  "auth/captcha-check-failed": "The check failed. Reload the page and try again.",
  "auth/network-request-failed": "No connection. Check your internet and try again.",
  // Set up in the Firebase project, not by the player: SMS region not allowed, no billing (Blaze) plan.
  "auth/operation-not-allowed": "Codes can't be sent right now. Please contact support.",
  "auth/billing-not-enabled": "Codes can't be sent right now. Please contact support.",
};
const firebaseMessage = (error) => FIREBASE_ERRORS[error?.code] ?? "Something went wrong. Try again.";

/**
 * send(mobile) texts a code to +91 mobile (true when sent); check(code) returns Firebase's proof
 * of the number (an ID token for the backend) or null. Errors are shown to the player here.
 * `recaptchaId` is the id of an empty div on the page (Firebase's invisible check).
 */
export function useFirebaseCode(recaptchaId) {
  const phoneVerify = usePhoneVerify();
  const verifier = useRef(null);
  const confirmation = useRef(null);

  const send = useCallback(
    async (mobile) => {
      if (!phoneVerify) return false;
      try {
        const fb = await loadFirebase(phoneVerify.config);
        if (!verifier.current) verifier.current = new fb.RecaptchaVerifier(fb.auth, recaptchaId, { size: "invisible" });
        confirmation.current = await fb.signInWithPhoneNumber(fb.auth, `+91${mobile}`, verifier.current);
        return true;
      } catch (error) {
        console.warn("Firebase code not sent:", error?.code ?? error);
        notifyError(firebaseMessage(error));
        verifier.current?.clear?.();
        verifier.current = null;
        return false;
      }
    },
    [phoneVerify, recaptchaId],
  );

  const check = useCallback(async (code) => {
    if (!confirmation.current) {
      notifyError("Send a new code first.");
      return null;
    }
    try {
      const cred = await confirmation.current.confirm(String(code).trim());
      const idToken = await cred.user.getIdToken();
      // Firebase was only the proof of the number; the session is ours.
      firebase?.auth?.signOut?.().catch(() => {});
      return idToken;
    } catch (error) {
      notifyError(firebaseMessage(error));
      return null;
    }
  }, []);

  const enabled = Boolean(phoneVerify);
  return useMemo(() => ({ enabled, send, check }), [enabled, send, check]);
}
