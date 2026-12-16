import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";

import { authApi } from "@/api/auth";
import { AuthHeader } from "@/features/auth/AuthLayout";
import { WhatsAppHelp } from "@/features/auth/WhatsAppHelp";
import { codeNotSent } from "@/features/auth/code-errors";
import { useFirebaseCode } from "@/features/auth/firebase-code";
import { otpSchema } from "@/features/auth/schemas";
import { signIn } from "@/features/auth/session";
import { useCountdown } from "@/features/auth/useCountdown";
import { notifySuccess } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/ui/form";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/ui/input-otp";

const RESEND_AFTER_SECONDS = 60;

// The OTP steps differ only in which endpoint verifies the code and where the user goes next.
// With Firebase codes (state.firebase, set when the API said so) Firebase sends and checks the
// code, and onFirebase gets its proof of the number instead.
const flows = {
  register: {
    title: "Verify your number",
    description: "Verify otp sent to your mobile",
    fallbackPath: "/register",
    verify: authApi.verifyRegistrationOtp,
    onVerified: (res, { navigate }) => {
      signIn(res.access_token, res.referesh_token);
      navigate("/");
    },
  },
  forgotPassword: {
    title: "Verify OTP",
    description: "Please verify otp sent to your mobile",
    fallbackPath: "/login",
    verify: authApi.verifyForgotPasswordOtp,
    onVerified: (res, { navigate, mobile }) => {
      notifySuccess(res.message);
      navigate("/reset-password", { state: { mobile, token: res?.password_token } });
    },
    onFirebase: (idToken, { navigate, mobile }) => navigate("/reset-password", { state: { mobile, idToken } }),
  },
  login: {
    title: "Log in with a code",
    description: "Enter the code sent to",
    fallbackPath: "/login/code",
    verify: authApi.verifyRegistrationOtp,
    onVerified: (res, { navigate }) => {
      signIn(res.access_token, res.referesh_token);
      navigate("/");
    },
    onFirebase: async (idToken, { navigate }) => {
      const res = await authApi.loginWithPhone({ idToken });
      if (res.status) {
        signIn(res.access_token, res.referesh_token);
        navigate("/");
      }
    },
  },
};

export default function OtpVerifyPage({ flow }) {
  const config = flows[flow];
  const navigate = useNavigate();
  const { state } = useLocation();
  const { mobile, verificationToken: initialToken, firebase } = state ?? {};
  const viaFirebase = Boolean(firebase && config.onFirebase);
  const [verificationToken, setVerificationToken] = useState(initialToken);
  const [resending, setResending] = useState(false);
  // Firebase codes are sent from this page; until one has gone out, "Send code" is open.
  const [sent, setSent] = useState(!viaFirebase);
  // The code couldn't be sent: offer the site's WhatsApp (also once the resend wait is over,
  // in case a code that went out never arrived).
  const [failed, setFailed] = useState(false);
  const countdown = useCountdown(RESEND_AFTER_SECONDS);
  const code = useFirebaseCode("otp-recaptcha");
  const firstSend = useRef(false);

  const form = useForm({ resolver: zodResolver(otpSchema), defaultValues: { otp: "" } });

  const sendFirebase = async () => {
    setResending(true);
    try {
      if (await code.send(mobile)) {
        setSent(true);
        setFailed(false);
        countdown.restart();
        notifySuccess(`Code sent to +91 ${mobile}`);
      } else {
        setFailed(true);
      }
    } finally {
      setResending(false);
    }
  };

  useEffect(() => {
    if (!viaFirebase || !mobile || firstSend.current) return;
    firstSend.current = true;
    sendFirebase();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the page opens
  }, [viaFirebase, mobile]);

  if (!mobile) return <Navigate replace to={config.fallbackPath} />;

  const onSubmit = async ({ otp }) => {
    try {
      if (viaFirebase) {
        const idToken = await code.check(otp);
        if (idToken) await config.onFirebase(idToken, { navigate, mobile });
        return;
      }
      const res = await config.verify({ mobile, verificationToken, otp });
      if (res.status) config.onVerified(res, { navigate, mobile });
    } catch {
      // Already surfaced by the API client.
    }
  };

  const handleResend = async () => {
    if (resending || (sent && !countdown.isDone)) return;
    if (viaFirebase) return sendFirebase();
    setResending(true);
    try {
      const res = await authApi.resendOtp({ mobile, verificationToken });
      if (res.status) {
        setVerificationToken(res.verificationToken);
        setFailed(false);
        countdown.restart();
        notifySuccess(res.message);
      }
    } catch (error) {
      // Already surfaced by the API client.
      if (codeNotSent(error)) setFailed(true);
    } finally {
      setResending(false);
    }
  };

  return (
    <>
      <AuthHeader
        title={config.title}
        description={
          <p>
            {config.description} <span className="font-semibold text-foreground">{mobile}</span>
          </p>
        }
      />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6" noValidate>
          <FormField
            control={form.control}
            name="otp"
            render={({ field }) => (
              <FormItem>
                <FormLabel>One-time password</FormLabel>
                <FormControl>
                  <InputOTP
                    maxLength={6}
                    pattern={REGEXP_ONLY_DIGITS}
                    autoFocus
                    {...field}
                    onComplete={() => form.handleSubmit(onSubmit)()}
                  >
                    <InputOTPGroup className="w-full justify-between">
                      {Array.from({ length: 6 }).map((_, index) => (
                        <InputOTPSlot key={index} index={index} className="h-14 w-full max-w-[58px]" />
                      ))}
                    </InputOTPGroup>
                  </InputOTP>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="flex justify-end text-sm">
            <button
              type="button"
              onClick={handleResend}
              disabled={(sent && !countdown.isDone) || resending}
              className={cn(
                "font-medium transition-colors",
                !sent || countdown.isDone ? "text-primary hover:underline" : "cursor-not-allowed text-muted-foreground"
              )}
            >
              {resending
                ? "Sending…"
                : !sent
                  ? "Send code"
                  : countdown.isDone
                    ? "Resend OTP"
                    : `Resend OTP in ${countdown.remaining} sec`}
            </button>
          </div>

          <Button type="submit" size="lg" className="w-full" loading={form.formState.isSubmitting}>
            Verify OTP
          </Button>
        </form>
      </Form>
      {(failed || (sent && countdown.isDone)) && (
        <WhatsAppHelp
          className="mt-6"
          help={flow !== "register"}
          mobile={mobile}
          title={failed ? "We couldn't send your code right now." : "Didn't get the code?"}
          text={flow === "register" ? "Message us on WhatsApp and an agent will create your ID." : "Message us on WhatsApp and we'll help you log in."}
        />
      )}
      {/* Firebase's invisible check before a code is sent. */}
      <div id="otp-recaptcha" />
      <p className="mt-8 text-center text-sm text-muted-foreground">
        Wrong number?{" "}
        <Link to={flow === "register" ? "/register" : config.fallbackPath} className="font-semibold text-primary hover:underline">
          {flow === "register" ? "Register again" : "Go back"}
        </Link>
      </p>
    </>
  );
}
