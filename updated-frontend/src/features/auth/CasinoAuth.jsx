import { forwardRef, useEffect, useState } from "react";
import { ArrowRight, Eye, EyeOff, Gift, Headset, LockKeyhole, Phone, ShieldCheck, Ticket, UserRound, X } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useLocation, useNavigate, useOutlet } from "react-router-dom";

import { authApi } from "@/api/auth";
import { AppShell } from "@/app/layout/AppShell";
import { SupportLink } from "@/app/layout/skins/casino-parts";
import { AuthBackdrop } from "@/app/layout/skins/auth-backdrop";
import { useBrand, useSkin } from "@/config/brand";
import { useGameArt } from "@/config/game-art";
import { useSignupOpen } from "@/config/site";
import { useTopGames } from "@/features/home/casino-home-parts";
import { codeSchema, loginSchema, phoneSignupSchema, sanitizeMobile } from "@/features/auth/schemas";
import { usePhoneSignup } from "@/features/auth/phone-signup";
import { signIn } from "@/features/auth/session";
import { notifySuccess } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { LogoMark } from "@/ui/logo-mark";
import { CodeLoginLink } from "@/features/auth/CodeLoginPage";
import { WhatsAppNow } from "@/features/auth/WhatsAppHelp";

// The casino layouts' sign-in and register screens, each after its reference site (notes 10 Dec):
//   jackofalltrades  a dialog: brand art on the left, "Sign Up | Log In" tabs, pill fields and buttons;
//   mystakebt        a dialog: centred title, promo cards stacked on the left, square fields;
//   donbt            a dialog: two promo cards on the left, a gold display title, gold button;
//   rolletto         a narrow dialog: a title bar with a brand-colour mark, a banner, square fields;
//   goldenbt         sign-in a small centred dialog (gold title); register the form beside an art card;
//   jetsetspn        sign-in a small dialog (logo on top, gold-edged pill fields, gold LOG IN, red
//                    SIGN UP); register the form beside an art card ("Create your account!");
//   winstler         a dialog: an offer panel on the left, floating-label fields, a big pill button;
//   frestbt          a page inside the site: "Welcome to <name>" and art left, the form card right;
//   parimth          a page inside the site: one card, a head row (close, title, support), tall fields;
//   indie            a page inside the site: the logo, a drawn banner, "Register | Login" tabs with a
//                    gold line, outlined fields with icons, a glowing gold button;
//   kasino           a dialog: the offer line in the brand colour over square fields.
// The panel itself stays behind (its shell, with the home under a dialog). Colours come from the
// theme; the art is our own games' art and drawn panels; the words are ours.

const GOLD = "bg-[linear-gradient(90deg,hsl(var(--saffron-light)),hsl(var(--primary)))] text-primary-foreground";

/** Each layout's look. `login` / `register` override the shared fields for that screen. */
const LOOKS = {
  jackofalltrades: {
    frame: "dialog", art: "side", width: "md:max-w-[780px]", box: "rounded-[20px] bg-sk-panel", tabs: true, field: "icon",
    input: "h-12 rounded-full bg-sk-btn", button: "h-12 rounded-full bg-primary text-primary-foreground font-bold", link: "text-sk-ink font-bold", forgot: "text-sk-ink",
  },
  mystakebt: {
    frame: "dialog", art: "stack", width: "md:max-w-[880px]", box: "rounded-md bg-sk-panel", head: "center",
    input: "h-10 rounded border border-sk-edge bg-sk-cell", button: "h-10 rounded bg-primary text-primary-foreground font-semibold", link: "text-sk-ink font-semibold",
  },
  donbt: {
    frame: "dialog", art: "stack", width: "md:max-w-[860px]", box: "rounded-3xl border border-sk-edge bg-sk-panel", head: "display",
    input: "h-11 rounded-lg border border-sk-edge bg-sk-cell", button: cn("h-11 rounded-lg font-bold", GOLD), link: "text-sk-ink font-semibold",
  },
  rolletto: {
    frame: "dialog", art: "banner", width: "md:max-w-[460px]", box: "rounded-md bg-sk-panel", head: "bar",
    input: "h-11 rounded border border-sk-edge bg-transparent", button: "h-11 rounded bg-primary text-primary-foreground font-bold", link: "text-sk-ink font-semibold",
  },
  goldenbt: {
    frame: "dialog", head: "center", input: "h-11 rounded-md border border-sk-edge bg-transparent", button: cn("h-11 rounded-lg font-bold", GOLD), link: "text-sk-ink font-bold", forgot: "text-sk-ink",
    login: { art: null, width: "md:max-w-[400px]", box: "rounded-lg bg-sk-panel" },
    register: { art: "side-right", width: "md:max-w-[780px]", box: "rounded-2xl bg-sk-panel" },
  },
  jetsetspn: {
    frame: "dialog", field: "icon", input: "h-11 rounded-full border border-primary/70 bg-sk-alt/25", button: "h-10 rounded-sm bg-primary text-primary-foreground font-bold uppercase", second: "h-10 rounded-sm bg-sk-alt text-sk-alt-fg font-bold uppercase", link: "text-sk-ink font-semibold", forgot: "text-sk-ink",
    login: { art: null, head: "logo", width: "md:max-w-[380px]", box: "rounded-sm border border-sk-edge/40 bg-black" },
    register: { art: "side", head: "accent", width: "md:max-w-[720px]", box: "rounded-sm bg-sk-panel" },
  },
  winstler: {
    frame: "dialog", art: "side", width: "md:max-w-[760px]", box: "rounded-[20px] bg-sk-panel", field: "float",
    input: "h-14 rounded-xl border border-sk-edge bg-sk-btn", button: "h-12 rounded-full bg-primary text-primary-foreground font-black uppercase", link: "text-sk-ink font-semibold",
  },
  frestbt: {
    frame: "page", field: "icon", head: "small", box: "rounded-2xl border border-sk-edge bg-sk-panel",
    input: "h-11 rounded-lg bg-sk-btn", button: "h-12 rounded-lg bg-primary text-primary-foreground font-bold shadow-[0_6px_24px_hsl(var(--primary)/.45)]", link: "text-sk-ink font-semibold", forgot: "text-sk-ink", arrow: true,
  },
  parimth: {
    frame: "page", head: "row", box: "rounded-xl border border-sk-line bg-sk-panel",
    input: "h-14 rounded border border-sk-edge bg-sk-panel", button: "h-14 rounded bg-primary text-primary-foreground font-bold", link: "text-sk-ink font-semibold", forgot: "text-sk-ink",
  },
  indie: {
    frame: "page", head: "line-tabs", field: "icon", box: "rounded-[10px] border border-sk-line bg-sk-panel", strength: true,
    input: "h-12 rounded-[5px] border border-sk-edge bg-sk-cell focus-within:border-primary", button: "h-12 rounded-[5px] font-bold shadow-[0_4px_22px_hsl(var(--primary)/.4)] bg-[linear-gradient(180deg,hsl(var(--saffron-light)),hsl(var(--primary)))] text-primary-foreground", link: "text-sk-ink font-semibold", forgot: "text-sk-ink",
  },
  kasino: {
    frame: "dialog", width: "md:max-w-[460px]", box: "rounded-2xl bg-sk-bar", head: "offer",
    input: "h-11 rounded-lg bg-sk-btn", button: "h-11 rounded-lg bg-primary text-primary-foreground font-bold", link: "text-sk-ink font-semibold", forgot: "text-sk-ink",
  },
};

const lookOf = (skin, screen) => {
  const base = LOOKS[skin] ?? LOOKS.kasino;
  return { field: "plain", second: "h-11 rounded-md bg-sk-btn text-foreground font-semibold", ...base, ...(base[screen] ?? {}) };
};

/** Which screen the route is: "login", "register", or another auth step (codes, reset). */
const screenOf = (pathname) => (pathname.startsWith("/register") && !pathname.includes("verify") ? "register" : pathname === "/login" ? "login" : "other");

/** The frame (AuthLayout uses it for the casino layouts): the panel behind, the screen over or in it. */
export function CasinoAuthFrame() {
  const skin = useSkin();
  const { pathname } = useLocation();
  const outlet = useOutlet();
  const look = lookOf(skin, screenOf(pathname));
  if (look.frame === "page") {
    return (
      <AuthBackdrop.Provider value={{ kind: "page", node: <AuthPage look={look}>{outlet}</AuthPage> }}>
        <AppShell />
      </AuthBackdrop.Provider>
    );
  }
  return (
    <AuthBackdrop.Provider value={{ kind: "dialog" }}>
      <AppShell />
      <AuthDialog look={look}>{outlet}</AuthDialog>
    </AuthBackdrop.Provider>
  );
}

function AuthDialog({ look, children }) {
  const navigate = useNavigate();
  const close = () => navigate("/");
  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && navigate("/");
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [navigate]);
  const side = look.art === "side" || look.art === "side-right" || look.art === "stack";
  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto overscroll-contain bg-black/70 backdrop-blur-[2px]" onMouseDown={(event) => event.target === event.currentTarget && close()}>
      <div className="flex min-h-full items-start justify-center p-3 md:items-center md:p-6" onMouseDown={(event) => event.target === event.currentTarget && close()}>
        <div role="dialog" aria-modal="true" className={cn("relative w-full max-w-[440px] text-foreground shadow-[0_20px_60px_rgba(0,0,0,.5)]", look.width, look.box)}>
          <button type="button" onClick={close} aria-label="Close" className="absolute right-3 top-3 z-10 flex size-8 items-center justify-center rounded-full bg-black/30 text-foreground/80 transition-colors hover:bg-black/50 hover:text-foreground">
            <X className="size-4" />
          </button>
          <div className={cn(side && "md:grid md:grid-cols-2 md:gap-6", "p-4 md:p-5")}>
            {side && look.art !== "side-right" && <ArtPanel look={look} />}
            <div className="min-w-0">{children}</div>
            {look.art === "side-right" && <ArtPanel look={look} />}
          </div>
        </div>
      </div>
    </div>
  );
}

function AuthPage({ look, children }) {
  const name = useBrand((b) => b.name);
  const art = useGameArt();
  const [hero] = useTopGames(1);
  if (look.head === "line-tabs") return <IndieCard look={look}>{children}</IndieCard>;
  if (look.head === "row") {
    // parimth: the card alone, centred under the site's header.
    return <div className={cn("mx-auto my-6 w-full max-w-[560px] p-4 md:p-6", look.box)}>{children}</div>;
  }
  return (
    <div className="mx-auto grid w-full max-w-[1100px] items-center gap-8 py-6 md:grid-cols-2 md:py-12">
      <div className="hidden flex-col gap-6 md:flex">
        <h1 className="text-4xl font-extrabold leading-tight text-foreground lg:text-5xl">
          Welcome to
          <br />
          {name}
        </h1>
        {hero && <img src={art(hero)} alt="" className="w-[280px] -rotate-3 rounded-3xl object-cover shadow-[0_30px_80px_hsl(var(--primary)/.35)]" />}
      </div>
      <div className={cn("w-full p-5 md:ml-auto md:max-w-[440px] md:p-8", look.box)}>{children}</div>
    </div>
  );
}

/** indie: one card under the header: the logo over a drawn gold banner with our games, then the form and the help line. */
function IndieCard({ look, children }) {
  const art = useGameArt();
  const games = useTopGames(3);
  return (
    <div className={cn("mx-auto my-2 w-full max-w-[460px] overflow-hidden md:my-8", look.box)}>
      <div className="relative flex h-[116px] items-center overflow-hidden bg-[radial-gradient(70%_130%_at_85%_50%,#5a3b0b,transparent_70%),linear-gradient(100deg,#0a0a0a,#241a0a)] px-5">
        <span className="relative z-10">
          <LogoMark size="md" onDark className="h-9 max-w-[150px]" />
          <span className="mt-2 block text-xs text-white/75">Casino and sports in one wallet</span>
        </span>
        <span aria-hidden="true" className="absolute inset-y-0 right-[84px] flex items-center justify-center">
          {games.map((game, i) => (
            <img key={game.id} src={art(game)} alt="" className={cn("absolute h-[70%] max-w-none rounded-lg shadow-[0_8px_20px_rgba(0,0,0,.6)]", ["-translate-x-10 -rotate-[9deg]", "z-10 h-[84%]", "translate-x-10 rotate-[9deg]"][i])} />
          ))}
        </span>
      </div>
      <div className="p-4 md:p-6">{children}</div>
      <SupportLink className="flex h-12 w-full items-center justify-center gap-2 border-t border-sk-line text-sm text-sk-sub hover:text-sk-ink">
        <Headset className="size-4" /> Customer service
      </SupportLink>
    </div>
  );
}

/** How strong a new password is, as four bars (length, letters and numbers, capitals, signs). */
function Strength({ value }) {
  const score = value ? [value.length >= 8, /[a-z]/i.test(value) && /\d/.test(value), /[A-Z]/.test(value) && /[a-z]/.test(value), /[^A-Za-z0-9]/.test(value)].filter(Boolean).length : 0;
  const tone = ["", "bg-destructive", "bg-sk-alt", "bg-primary", "bg-success"][score];
  return (
    <div className="flex items-center gap-1.5 px-1" aria-label={value ? `Password strength ${score} of 4` : undefined}>
      {[1, 2, 3, 4].map((i) => (
        <span key={i} className={cn("h-1 flex-1 rounded-full transition-colors", i <= score ? tone : "bg-sk-line")} />
      ))}
    </div>
  );
}

/** Our own art beside the form: the logo, three of our games and a line (hidden on phones). */
function ArtPanel({ look }) {
  const art = useGameArt();
  const games = useTopGames(3);
  if (look.art === "stack") {
    const cards = [
      ["Welcome offer", "100% on your first deposit"],
      ["Live sports", "Odds on every match, in play"],
      ["Our own games", "Crash, slots and tables"],
    ];
    return (
      <div className="hidden flex-col gap-3 md:flex">
        {cards.map(([tag, line], i) => (
          <div key={tag} className="relative flex h-[118px] items-center overflow-hidden rounded-2xl bg-[linear-gradient(110deg,hsl(var(--primary)/.45),hsl(var(--sk-alt)/.35)_55%,hsl(var(--sk-head)))] px-4">
            <span className="relative z-10 max-w-[60%]">
              <span className="block text-xs font-bold uppercase text-foreground/80">{tag}</span>
              <span className="font-display text-xl font-extrabold uppercase leading-tight text-foreground">{line}</span>
            </span>
            {games[i] && <img src={art(games[i])} alt="" className="absolute -bottom-3 right-3 h-[120%] rotate-6 rounded-xl object-cover shadow-xl" />}
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="relative hidden min-h-[440px] flex-col overflow-hidden rounded-2xl bg-[radial-gradient(90%_70%_at_50%_100%,hsl(var(--primary)/.45),transparent_70%),linear-gradient(160deg,hsl(var(--sk-alt)/.5),hsl(var(--sk-head)))] p-5 md:flex">
      <LogoMark size="md" className="h-8 max-w-[160px]" />
      <div className="relative mt-auto h-[230px]">
        {games.map((game, i) => (
          <img
            key={game.id}
            src={art(game)}
            alt=""
            className={cn("absolute bottom-0 h-[200px] rounded-xl object-cover shadow-[0_12px_30px_rgba(0,0,0,.5)]", ["left-0 -rotate-6", "left-1/2 z-10 h-[230px] -translate-x-1/2", "right-0 rotate-6"][i])}
          />
        ))}
      </div>
      <p className="mt-5 font-display text-2xl font-extrabold leading-tight text-foreground">Casino &amp; sports</p>
      <p className="text-sm text-foreground/80">One wallet for every game and every match.</p>
    </div>
  );
}

/** The head over the form, in the layout's style. */
function Head({ look, screen }) {
  const name = useBrand((b) => b.name);
  const navigate = useNavigate();
  const golden = useSkin() === "goldenbt";
  const title = screen === "register" ? "Sign Up" : "Log In";
  if (look.head === "line-tabs") {
    return (
      <div className="mb-5 flex border-b border-sk-line">
        {[["register", "Register", "/register"], ["login", "Login", "/login"]].map(([key, label, to]) => (
          <Link key={key} to={to} replace aria-current={screen === key ? "page" : undefined} className={cn("-mb-px flex h-11 flex-1 items-center justify-center border-b-2 text-base font-bold transition-colors", screen === key ? "border-primary text-sk-ink" : "border-transparent text-sk-sub hover:text-foreground")}>
            {label}
          </Link>
        ))}
      </div>
    );
  }
  if (look.tabs) {
    return (
      <div className="mb-5 flex gap-4 pr-10 text-sm">
        {[["register", "Sign Up", "/register"], ["login", "Log In", "/login"]].map(([key, label, to]) => (
          <Link key={key} to={to} replace className={cn("font-bold transition-colors", screen === key ? "text-foreground" : "text-sk-sub hover:text-foreground")}>
            {label}
          </Link>
        ))}
      </div>
    );
  }
  if (look.head === "logo") return <LogoMark size="md" className="mx-auto mb-6 mt-2 h-10 max-w-[200px]" />;
  if (look.head === "bar") {
    return (
      <div className="-mx-4 -mt-4 mb-4 flex h-12 items-center border-l-4 border-primary bg-sk-head px-4 pr-12 text-base font-bold text-foreground md:-mx-5 md:-mt-5">
        {screen === "register" ? "Registration" : "Log In"}
      </div>
    );
  }
  if (look.head === "display") {
    return (
      <h1 className="mb-5 pr-10 font-display text-2xl font-black uppercase leading-tight">
        <span className="bg-[linear-gradient(90deg,hsl(var(--saffron-light)),hsl(var(--primary)))] bg-clip-text text-transparent">{screen === "register" ? "Welcome to the family!" : "Welcome back!"}</span>
      </h1>
    );
  }
  if (look.head === "offer") {
    return (
      <div className="mb-5 pr-10 text-center">
        <p className="text-base font-black uppercase text-foreground">{screen === "register" ? "Get up to" : "Welcome back"}</p>
        <p className="text-2xl font-black uppercase text-sk-ink">{screen === "register" ? "100% + weekly cashback!" : `to ${name}`}</p>
      </div>
    );
  }
  if (look.head === "row") {
    return (
      <div className="-mx-4 -mt-4 mb-4 grid grid-cols-[48px_1fr_48px] items-center border-b border-sk-line px-1 py-3 md:-mx-5 md:-mt-5">
        <button type="button" onClick={() => navigate("/")} aria-label="Close" className="flex size-9 items-center justify-center rounded text-sk-sub hover:text-foreground md:invisible">
          <X className="size-5" />
        </button>
        <h1 className="text-center text-lg font-medium text-foreground">{screen === "register" ? "Sign up" : "Log in"}</h1>
        <Link to="/support" aria-label="Support" className="flex size-9 items-center justify-center rounded text-sk-sub hover:text-foreground">
          <Headset className="size-5" />
        </Link>
      </div>
    );
  }
  if (look.head === "small") return <h1 className="mb-6 text-sm font-bold text-sk-ink">{title}</h1>;
  if (look.head === "accent") return <h1 className="mb-5 pr-10 text-center text-xl font-bold text-sk-ink">{screen === "register" ? "Create your account!" : "Log In"}</h1>;
  if (look.head === "center" && screen === "register" && golden) {
    return (
      <h1 className="mb-5 pr-10 text-center text-2xl font-bold text-foreground">
        Join <span className="text-sk-ink">{name}</span> Casino
      </h1>
    );
  }
  if (look.head === "center") return <h1 className={cn("mb-5 px-10 text-center text-xl font-bold", golden ? "text-sk-ink" : "text-foreground")}>{title}</h1>;
  return <h1 className="mb-5 pr-10 text-lg font-bold text-foreground">{screen === "register" ? "Create an account" : "Log in"}</h1>;
}

/** A field in the layout's style: placeholder only, an icon before it, or a floating label. */
const Field = forwardRef(function Field({ look, label, icon: Icon, error, type = "text", reveal, ...input }, ref) {
  const [shown, setShown] = useState(false);
  const kind = look.field;
  const real = reveal ? (shown ? "text" : "password") : type;
  return (
    <div>
      <label className={cn("relative flex items-center text-foreground focus-within:ring-2 focus-within:ring-primary/40", look.input, error && "ring-2 ring-destructive/60")}>
        {kind === "icon" && Icon && <Icon className="absolute left-4 size-4 text-sk-sub" />}
        {kind === "float" && <span className="pointer-events-none absolute left-4 top-2 text-[11px] text-sk-sub">{label}</span>}
        <input
          ref={ref}
          type={real}
          placeholder={kind === "float" ? "" : label}
          aria-label={label}
          className={cn(
            "size-full min-w-0 rounded-[inherit] bg-transparent text-base text-foreground outline-none placeholder:text-sk-sub md:text-sm",
            kind === "icon" ? "pl-11 pr-4" : "px-4",
            kind === "float" && "pt-4",
            reveal && "pr-11"
          )}
          {...input}
        />
        {reveal && (
          <button type="button" onClick={() => setShown((v) => !v)} aria-label={shown ? "Hide password" : "Show password"} className="absolute right-3 text-sk-sub hover:text-foreground">
            {shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
      </label>
      {error && <p className="mt-1 px-1 text-xs text-destructive">{error}</p>}
    </div>
  );
});

function Submit({ look, busy, children }) {
  return (
    <button type="submit" disabled={busy} className={cn("relative flex w-full items-center justify-center gap-2 transition-[filter] hover:brightness-110 disabled:opacity-60", look.button)}>
      {busy ? "Please wait…" : children}
      {look.arrow && !busy && <ArrowRight className="absolute right-4 size-5" />}
    </button>
  );
}

/** India's flag in a box (the country picker of the reference, fixed to +91). */
function Flag({ look }) {
  return (
    <span className={cn("flex items-center justify-center", look.input)} title="India (+91)">
      <svg viewBox="0 0 24 16" className="h-4 w-6 rounded-[2px]" aria-hidden="true">
        <rect width="24" height="16" fill="#fff" />
        <rect width="24" height="5.33" fill="#ff9933" />
        <rect y="10.67" width="24" height="5.33" fill="#138808" />
        <circle cx="12" cy="8" r="2" fill="none" stroke="#000080" strokeWidth=".6" />
      </svg>
    </span>
  );
}

function Or() {
  return (
    <div className="my-4 flex items-center gap-3 text-xs text-sk-sub">
      <span className="h-px flex-1 bg-sk-line" /> Or <span className="h-px flex-1 bg-sk-line" />
    </div>
  );
}

/** Sign-in (LoginPage hands over to this in the casino layouts). Mobile number and password. */
export function CasinoLogin() {
  const skin = useSkin();
  const look = lookOf(skin, "login");
  const navigate = useNavigate();
  const [resetting, setResetting] = useState(false);
  const form = useForm({ resolver: zodResolver(loginSchema), defaultValues: { mobile: "", password: "" } });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = async (values) => {
    try {
      const res = await authApi.loginWithMobile(values);
      if (res.status) {
        signIn(res.access_token, res.referesh_token);
        navigate("/");
      }
    } catch {
      // The API client has already shown the error.
    }
  };

  const forgot = async () => {
    const mobile = form.getValues("mobile");
    if (mobile.length !== 10) {
      form.setError("mobile", { message: "Enter your 10-digit mobile number first" });
      return;
    }
    setResetting(true);
    try {
      const res = await authApi.forgotPassword({ mobile });
      if (res.status) {
        notifySuccess(res.message);
        navigate("/forgot-password/verify-otp", { state: { mobile, verificationToken: res.verificationToken, firebase: res.firebase } });
      }
    } catch {
      // Already shown by the API client.
    } finally {
      setResetting(false);
    }
  };

  const mobile = form.register("mobile");
  const pm = skin === "parimth";
  const [typedMobile, typedPassword] = form.watch(["mobile", "password"]);
  const filled = Boolean(typedMobile && typedPassword);
  return (
    <>
      <Head look={look} screen="login" />
      {pm && <Tabs items={["Phone number"]} />}
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3" noValidate>
        {pm ? (
          <div className="grid grid-cols-[58px_minmax(0,1fr)] gap-2">
            <Flag look={look} />
            <Field look={{ ...look, field: "float" }} label="Phone number" inputMode="numeric" maxLength={10} autoComplete="tel-national" error={errors.mobile?.message} {...mobile} onChange={(e) => form.setValue("mobile", sanitizeMobile(e.target.value), { shouldValidate: Boolean(errors.mobile) })} />
          </div>
        ) : (
          <Field look={look} label="Mobile number" icon={UserRound} inputMode="numeric" autoComplete="tel-national" error={errors.mobile?.message} {...mobile} onChange={(e) => form.setValue("mobile", sanitizeMobile(e.target.value), { shouldValidate: Boolean(errors.mobile) })} />
        )}
        <Field look={look} label="Password" icon={LockKeyhole} reveal autoComplete="current-password" error={errors.password?.message} {...form.register("password")} />
        <div className={cn("flex items-center gap-3", pm ? "justify-start pb-5" : "justify-end")}>
          <CodeLoginLink className={cn("mr-auto", pm ? "text-base" : "text-xs", look.forgot ?? "text-sk-sub")} />
          <button type="button" onClick={forgot} disabled={resetting} className={cn("hover:underline disabled:opacity-50", pm ? "text-base" : "text-xs font-semibold", look.forgot ?? "text-sk-sub")}>
            {resetting ? "Sending code…" : pm ? "Forgot your password?" : "Forgot password?"}
          </button>
        </div>
        <div className="pt-1">
          {/* Parimatch's button stays grey until both fields are filled. */}
          <Submit look={pm && !filled ? { ...look, button: "h-14 rounded bg-sk-head text-sk-sub font-medium" } : look} busy={isSubmitting}>
            {pm ? "Log in" : "Log In"}
          </Submit>
        </div>
      </form>
      <WhatsAppNow rounded={look.whatsapp ?? "rounded"} />
      {skin === "jetsetspn" ? (
        <>
          <Or />
          <Link to="/register" className={cn("flex w-full items-center justify-center hover:brightness-110", look.second)}>
            Sign Up
          </Link>
          <p className="mt-4 text-center text-xs text-sk-sub">(Takes less than a minute to register!)</p>
          <p className="mt-1 flex items-center justify-center gap-1 text-xs text-sk-sub">
            <ShieldCheck className="size-3.5" /> Safe and secure
          </p>
        </>
      ) : (
        <p className={cn("mt-5 text-center", pm ? "text-lg text-foreground/90" : "text-sm text-sk-sub")}>
          Don&apos;t have an account?{" "}
          <Link to="/register" replace className={cn(look.link, pm && "font-normal")}>
            {pm ? "Sign up" : "Sign Up"}
          </Link>
        </p>
      )}
    </>
  );
}

function Tabs({ items }) {
  return (
    <div className="mb-4 flex rounded bg-sk-head p-1">
      {items.map((item, i) => (
        <span key={item} className={cn("flex h-8 flex-1 items-center justify-center rounded text-sm", i === 0 ? "bg-sk-btn text-foreground" : "text-sk-sub")}>
          {item}
        </span>
      ))}
    </div>
  );
}

/** Register (RegisterPage hands over to this in the casino layouts): mobile number only, then a code. */
export function CasinoRegister() {
  const skin = useSkin();
  const look = lookOf(skin, "register");
  const open = useSignupOpen();
  const navigate = useNavigate();
  const signup = usePhoneSignup({ recaptchaId: "signup-recaptcha", navigate });
  const form = useForm({
    resolver: zodResolver(phoneSignupSchema),
    defaultValues: { mobile: "", password: "", confirm_password: "", referral_code: new URLSearchParams(window.location.hash.split("?")[1] ?? "").get("referralCode") ?? "", tandc: false },
  });
  const codeForm = useForm({ resolver: zodResolver(codeSchema), defaultValues: { code: "" } });
  const { errors } = form.formState;
  const submitLabel = skin === "winstler" || skin === "jetsetspn" ? "Continue" : skin === "rolletto" ? "Finish" : "Sign Up";

  return (
    <>
      <Head look={look} screen="register" />
      {look.art === "banner" && <Banner />}
      <div id="signup-recaptcha" />
      {signup.stage === "code" ? (
        <form onSubmit={codeForm.handleSubmit(({ code }) => signup.confirm(code))} className="space-y-3" noValidate>
          <p className="text-sm text-sk-sub">
            We sent a 6-digit code to <span className="font-semibold text-foreground">+91 {signup.mobile}</span>.
          </p>
          <Field
            look={look}
            label="Verification code"
            icon={ShieldCheck}
            inputMode="numeric"
            autoComplete="one-time-code"
            error={codeForm.formState.errors.code?.message}
            {...codeForm.register("code")}
            onChange={(e) => codeForm.setValue("code", e.target.value.replace(/\D/g, "").slice(0, 6))}
          />
          <div className="pt-1">
            <Submit look={look} busy={signup.busy}>
              Verify
            </Submit>
          </div>
          <button type="button" onClick={signup.back} className={cn("w-full text-center text-sm", look.link)}>
            Change number or send again
          </button>
        </form>
      ) : (
        <form onSubmit={form.handleSubmit(signup.sendCode)} className="space-y-3" noValidate>
          <div className={cn("grid gap-2", skin === "parimth" ? "grid-cols-[58px_minmax(0,1fr)]" : "grid-cols-[76px_minmax(0,1fr)]")}>
            {skin === "parimth" ? <Flag look={look} /> : <span className={cn("flex items-center justify-center text-sm font-semibold text-foreground", look.input)}>+91</span>}
            <Field look={look} label="Mobile number" icon={Phone} inputMode="numeric" maxLength={10} autoComplete="tel-national" error={errors.mobile?.message} {...form.register("mobile")} onChange={(e) => form.setValue("mobile", sanitizeMobile(e.target.value), { shouldValidate: Boolean(errors.mobile) })} />
          </div>
          <Field look={look} label="Password" icon={LockKeyhole} reveal autoComplete="new-password" error={errors.password?.message} {...form.register("password")} />
          {look.strength && <Strength value={form.watch("password")} />}
          <Field look={look} label="Confirm password" icon={LockKeyhole} reveal autoComplete="new-password" error={errors.confirm_password?.message} {...form.register("confirm_password")} />
          <Field look={look} label="Referral code (optional)" icon={Ticket} error={errors.referral_code?.message} {...form.register("referral_code")} />
          <label className="flex items-start gap-2.5 pt-1 text-xs text-sk-sub">
            <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-[hsl(var(--primary))]" {...form.register("tandc")} />
            <span>
              I am over 18 years old and accept the <span className={look.link}>Terms &amp; Conditions</span>
            </span>
          </label>
          {errors.tandc && <p className="px-1 text-xs text-destructive">{errors.tandc.message}</p>}
          {open ? (
            <div className="pt-1">
              <Submit look={look} busy={signup.busy}>
                {submitLabel}
              </Submit>
            </div>
          ) : (
            <p className="flex items-start gap-2 rounded-lg bg-sk-head p-3 text-xs text-sk-text">
              <Gift className="mt-0.5 size-4 shrink-0 text-sk-ink" />
              New accounts are opened by your agent on this site for now. Ask your agent for a login, then sign in.
            </p>
          )}
        </form>
      )}
      <WhatsAppNow rounded={look.whatsapp ?? "rounded"} />
      {skin === "jetsetspn" ? (
        <>
          <Or />
          <p className="mb-2 text-center text-sm text-sk-sub">Already have an account?</p>
          <Link to="/login" replace className={cn("flex w-full items-center justify-center hover:brightness-110", look.second)}>
            Log In
          </Link>
        </>
      ) : (
        <p className="mt-5 text-center text-sm text-sk-sub">
          Already have an account?{" "}
          <Link to="/login" replace className={look.link}>
            Log in
          </Link>
        </p>
      )}
    </>
  );
}

/** Rolletto's banner over its registration form. */
function Banner() {
  const art = useGameArt();
  const [game] = useTopGames(1);
  return (
    <div className="relative mb-4 flex h-[92px] items-center overflow-hidden rounded bg-[linear-gradient(110deg,hsl(var(--sk-head)),hsl(var(--primary)/.35))] px-4">
      <span className="relative z-10">
        <span className="block text-[11px] font-bold uppercase text-sk-ink">Welcome bonus</span>
        <span className="font-display text-xl font-extrabold uppercase text-foreground">100% first deposit</span>
      </span>
      {game && <img src={art(game)} alt="" className="absolute -bottom-4 right-4 h-[130%] rotate-6 rounded-lg object-cover" />}
    </div>
  );
}
