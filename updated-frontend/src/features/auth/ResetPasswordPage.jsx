import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";

import { authApi } from "@/api/auth";
import { AuthHeader } from "@/features/auth/AuthLayout";
import { PasswordInput } from "@/features/auth/PasswordInput";
import { resetPasswordSchema } from "@/features/auth/schemas";
import { notifySuccess } from "@/lib/notify";
import { Button } from "@/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/ui/form";

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  // idToken: Firebase's proof of the number (Firebase codes); token: our own reset code's token.
  const { mobile, token, idToken } = state ?? {};
  const form = useForm({ resolver: zodResolver(resetPasswordSchema), defaultValues: { password: "" } });

  if (!mobile) return <Navigate replace to="/login" />;

  const onSubmit = async ({ password }) => {
    try {
      const res = idToken ? await authApi.resetPasswordWithPhone({ idToken, password }) : await authApi.resetPassword({ token, mobile, password });
      if (res.status) {
        notifySuccess(res.message);
        navigate("/login");
      }
    } catch {
      // Already surfaced by the API client.
    }
  };

  return (
    <>
      <AuthHeader title="Reset password" description="Write your new password." />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>New password</FormLabel>
                <FormControl>
                  <PasswordInput {...field} autoFocus autoComplete="new-password" placeholder="Enter password" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" size="lg" className="w-full" loading={form.formState.isSubmitting}>
            Reset password
          </Button>
        </form>
      </Form>
      <p className="mt-8 text-center text-sm text-muted-foreground">
        <Link to="/login" className="font-semibold text-primary hover:underline">
          Back to log in
        </Link>
      </p>
    </>
  );
}
