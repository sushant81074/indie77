import { useState } from "react";
import { Eye, EyeOff, MessageCircle, UserRound, X } from "lucide-react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";

import { authApi } from "@/api/auth";
import { useBrand } from "@/config/brand";
import { useWhatsApp } from "@/config/site";
import { TargetLink, useRegisterTarget, waLink } from "@/features/auth/FairplayAuth";
import { sanitizeMobile } from "@/features/auth/schemas";
import { signIn } from "@/features/auth/session";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/ui/form";
import { LogoMark } from "@/ui/logo-mark";
import { CodeLoginLink } from "@/features/auth/CodeLoginPage";

// Hyper.EX.69's sign-in pages, after the reference's sign-in box: the page dimmed behind a card in the
// panel colour with 12px corners, a title row (an icon, "Sign In", and a cross that goes home),
// "Welcome back to …", one field for the mobile number or the user ID, the password with an eye,
// "Forgot Password?", a grey Sign In, "Or", a blue button (WhatsApp) and grey ones, and
// "Don't have an account? Register". The logo sits over the card. Follows light and dark mode.

const TITLES = { "/login": "Sign In", "/register": "Register" };

export function HyperAuthFrame() {
  const { pathname } = useLocation();
  const title = TITLES[pathname] ?? (pathname.startsWith("/register") ? "Register" : pathname.startsWith("/forgot") ? "Reset Password" : "Sign In");
  return (
    <div className="relative min-h-screen overflow-hidden bg-sk-frame text-foreground">
      {/* The page behind the box: a soft blue glow under a dark veil. */}
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(80%_60%_at_50%_0%,rgba(20,117,225,.35),transparent_70%)]" />
      <div aria-hidden className="absolute inset-0 bg-black/40 [:root[data-mode=light]_&]:bg-black/10" />
      <div className="relative flex min-h-screen flex-col items-center px-3 py-6 sm:justify-center sm:py-10">
        <Link to="/" className="mb-5">
          <LogoMark size="lg" className="h-16 max-w-[260px] sm:h-20 sm:max-w-[300px]" />
        </Link>
        <section className="w-full max-w-[630px] rounded-xl bg-sk-panel shadow-[0_20px_25px_-5px_rgba(0,0,0,.2),0_10px_10px_-5px_rgba(0,0,0,.08)]">
          <header className="flex h-[60px] items-center gap-2 px-4 text-lg font-bold text-foreground">
            <UserRound className="size-5 fill-current" />
            <h1 className="flex-1">{title}</h1>
            <Link to="/" aria-label="Close" className="flex size-8 items-center justify-center rounded-md text-sk-sub hover:text-foreground">
              <X className="size-5" strokeWidth={2.5} />
            </Link>
          </header>
          <div className="px-4 pb-5">
            <Outlet />
          </div>
        </section>
      </div>
    </div>
  );
}

const LABEL = "text-sm font-semibold text-sk-text";
const INPUT =
  "h-11 w-full rounded-xl border border-sk-edge bg-black/30 px-3 text-base text-foreground shadow-card outline-none transition-colors placeholder:text-sk-sub hover:border-sk-sub focus:border-sk-sub [:root[data-mode=light]_&]:bg-white";
const GREY = "h-11 w-full rounded-xl border-0 bg-sk-btn text-sm font-semibold text-sk-btn-fg shadow-card hover:bg-sk-btn hover:brightness-110";

/** The sign-in form. One field takes the mobile number or the user ID (the account's email), as the reference's one "Email or Username" field. */
export function HyperLogin({ form, onForgot, requestingReset }) {
  const navigate = useNavigate();
  const { name } = useBrand();
  const whatsapp = useWhatsApp();
  const register = useRegisterTarget();
  const [visible, setVisible] = useState(false);

  const submit = async (values) => {
    const id = values.mobile.trim();
    try {
      const res = /^\d+$/.test(id) ? await authApi.loginWithMobile({ mobile: id, password: values.password }) : await authApi.loginWithEmail({ email: id, password: values.password });
      if (res.status) {
        signIn(res.access_token, res.referesh_token);
        navigate("/");
      }
    } catch {
      // The API client has already shown the error.
    }
  };


  return (
    <>
      <h2 className="mb-4 text-xl font-bold text-foreground">Welcome Back to {name}!</h2>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(submit)} noValidate className="space-y-4">
          <FormField
            control={form.control}
            name="mobile"
            render={({ field }) => (
              <FormItem className="space-y-1.5">
                <FormLabel className={LABEL}>
                  Mobile Number or User ID <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <input
                    {...field}
                    onChange={(event) => field.onChange(/^[\d\s+-]*$/.test(event.target.value) ? sanitizeMobile(event.target.value) : event.target.value)}
                    autoComplete="username"
                    className={INPUT}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem className="space-y-1.5">
                <FormLabel className={LABEL}>
                  Password <span className="text-destructive">*</span>
                </FormLabel>
                <div className="relative">
                  <FormControl>
                    <input {...field} type={visible ? "text" : "password"} autoComplete="current-password" className={cn(INPUT, "pr-12")} />
                  </FormControl>
                  <button type="button" onClick={() => setVisible((v) => !v)} aria-label={visible ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-foreground hover:opacity-80">
                    {visible ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
                  </button>
                </div>
                <FormMessage />
              </FormItem>
            )}
          />
          <button type="button" onClick={onForgot} disabled={requestingReset} className="text-sm font-semibold text-foreground hover:opacity-80 disabled:opacity-60">
            {requestingReset ? "Sending OTP…" : "Forgot Password?"}
          </button>
          <CodeLoginLink className="block text-foreground" />
          <Button type="submit" loading={form.formState.isSubmitting} className={GREY}>
            Sign In
          </Button>
        </form>
      </Form>

      <div className="my-5 flex items-center gap-3 text-sm text-sk-text">
        <span className="h-px flex-1 bg-sk-edge" />
        Or
        <span className="h-px flex-1 bg-sk-edge" />
      </div>
      <div className="space-y-3">
        <TargetLink
          target={whatsapp && { href: waLink(whatsapp) }}
          missing="WhatsApp isn't set up for this site yet."
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-card hover:brightness-110"
        >
          <MessageCircle className="size-[18px]" />
          Get an ID on WhatsApp
        </TargetLink>
      </div>
      <p className="mt-5 text-center text-base text-sk-text">
        Don&apos;t have an account?{" "}
        <TargetLink target={register} missing="Ask your admin or agent for an account." className="font-semibold text-foreground hover:opacity-80">
          Register
        </TargetLink>
      </p>
    </>
  );
}
