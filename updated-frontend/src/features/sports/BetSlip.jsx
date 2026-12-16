import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useSlipOpen } from "@/app/layout/skins/phone-bar";
import { useExchange } from "@/config/brand";
import { useStakeButtons } from "@/stores/stake-buttons";
import { notifyError, notifyInfo, notifySuccess } from "@/lib/notify";
import { useIsAuthenticated } from "@/stores/session-store";
import { cn, formatINR } from "@/lib/utils";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";

import { SIDE_LABEL, betMoney, sideTone } from "./bet-math";
import { priceText, reasonText, termsText } from "./labels";
import { betOutcome, placeBet } from "./use-sports";

const CHIPS = [100, 500, 1000, 5000];

// A fresh id per submission: sending it again (a retry) can never place a second bet.
// (crypto.randomUUID needs https; this also works on a plain-http test site.)
const newRef = () => {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
};

/** What the chosen side of the market offers right now, or null if it cannot be bet. */
const liveTerms = (market, pick) => {
  if (!market || market.status !== "OPEN") return null;
  if (market.kind === "RUNNERS") {
    const selection = market.selections.find((s) => s.id === pick.selectionId);
    const price = pick.side === "BACK" ? selection?.back : selection?.lay;
    return price ? { price } : null;
  }
  if (!market.line) return null;
  return pick.side === "YES" ? { line: market.line.yesLine, rate: market.line.yesRate } : { line: market.line.noLine, rate: market.line.noRate };
};

/**
 * The bet slip for one pick. `pick` holds the terms the player tapped; the slip
 * follows the live market and asks before betting at anything different.
 */
export function BetSlip({ pick, market, onClose, onChange, look }) {
  // `look` "casino": the plain slip in the casino skin's own colours (those skins are exchange layouts).
  const exchange = useExchange() && look !== "casino";
  // The exchange slip's quick stakes: the player's own "Set Button Values".
  const stakeButtons = useStakeButtons((state) => state.buttons);
  const [stake, setStake] = useState("");
  const [acceptAny, setAcceptAny] = useState(false);
  const [busy, setBusy] = useState(false);
  // Guests watch with a view-only pass: a bet needs an account.
  const real = useIsAuthenticated();
  const navigate = useNavigate();
  useEffect(() => setStake(""), [pick.marketId, pick.selectionId, pick.side]);
  // Floating buttons (e.g. a support bubble) step aside so they never cover Place Bet.
  useSlipOpen(true);

  const now = liveTerms(market, pick);
  const runners = market?.kind === "RUNNERS";
  const moved = now && (runners ? now.price !== pick.price : now.line !== pick.line || now.rate !== pick.rate);
  // Same rule as the server: a better price is simply given to the player, a worse one needs
  // their say-so, and a moved line is a different bet.
  const forSide = pick.side === "BACK" || pick.side === "YES";
  const worse = moved && (runners ? (forSide ? now.price < pick.price : now.price > pick.price) : now.line !== pick.line || (forSide ? now.rate < pick.rate : now.rate > pick.rate));
  const blocked = worse && !(runners && acceptAny);
  const money = betMoney({ side: pick.side, price: pick.price, rate: pick.rate }, stake);
  const amount = Number(stake);
  const title = runners ? market.selections.find((s) => s.id === pick.selectionId)?.name : `${pick.line} runs`;

  const submit = async () => {
    if (!real) {
      notifyInfo("Log in to place bets. Sports bets are real money only.");
      navigate("/login");
      return;
    }
    setBusy(true);
    try {
      const reply = await placeBet({ clientRef: newRef(), marketId: pick.marketId, side: pick.side, stake: amount, acceptAnyPrice: acceptAny, ...(runners ? { selectionId: pick.selectionId, price: pick.price } : { line: pick.line, rate: pick.rate }) });
      if (!reply.ok) {
        if (reply.code === "PRICE_CHANGED" && reply.current) {
          onChange({ ...pick, ...reply.current });
          notifyError("The price changed. Check the new price and place the bet again.");
        } else notifyError(reply.message);
        return;
      }
      // In play the bet is held for a few seconds and the price checked again before it is accepted.
      const final = await betOutcome(reply.bet.id);
      if (!final) notifySuccess("Your bet is being processed. See My bets.");
      else if (final.status === "ACCEPTED" || final.status === "SETTLED") {
        notifySuccess(`Bet placed: ${SIDE_LABEL[final.side]} ${termsText(final)}`);
        onClose();
      } else notifyError(final.rejectReason ?? "The bet was not placed.");
    } finally {
      setBusy(false);
    }
  };

  if (exchange) {
    // The exchange slip: "Place Bet" on slate, then a light-blue (back) or pink (lay) sheet
    // with the selection, odds, stake and profit in a row, the stake chips and Reset / Submit.
    // Each tone with its theme's text colour (src/index.css --back-fg / --lay-fg), so every value
    // reads on it whatever the theme (light text on pale tiles was unreadable in the casino skins).
    const tone = sideTone(pick.side) === "for" ? "bg-back text-back-foreground" : "bg-lay text-lay-foreground";
    return (
      <section className="bg-card text-card-foreground" aria-label="Bet slip">
        <div className="flex items-center justify-between bg-exch-slate px-2 py-1 text-white">
          <h4 className="text-sm font-bold">Place Bet</h4>
          <button type="button" className="flex size-6 items-center justify-center" onClick={onClose} aria-label="Close bet slip">
            <X className="size-4" />
          </button>
        </div>
        <div className={cn(tone, "pb-2")}>
          <div className="grid grid-cols-[1.2fr_1fr_1fr_1fr] bg-tab px-1.5 py-1 text-sm font-bold text-foreground">
            <span>(Bet for)</span>
            <span>Odds</span>
            <span>Stake</span>
            <span className="text-right">Profit</span>
          </div>
          <div className="grid grid-cols-[1.2fr_1fr_1fr_1fr] items-center gap-1 px-1.5 py-1.5 text-sm">
            <span className="min-w-0">
              <b className="block truncate">{title}</b>
              <span className="block truncate text-[11px]">
                {SIDE_LABEL[pick.side]} · {market?.name}
              </span>
            </span>
            <span className="h-8 border border-black/25 bg-background px-1.5 text-sm font-bold leading-[30px] tabular-nums text-foreground">{runners ? priceText(pick.price) : `${pick.line} @ ${pick.rate}`}</span>
            <input type="number" inputMode="decimal" min="0" value={stake} onChange={(e) => setStake(e.target.value)} aria-label="Stake" className="h-8 w-full min-w-0 border border-black/25 bg-background px-1.5 text-sm font-bold text-foreground outline-none focus:ring-2 focus:ring-primary" />
            <b className="whitespace-nowrap text-right text-[13px] tabular-nums">{formatINR(money.profit)}</b>
          </div>

          {!now && <p className="mx-1.5 bg-white px-2 py-1 text-xs font-semibold text-black">{market?.status === "SUSPENDED" ? `${reasonText(market.reason)} — the slip reopens with the market.` : "This market is closed."}</p>}
          {moved && (
            <div className="mx-1.5 flex items-center justify-between gap-2 bg-white px-2 py-1 text-xs text-black">
              <span>
                {worse ? "Price changed — now" : "Better price now"} <b className="tabular-nums">{runners ? priceText(now.price) : `${now.line} @ ${now.rate}`}</b>
              </span>
              <button type="button" className="font-bold text-[#0b62a4] underline" onClick={() => onChange({ ...pick, ...now })}>
                Use new price
              </button>
            </div>
          )}

          <div className="grid grid-cols-4 gap-1 px-1.5 pt-1.5">
            {stakeButtons.map((chip, i) => (
              <button key={i} type="button" className="h-8 bg-tab text-sm font-bold text-foreground hover:brightness-110" onClick={() => setStake(String((Number(stake) || 0) + chip.value))}>
                {chip.label}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between px-1.5 pt-1.5 text-sm font-semibold">
            <span>
              {money.liability === amount ? "Stake" : "Liability"} <b className="tabular-nums">{formatINR(money.liability)}</b>
            </span>
            <button type="button" className="underline" onClick={() => setStake("")}>
              clear
            </button>
          </div>
          {runners && (
            <label className="flex items-center gap-2 px-1.5 pt-1 text-sm font-semibold">
              <input type="checkbox" checked={acceptAny} onChange={(e) => setAcceptAny(e.target.checked)} className="size-3.5 accent-[hsl(var(--primary))]" />
              Accept any odds
            </label>
          )}
          <div className="flex gap-1.5 px-1.5 pt-2">
            <Button type="button" className="h-10 flex-1 border-0 bg-[#b71c1c] text-sm font-bold text-white hover:bg-[#9a1717]" onClick={() => setStake("")}>
              Reset
            </Button>
            <Button type="button" className="h-10 flex-[2] border-0 bg-[#1b7f3b] text-sm font-bold text-white hover:bg-[#166a31] disabled:bg-[#1b7f3b]/60" disabled={busy || !now || (real && !(amount > 0)) || blocked} onClick={submit}>
              {busy ? "Placing…" : real ? "Place Bet" : "Log in to bet"}
            </Button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className={look === "casino" ? "space-y-3 p-3 text-sk-text" : "surface-panel space-y-3 p-4"} aria-label="Bet slip">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-xs text-muted-foreground">{market?.name}</p>
          <p className="truncate font-semibold">
            <span className={sideTone(pick.side) === "for" ? "text-sky-300" : "text-rose-300"}>{SIDE_LABEL[pick.side]}</span> {title}{" "}
            <span className="tabular-nums text-muted-foreground">@ {runners ? priceText(pick.price) : pick.rate}</span>
          </p>
        </div>
        <Button variant="ghost" size="icon" className="size-8 shrink-0" onClick={onClose} aria-label="Close bet slip">
          <X />
        </Button>
      </div>

      {!now && <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">{market?.status === "SUSPENDED" ? `${reasonText(market.reason)} — the slip reopens with the market.` : "This market is closed."}</p>}
      {moved && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/40 bg-primary/10 px-3 py-2 text-sm">
          <span>
            {worse ? "Price changed — now" : "Better price now"} <b className="tabular-nums">{runners ? priceText(now.price) : `${now.line} @ ${now.rate}`}</b>
          </span>
          <Button size="sm" variant="outline" onClick={() => onChange({ ...pick, ...now })}>
            Use new price
          </Button>
        </div>
      )}

      <div className="space-y-2">
        <Input type="number" inputMode="decimal" min="0" placeholder="Stake" value={stake} onChange={(e) => setStake(e.target.value)} aria-label="Stake" />
        <div className="flex flex-wrap gap-2">
          {CHIPS.map((chip) => (
            <Button key={chip} type="button" size="sm" variant="secondary" onClick={() => setStake(String((Number(stake) || 0) + chip))}>
              +{chip}
            </Button>
          ))}
          <Button type="button" size="sm" variant="ghost" onClick={() => setStake("")}>
            Clear
          </Button>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-lg bg-muted/60 px-3 py-2">
          <dt className="text-xs text-muted-foreground">{money.liability === amount ? "Stake" : "At risk"}</dt>
          <dd className="font-semibold tabular-nums">{formatINR(money.liability)}</dd>
        </div>
        <div className="rounded-lg bg-muted/60 px-3 py-2">
          <dt className="text-xs text-muted-foreground">To win</dt>
          <dd className="font-semibold tabular-nums text-success">{formatINR(money.profit)}</dd>
        </div>
      </dl>

      {runners && (
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <input type="checkbox" checked={acceptAny} onChange={(e) => setAcceptAny(e.target.checked)} className="size-4 accent-[hsl(var(--primary))]" />
          Place the bet even if the price moves against me
        </label>
      )}

      <Button className={cn("w-full")} disabled={busy || !now || (real && !(amount > 0)) || blocked} onClick={submit}>
        {busy ? "Placing…" : real ? "Place bet" : "Log in to bet"}
      </Button>
    </section>
  );
}
