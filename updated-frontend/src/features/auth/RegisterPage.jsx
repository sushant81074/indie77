import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { useSkin } from "@/config/brand";
import { isCasinoSkin } from "@/config/casino-skins";
import { useSignupOpen } from "@/config/site";
import { CasinoRegister } from "@/features/auth/CasinoAuth";
import { AuthHeader } from "@/features/auth/AuthLayout";
import { PasswordInput } from "@/features/auth/PasswordInput";
import { codeSchema, phoneSignupSchema, sanitizeMobile } from "@/features/auth/schemas";
import { usePhoneSignup } from "@/features/auth/phone-signup";
import { WhatsAppHelp, WhatsAppNow } from "@/features/auth/WhatsAppHelp";
import { Button } from "@/ui/button";
import { Checkbox } from "@/ui/checkbox";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/ui/form";
import { Input } from "@/ui/input";

/** Sign-up, while the panel lets players make their own accounts; otherwise where to get one. */
export default function RegisterPage() {
  if (isCasinoSkin(useSkin())) return <CasinoRegister />;
  return <StandardRegister />;
}

function StandardRegister() {
  return useSignupOpen() ? <SignupForm /> : <SignupClosed />;
}

function SignupClosed() {
  return (
    <>
      <AuthHeader title="Accounts are made by your admin" description="Ask your admin or agent for a login, then sign in with it." />
      <Button asChild size="lg" className="mt-6 w-full">
        <Link to="/login">Go to log in</Link>
      </Button>
      <WhatsAppNow className="mt-6" />
    </>
  );
}

function SignupForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const referralFromLink = searchParams.get("referralCode") ?? "";
  const signup = usePhoneSignup({ recaptchaId: "signup-recaptcha", navigate });

  const form = useForm({
    resolver: zodResolver(phoneSignupSchema),
    defaultValues: { mobile: "", password: "", confirm_password: "", referral_code: referralFromLink, tandc: false },
  });

  return (
    <>
      <AuthHeader
        title={signup.stage === "code" ? "Enter the code" : "Create your account"}
        description={signup.stage === "code" ? `We sent a 6-digit code to +91 ${signup.mobile}.` : "Register with your mobile number."}
      />
      <div id="signup-recaptcha" />
      {signup.stage === "code" ? (
        <CodeStep signup={signup} />
      ) : (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(signup.sendCode)} className="space-y-4" noValidate>
            <FormField
              control={form.control}
              name="mobile"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Mobile number</FormLabel>
                  <div className="flex gap-2">
                    <span className="flex h-10 w-16 shrink-0 items-center justify-center rounded-md border bg-muted text-sm font-semibold">+91</span>
                    <FormControl>
                      <Input
                        {...field}
                        onChange={(event) => field.onChange(sanitizeMobile(event.target.value))}
                        inputMode="numeric"
                        maxLength={10}
                        autoComplete="tel-national"
                        placeholder="10-digit mobile number"
                      />
                    </FormControl>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Password</FormLabel>
                    <FormControl>
                      <PasswordInput {...field} autoComplete="new-password" placeholder="Enter password" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="confirm_password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Confirm password</FormLabel>
                    <FormControl>
                      <PasswordInput {...field} autoComplete="new-password" placeholder="Enter confirm password" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="referral_code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Referral code <span className="font-normal text-muted-foreground">(optional)</span>
                  </FormLabel>
                  <FormControl>
                    <Input {...field} disabled={Boolean(referralFromLink)} placeholder="Enter referral code" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="tandc"
              render={({ field }) => (
                <FormItem className="space-y-1.5 pt-1">
                  <div className="flex items-center gap-2.5">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={(checked) => field.onChange(checked === true)} />
                    </FormControl>
                    <FormLabel className="cursor-pointer font-normal text-muted-foreground">I am over 18 and accept the Terms &amp; Conditions</FormLabel>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button type="submit" size="lg" className="w-full" loading={signup.busy}>
              Send code
            </Button>
          </form>
        </Form>
      )}
      {signup.sendFailed && (
        <WhatsAppHelp
          className="mt-5"
          title="We couldn't send your code right now."
          text="Message us on WhatsApp and an agent will create your ID."
          mobile={form.getValues("mobile")}
        />
      )}
      {!signup.sendFailed && <WhatsAppNow className="mt-6" />}
      <p className="mt-8 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link to="/login" className="font-semibold text-primary hover:underline">
          Log in
        </Link>
      </p>
    </>
  );
}

function CodeStep({ signup }) {
  const form = useForm({ resolver: zodResolver(codeSchema), defaultValues: { code: "" } });
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(({ code }) => signup.confirm(code))} className="space-y-4" noValidate>
        <FormField
          control={form.control}
          name="code"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Verification code</FormLabel>
              <FormControl>
                <Input {...field} onChange={(e) => field.onChange(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="6-digit code" className="text-center text-lg tracking-[0.5em]" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" size="lg" className="w-full" loading={signup.busy}>
          Verify and register
        </Button>
        <button type="button" onClick={signup.back} className="w-full text-center text-sm font-semibold text-primary hover:underline">
          Change number or send again
        </button>
      </form>
    </Form>
  );
}
