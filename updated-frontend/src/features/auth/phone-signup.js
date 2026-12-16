import { useCallback, useRef, useState } from "react";

import { http } from "@/api/client";
import { authApi } from "@/api/auth";
import { useFirebaseCode } from "@/features/auth/firebase-code";
import { codeNotSent } from "@/features/auth/code-errors";
import { signIn } from "@/features/auth/session";
import { beginHandshake } from "@/lib/secure-channel";
import { notifySuccess } from "@/lib/notify";

// Sign-up with a mobile number only. With Firebase set up for the panel (GET /common/site →
// phone_verify), the code is sent and checked by Firebase, and the backend makes the account
// from Firebase's proof of the number (POST /auth/register-phone). Without it, the old OTP
// sign-up (POST /auth/register, then /register/verify-otp).

/** The sign-up steps: sendCode(form) → stage "code" → confirm(code). `recaptchaId` is an empty div's id. */
export function usePhoneSignup({ recaptchaId, navigate }) {
  const code = useFirebaseCode(recaptchaId);
  const [stage, setStage] = useState("form");
  const [busy, setBusy] = useState(false);
  // The code couldn't be sent (provider down, limits, no network): the page offers WhatsApp.
  const [sendFailed, setSendFailed] = useState(false);
  const pending = useRef(null);

  const sendCode = useCallback(
    async (values) => {
      setBusy(true);
      setSendFailed(false);
      try {
        if (!code.enabled) {
          // Old OTP sign-up.
          const res = await authApi.register({ ...values, dialCode: "+91", tandc: values.tandc ? 1 : 0 });
          if (res.status) {
            notifySuccess(res.message);
            navigate("/register/verify-otp", { state: { mobile: values.mobile, verificationToken: res.verificationToken } });
          }
          return;
        }
        if (await code.send(values.mobile)) {
          pending.current = { values };
          setStage("code");
          notifySuccess(`Code sent to +91 ${values.mobile}`);
        } else {
          setSendFailed(true);
        }
      } catch (error) {
        // API errors are already shown by the API client; Firebase errors by useFirebaseCode.
        if (codeNotSent(error)) setSendFailed(true);
      } finally {
        setBusy(false);
      }
    },
    [code, navigate],
  );

  const confirm = useCallback(
    async (entered) => {
      const { values } = pending.current ?? {};
      if (!values) return setStage("form");
      setBusy(true);
      try {
        const idToken = await code.check(entered);
        if (!idToken) return;
        const handshake = await beginHandshake();
        const res = await http.post(
          "auth/register-phone",
          { id_token: idToken, password: values.password, confirm_password: values.confirm_password, referral_code: values.referral_code || undefined, tandc: values.tandc ? 1 : 0, client_key: handshake.clientKey },
          { skipAuth: true },
        );
        if (res?.status && res.server_key && res.sid) await handshake.finish(res);
        if (res?.status) {
          signIn(res.access_token, res.referesh_token);
          notifySuccess("Your account is ready.");
          navigate("/");
        }
      } catch {
        // Already shown by the API client.
      } finally {
        setBusy(false);
      }
    },
    [code, navigate],
  );

  const back = useCallback(() => {
    pending.current = null;
    setStage("form");
  }, []);

  return { stage, busy, sendFailed, sendCode, confirm, back, viaFirebase: code.enabled, mobile: pending.current?.values?.mobile };
}
