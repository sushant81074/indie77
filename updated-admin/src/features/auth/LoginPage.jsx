import { useState } from "react";
import { Eye, EyeOff, KeyRound, LockKeyhole, LogIn, Pointer, UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { accountApi } from "@/api/admin";
import { useBrand, useExchange, useSkin } from "@/config/brand";
import { Field } from "@/shared/page";
import { useSessionStore } from "@/stores/session-store";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { LogoMark } from "@/ui/logo-mark";

export default function LoginPage() {
  const navigate = useNavigate();
  const exchange = useExchange();
  const skin = useSkin();
  const signIn = useSessionStore((state) => state.signIn);
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const next = {};
    if (!form.email.trim()) next.email = "Enter your admin email.";
    if (!form.password) next.password = "Enter your password.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    try {
      const res = await accountApi.login({
        email: form.email.trim(),
        password: form.password,
      });
      if (res.status && res.access_token) {
        signIn(
          res.access_token,
          {
            name: res.user?.name,
            email: form.email.trim(),
            id: res.user?.userId,
          },
          res.referesh_token,
        );
        navigate("/", { replace: true });
      }
    } catch {
      // Shown by the API client.
    } finally {
      setSubmitting(false);
    }
  };

  if (skin === "hyper") return <HyperLogin form={form} setForm={setForm} errors={errors} submit={submit} submitting={submitting} />;
  if (exchange) return <ExchangeLogin form={form} setForm={setForm} errors={errors} submit={submit} submitting={submitting} />;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <form onSubmit={submit} className="surface-panel w-full max-w-sm space-y-6 p-8" noValidate>
        <div className="space-y-3 text-center">
          <LogoMark size="lg" className="mx-auto" />
          <div>
            <h1 className="text-xl font-semibold">Admin sign in</h1>
            <p className="text-sm text-muted-foreground">Manage players, payments and live games.</p>
          </div>
        </div>
        <Field label="Email" error={errors.email}>
          <Input
            type="email"
            autoComplete="username"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
            aria-invalid={Boolean(errors.email)}
            autoFocus
          />
        </Field>
        <Field label="Password" error={errors.password}>
          <Input
            type="password"
            autoComplete="current-password"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
            aria-invalid={Boolean(errors.password)}
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={submitting}>
          <LockKeyhole /> Sign in
        </Button>
      </form>
    </div>
  );
}

/** The grey icon box at the right end of a field. */
const Addon = ({ children }) => <span className="flex w-[34px] shrink-0 items-center justify-center rounded-r-[4px] border border-l-0 border-input bg-muted text-foreground">{children}</span>;

// The exchange layout's sign-in: an accent page, the wordmark, a white card
// with "Login", the fields with icon boxes, and the coloured bar at the foot.
function ExchangeLogin({ form, setForm, errors, submit, submitting }) {
  const { name, domain } = useBrand();
  return (
    <div className="flex min-h-screen flex-col bg-[linear-gradient(hsl(var(--auth-start,var(--primary))),hsl(var(--auth-end,var(--saffron-light))))]">
      <main className="flex flex-1 flex-col items-center px-4 pb-10 pt-6">
        <div className="mb-6 mt-2 text-center">
          {/* A long name drawn as words (no logo file) gets smaller letters so it fits a phone. */}
          <LogoMark size="xl" className={name.length > 10 ? "h-[62px] max-w-[300px] text-[22px] sm:h-[80px] sm:max-w-[420px] sm:text-[36px]" : "h-[62px] max-w-[260px] text-[34px] sm:h-[80px] sm:max-w-[320px] sm:text-[56px]"} />
          <p className="mt-1 text-sm font-bold uppercase tracking-[0.3em] text-white/85">Admin</p>
        </div>
        <form onSubmit={submit} className="w-full max-w-[350px] space-y-4 rounded-[4px] bg-background p-4 text-foreground shadow-[0_0_5px_0_#fff]" noValidate>
          <h1 className="flex items-center justify-center gap-1.5 text-[22px] font-normal text-primary">
            Login <Pointer className="size-5 rotate-180 fill-current" />
          </h1>
          <Field label="Email" error={errors.email} className="[&>span:first-child]:sr-only">
            <div className="flex">
              <Input
                type="email"
                autoComplete="username"
                placeholder="Email"
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                aria-invalid={Boolean(errors.email)}
                className="rounded-r-none"
                autoFocus
              />
              <Addon>
                <UserRound className="size-4 fill-current" />
              </Addon>
            </div>
          </Field>
          <Field label="Password" error={errors.password} className="[&>span:first-child]:sr-only">
            <div className="flex">
              <Input
                type="password"
                autoComplete="current-password"
                placeholder="Password"
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
                aria-invalid={Boolean(errors.password)}
                className="rounded-r-none"
              />
              <Addon>
                <KeyRound className="size-4" />
              </Addon>
            </div>
          </Field>
          <Button type="submit" className="relative w-full" loading={submitting}>
            Login
            <LogIn className="absolute right-3" />
          </Button>
        </form>
      </main>
      <footer className="flex flex-wrap items-center gap-x-6 bg-primary px-3 py-1 text-primary-foreground">
        <span className="text-sm font-bold">{domain || window.location.hostname || name}</span>
        <span className="flex-1 text-center text-2xl font-bold">24X7 Support</span>
      </footer>
    </div>
  );
}

const STAKE_INPUT =
  "h-11 w-full rounded-xl border border-sk-edge bg-black/30 px-3 text-base text-foreground shadow-card outline-none transition-colors hover:border-sk-sub focus:border-sk-sub [:root[data-mode=light]_&]:bg-white";

// The Hyper.EX.69 skin's sign-in, as the player site's (the reference casino's sign-in box): the logo
// over a card in the panel colour with 12px corners, labelled fields with slate edges, a blue
// Sign In, on the dimmed page with a soft blue glow.
function HyperLogin({ form, setForm, errors, submit, submitting }) {
  const { name } = useBrand();
  const [visible, setVisible] = useState(false);
  const field = (key, label, input) => (
    <label className="block space-y-1.5">
      <span className="text-sm font-semibold text-sk-text">
        {label} <span className="text-destructive">*</span>
      </span>
      {input}
      {errors[key] && <span className="block text-sm text-destructive">{errors[key]}</span>}
    </label>
  );
  return (
    <div className="relative min-h-screen overflow-hidden bg-sk-frame text-foreground">
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(80%_60%_at_50%_0%,rgba(20,117,225,.35),transparent_70%)]" />
      <main className="relative flex min-h-screen flex-col items-center justify-center px-3 py-8">
        <div className="mb-5 flex items-center gap-3">
          <LogoMark size="lg" className="h-16 max-w-[260px] sm:h-20 sm:max-w-[300px]" />
          <span className="rounded-full bg-sk-btn px-3 py-1 text-xs font-semibold text-sk-btn-fg">Admin</span>
        </div>
        <form onSubmit={submit} noValidate className="w-full max-w-[460px] space-y-4 rounded-xl bg-sk-panel p-4 pb-5 shadow-[0_20px_25px_-5px_rgba(0,0,0,.2),0_10px_10px_-5px_rgba(0,0,0,.08)]">
          <header className="flex h-8 items-center gap-2 text-lg font-bold">
            <UserRound className="size-5 fill-current" /> Sign In
          </header>
          <h1 className="text-xl font-bold">Welcome back to {name} Admin!</h1>
          {field(
            "email",
            "Email",
            <input type="email" autoComplete="username" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} aria-invalid={Boolean(errors.email)} className={STAKE_INPUT} autoFocus />,
          )}
          {field(
            "password",
            "Password",
            <span className="relative block">
              <input type={visible ? "text" : "password"} autoComplete="current-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} aria-invalid={Boolean(errors.password)} className={`${STAKE_INPUT} pr-12`} />
              <button type="button" onClick={() => setVisible((v) => !v)} aria-label={visible ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center hover:opacity-80">
                {visible ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
              </button>
            </span>,
          )}
          <Button type="submit" loading={submitting} className="h-11 w-full rounded-xl border-0 bg-primary text-sm font-semibold text-primary-foreground shadow-card hover:bg-primary hover:brightness-110">
            Sign In
          </Button>
        </form>
        <p className="mt-6 text-sm text-sk-text">Admin panel · 24×7 support</p>
      </main>
    </div>
  );
}
