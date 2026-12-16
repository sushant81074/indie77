import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";

import { authApi } from "@/api/auth";
import { usePhoneVerify, useSite } from "@/config/site";
import { AuthHeader } from "@/features/auth/AuthLayout";
import { mobileSchema, sanitizeMobile } from "@/features/auth/schemas";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/ui/form";
import { Input } from "@/ui/input";

// Log in with a code by text message instead of the password. Offered when the panel can text
// codes: through Firebase (GET /common/site → phone_verify) or its own SMS (→ otp_login).

/** "Log in with a code" for the login forms; nothing when the panel can't text codes. */
export function CodeLoginLink({ className }) {
  const firebase = usePhoneVerify();
  const sms = useSite((site) => Boolean(site.otp_login));
  if (!firebase && !sms) return null;
  return (
    <Link to="/login/code" className={cn("text-sm font-semibold text-primary hover:underline", className)}>
      Log in with a code instead
    </Link>
  );
}

export default function CodeLoginPage() {
  const navigate = useNavigate();
  const form = useForm({ resolver: zodResolver(mobileSchema), defaultValues: { mobile: "" } });

  const onSubmit = async ({ mobile }) => {
    try {
      // The API checks the number has an account (and isn't banned) before any SMS is sent.
      const res = await authApi.registerLogin({ mobile });
      if (res.status) navigate("/login/verify-otp", { state: { mobile, firebase: res.firebase, verificationToken: res.verificationToken } });
    } catch {
      // Already shown by the API client.
    }
  };

  return (
    <>
      <AuthHeader title="Log in with a code" description="We'll text a 6-digit code to your mobile number." />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <FormField
            control={form.control}
            name="mobile"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Mobile number</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    autoFocus
                    inputMode="numeric"
                    autoComplete="tel-national"
                    placeholder="10-digit mobile number"
                    onChange={(e) => field.onChange(sanitizeMobile(e.target.value))}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" size="lg" className="w-full" loading={form.formState.isSubmitting}>
            Send code
          </Button>
        </form>
      </Form>
      <p className="mt-8 text-center text-sm text-muted-foreground">
        <Link to="/login" className="font-semibold text-primary hover:underline">
          Log in with your password
        </Link>
      </p>
    </>
  );
}
