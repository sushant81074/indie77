import { useState } from "react";
import { Eye, EyeOff, KeyRound, LockKeyhole, LogIn, Mail, MessageCircle, Pointer, Smartphone, UserRound } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";

import { authApi } from "@/api/auth";
import { useBrand, useExchange, useSkin } from "@/config/brand";
import { brand } from "@/config/catalog";
import { usePhoneVerify, useSignupOpen, useSite } from "@/config/site";
import { AuthHeader } from "@/features/auth/AuthLayout";
import { SocialRow, TargetLink, useRegisterTarget, waLink } from "@/features/auth/FairplayAuth";
import { HyperLogin } from "@/features/auth/HyperAuth";
import { CasinoLogin } from "@/features/auth/CasinoAuth";
import { CodeLoginLink } from "@/features/auth/CodeLoginPage";
import { isCasinoSkin } from "@/config/casino-skins";
import { InputAddon, PasswordInput } from "@/features/auth/PasswordInput";
import { loginSchema, mobileSchema, sanitizeMobile } from "@/features/auth/schemas";
import { codeNotSent } from "@/features/auth/code-errors";
import { WhatsAppHelp } from "@/features/auth/WhatsAppHelp";
import { signIn } from "@/features/auth/session";
import { notifySuccess } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/ui/form";
import { Input } from "@/ui/input";

export default function LoginPage() {
  if (isCasinoSkin(useSkin())) return <CasinoLogin />;
  return <StandardLogin />;
}

function StandardLogin() {
  const navigate = useNavigate();
  // The exchange layout's form: "Login" with a hand, labels hidden, icon boxes on the fields.
  const ex = useExchange();
  // Fairplay signs in by mobile or by user ID (the account's email) on two tabs. The onex skin has
  // "By password" (mobile number or e-mail, and the password) and "By OTP" (a code to the mobile).
  const skin = useSkin();
  const onex = skin === "onex";
  const [by, setBy] = useState("mobile");
  const [mode, setMode] = useState("password");
  const byEmailTab = skin === "fairplay" && by === "email";
  const whatsapp = useBrand((b) => b.support?.whatsapp);
  const signupOpen = useSignupOpen();
  const [requestingReset, setRequestingReset] = useState(false);
  const form = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { mobile: "", password: "" },
  });

  const onSubmit = async (values) => {
    const byEmail = byEmailTab || (onex && looksLikeEmail(values.mobile));
    try {
      const res = byEmail ? await authApi.loginWithEmail({ email: values.mobile.trim(), password: values.password }) : await authApi.loginWithMobile(values);
      if (res.status) {
        signIn(res.access_token, res.referesh_token);
        navigate("/");
      }
    } catch {
      // The API client has already shown the error.
    }
  };

  const handleForgotPassword = async () => {
    if (byEmailTab || (onex && looksLikeEmail(form.getValues("mobile")))) {
      // A reset goes by text message, so it needs the mobile number.
      setBy("mobile");
      form.reset({ mobile: "", password: "" });
      form.setError("mobile", { message: "Enter your 10-digit mobile number first" });
      return;
    }
    const mobile = form.getValues("mobile");
    if (mobile.length !== 10) {
      form.setError("mobile", { message: "Enter your 10-digit mobile number first" });
      return;
    }
    setRequestingReset(true);
    try {
      const res = await authApi.forgotPassword({ mobile });
      if (res.status) {
        notifySuccess(res.message);
        navigate("/forgot-password/verify-otp", {
          state: { mobile, verificationToken: res.verificationToken, firebase: res.firebase },
        });
      }
    } catch {
      // Already surfaced by the API client.
    } finally {
      setRequestingReset(false);
    }
  };

  if (skin === "hyper") return <HyperLogin form={form} onForgot={handleForgotPassword} requestingReset={requestingReset} />;
  if (skin === "fairplay") {
    return <FairplayLogin form={form} by={by} setBy={setBy} onSubmit={onSubmit} onForgot={handleForgotPassword} requestingReset={requestingReset} />;
  }

  return (
    <>
      {ex ? (
        <AuthHeader title="Login" icon={Pointer} iconClassName="rotate-180" />
      ) : (
        <AuthHeader
          title="Welcome back"
          description={
            <>
              <p>Please log in with your phone number.</p>
              <p>If you forget your password, please contact customer service.</p>
            </>
          }
        />
      )}
      {onex && (
        <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-sk-cell p-1">
          {[
            ["password", "By password"],
            ["otp", "By OTP"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMode(key)}
              className={cn("h-8 rounded-md text-sm font-bold transition-colors", mode === key ? "bg-sk-blue text-sk-blue-fg" : "text-muted-foreground hover:text-foreground")}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {onex && mode === "otp" ? (
        <OtpLoginTab />
      ) : (
            <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className={ex ? "space-y-4" : "space-y-5"} noValidate>
          <FormField
            control={form.control}
            name="mobile"
            render={({ field }) => (
              <FormItem>
                <FormLabel className={cn(ex && "sr-only")}>{byEmailTab ? "User ID" : onex ? "Mobile number or e-mail" : "Mobile"}</FormLabel>
                <div className="flex">
                  <FormControl>
                    <Input
                      {...field}
                      onChange={(event) => {
                        const value = event.target.value;
                        field.onChange(byEmailTab || (onex && looksLikeEmail(value)) ? value : sanitizeMobile(value));
                      }}
                      inputMode={byEmailTab ? "email" : onex ? "text" : "numeric"}
                      autoComplete={byEmailTab || onex ? "username" : "tel-national"}
                      placeholder={byEmailTab ? "User ID (email)" : onex ? "Mobile number or e-mail" : ex ? "Mobile number" : "Enter mobile number"}
                      className={cn(ex && "rounded-r-none")}
                    />
                  </FormControl>
                  {ex && (
                    <InputAddon>
                      {byEmailTab ? <Mail className="size-4" /> : <UserRound className="size-4 fill-current" />}
                    </InputAddon>
                  )}
                </div>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <div className={cn("flex items-center", ex ? "justify-end" : "justify-between")}>
                  <FormLabel className={cn(ex && "sr-only")}>Password</FormLabel>
                  <button
                    type="button"
                    hidden={byEmailTab}
                    onClick={handleForgotPassword}
                    disabled={requestingReset}
                    className="text-xs font-medium text-primary transition-opacity hover:opacity-80 disabled:opacity-50"
                  >
                    {requestingReset ? "Sending OTP…" : "Forgot password?"}
                  </button>
                </div>
                <FormControl>
                  <PasswordInput {...field} autoComplete="current-password" placeholder={ex ? "Password" : "Enter password"} addon={ex ? <KeyRound className="size-4" /> : null} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {ex ? (
            <Button
              type="submit"
              className={cn(
                "relative w-full",
                skin === "onex" && "rounded-lg bg-sk-go uppercase text-sk-go-fg hover:bg-sk-go hover:brightness-110",
                skin === "fairplay" && "h-11 rounded-[30px] bg-primary font-bold uppercase text-primary-foreground hover:bg-primary hover:brightness-110"
              )}
              loading={form.formState.isSubmitting}
            >
              Login
              <LogIn className="absolute right-3" />
            </Button>
          ) : (
            <Button type="submit" size="lg" className="w-full" loading={form.formState.isSubmitting}>
              Log in
            </Button>
          )}
        </form>
      </Form>
      )}
      {skin === "fairplay" && whatsapp && (
        <a href={`https://wa.me/${String(whatsapp).replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className="mt-3 flex h-11 items-center justify-center gap-2 rounded-[30px] bg-[#25d366] text-sm font-bold uppercase text-white hover:brightness-110">
          <MessageCircle className="size-5" />
          Get your ID on WhatsApp
        </a>
      )}
      {!onex && (
        <div className={cn("text-center", ex ? "mt-3" : "mt-5")}>
          <CodeLoginLink />
        </div>
      )}
      <p className={cn("text-center text-sm text-muted-foreground", ex ? "mt-3" : "mt-6")}>
        New to {brand.name}?{" "}
        {signupOpen ? (
          <Link to="/register" className="font-semibold text-primary hover:underline">
            Create an account
          </Link>
        ) : (
          "Ask your admin or agent for an account."
        )}
      </p>
    </>
  );
}

/** Typed text that isn't a phone number (letters or "@"): log in by e-mail. */
const looksLikeEmail = (value) => /[^\d\s+()-]/.test(String(value ?? ""));

// "By OTP" on the onex login: the mobile number, then a code by WhatsApp/SMS (or Firebase), checked
// on /login/verify-otp. When codes are off or can't be sent, the site's WhatsApp is offered.
function OtpLoginTab() {
  const navigate = useNavigate();
  const firebase = usePhoneVerify();
  const sms = useSite((site) => Boolean(site.otp_login));
  const [failed, setFailed] = useState(false);
  const form = useForm({ resolver: zodResolver(mobileSchema), defaultValues: { mobile: "" } });

  if (!firebase && !sms) {
    return (
      <WhatsAppHelp
        help
        title="Login by OTP isn't available right now."
        text="Log in with your password, or message us on WhatsApp for help."
      />
    );
  }

  const onSubmit = async ({ mobile }) => {
    setFailed(false);
    try {
      // The API checks the number has an account (and isn't banned) before any code is sent.
      const res = await authApi.registerLogin({ mobile });
      if (res.status) navigate("/login/verify-otp", { state: { mobile, firebase: res.firebase, verificationToken: res.verificationToken } });
    } catch (error) {
      // Already shown by the API client.
      if (codeNotSent(error)) setFailed(true);
    }
  };

  return (
    <>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField
            control={form.control}
            name="mobile"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="sr-only">Mobile number</FormLabel>
                <div className="flex">
                  <FormControl>
                    <Input
                      {...field}
                      onChange={(event) => field.onChange(sanitizeMobile(event.target.value))}
                      inputMode="numeric"
                      autoComplete="tel-national"
                      placeholder="Mobile number"
                      className="rounded-r-none"
                    />
                  </FormControl>
                  <InputAddon>
                    <Smartphone className="size-4" />
                  </InputAddon>
                </div>
                <FormMessage />
              </FormItem>
            )}
          />
          <p className="text-xs text-muted-foreground">We&apos;ll send a 6-digit code to this number.</p>
          <Button
            type="submit"
            className="relative w-full rounded-lg bg-sk-go uppercase text-sk-go-fg hover:bg-sk-go hover:brightness-110"
            loading={form.formState.isSubmitting}
          >
            Get code
            <LogIn className="absolute right-3" />
          </Button>
        </form>
      </Form>
      {failed && (
        <WhatsAppHelp
          help
          className="mt-4"
          title="We couldn't send your code right now."
          text="Log in with your password, or message us on WhatsApp for help."
          mobile={form.getValues("mobile")}
        />
      )}
    </>
  );
}

// Fairplay's sign-in form, as the reference's: square tabs (the open one brown with orange text
// and an orange underline), fields on a light strip with a white icon before them and a white
// rule under them, an orange LOGIN, the "Or Login With" marks, a green
// WhatsApp button for a ready-made ID, and the Register line.
const FP_ROW = "flex items-stretch border-b border-white/80";
const FP_ICON = "flex w-9 shrink-0 items-center justify-center text-white";
const FP_INPUT = "h-12 min-w-0 flex-1 rounded-none border-0 bg-[#e8f0fe] px-1.5 text-[15px] text-black outline-none placeholder:text-neutral-500 focus:bg-white";

function FairplayLogin({ form, by, setBy, onSubmit, onForgot, requestingReset }) {
  const [visible, setVisible] = useState(false);
  const whatsapp = useBrand((b) => b.support?.whatsapp);
  const register = useRegisterTarget();
  const byEmail = by === "email";


  return (
    <>
      <div className="mb-7 grid grid-cols-2">
        {[
          ["mobile", "Mobile Number"],
          ["email", "User ID"],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setBy(key);
              form.reset({ mobile: "", password: form.getValues("password") });
            }}
            className={cn("h-10 border-b-2 text-[16px] transition-colors", by === key ? "border-primary bg-[#51311f] text-primary" : "border-transparent bg-[#141414] text-white hover:text-primary")}
          >
            {label}
          </button>
        ))}
      </div>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <FormField
            control={form.control}
            name="mobile"
            render={({ field }) => (
              <FormItem className="space-y-1">
                <FormLabel className="sr-only">{byEmail ? "User ID" : "Mobile number"}</FormLabel>
                <div className={FP_ROW}>
                  <span className={FP_ICON}><UserRound className="size-5 fill-current" /></span>
                  <FormControl>
                    <input
                      {...field}
                      onChange={(event) => field.onChange(byEmail ? event.target.value : sanitizeMobile(event.target.value))}
                      inputMode={byEmail ? "email" : "numeric"}
                      autoComplete={byEmail ? "username" : "tel-national"}
                      placeholder={byEmail ? "User ID" : "Mobile Number"}
                      className={FP_INPUT}
                    />
                  </FormControl>
                </div>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem className="mt-7 space-y-1">
                <FormLabel className="sr-only">Password</FormLabel>
                <div className={FP_ROW}>
                  <span className={FP_ICON}>
                    <LockKeyhole className="size-5" />
                  </span>
                  <FormControl>
                    <input {...field} type={visible ? "text" : "password"} autoComplete="current-password" placeholder="Password" className={FP_INPUT} />
                  </FormControl>
                  <button type="button" onClick={() => setVisible((v) => !v)} aria-label={visible ? "Hide password" : "Show password"} className={cn(FP_ICON, "hover:text-primary")}>
                    {visible ? <Eye className="size-5" /> : <EyeOff className="size-5" />}
                  </button>
                </div>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="mt-3 flex items-center justify-between gap-3">
            <CodeLoginLink className="text-[15px] text-white underline underline-offset-2 hover:text-primary" />
            <button type="button" onClick={onForgot} disabled={requestingReset} className="ml-auto text-[16px] text-white underline underline-offset-2 hover:text-primary disabled:opacity-60">
              {requestingReset ? "Sending OTP…" : "Forgot Password ?"}
            </button>
          </div>
          <Button type="submit" loading={form.formState.isSubmitting} className="mt-4 h-12 w-full gap-2 rounded-[4px] bg-primary text-[16px] font-medium uppercase text-white hover:bg-primary hover:brightness-110">
            Login
            <LogIn className="size-[18px]" />
          </Button>
        </form>
      </Form>
      <p className="mt-5 text-center text-[16px] text-white">Or Login With</p>
      <div className="mt-2.5">
        <SocialRow />
      </div>
      <p className="mt-6 text-center text-[15px] text-white">Get Your Ready-Made ID From Whatsapp</p>
      <TargetLink
        target={whatsapp && { href: waLink(whatsapp) }}
        missing="WhatsApp isn't set up for this site yet."
        className="mt-2.5 flex h-12 w-full items-center justify-center gap-2 rounded-[4px] bg-[#4caf50] text-[17px] text-white hover:brightness-110"
      >
        <MessageCircle className="size-6" />
        Whatsapp Now
      </TargetLink>
      <p className="mt-5 text-center text-[16px] text-white">
        <span className="underline underline-offset-2">Don&apos;t Have An Account ?</span>{" "}
        <TargetLink target={register} missing="Ask your admin or agent for an account." className="text-primary underline underline-offset-2 hover:brightness-110">
          Register
        </TargetLink>
      </p>
    </>
  );
}
