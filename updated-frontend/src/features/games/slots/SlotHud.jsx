import { useEffect, useMemo, useRef, useState } from "react";
import { Info, Minus, Plus, RotateCw, Settings, ShoppingBag, Square, Zap } from "lucide-react";

import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { shortINR } from "@/features/games/slots/themes";
import { cn, formatINR } from "@/lib/utils";

export const AUTO_COUNTS = [10, 25, 50, 100];

// Round bets the stepper walks through, cut to the machine's limits.
const LADDER = [1, 2, 3, 5, 10, 15, 20, 25, 50, 75, 100, 150, 200, 250, 500, 750, 1000, 1500, 2000, 2500, 5000, 7500, 10000, 25000, 50000, 100000];
export function betSteps(limits) {
  if (!limits) return [10];
  const { min_bet: min, max_bet: max } = limits;
  return [...new Set([min, ...LADDER.filter((v) => v > min && v < max), max])].sort((a, b) => a - b);
}

/** The style that draws a control from its art sheet (four states), or nothing without art. */
const artStyle = (art) => (art ? { "--art": `url(${art})` } : undefined);

/** A small round glass button in the bar, or the pack's art for it (`art`: a four-state sheet). */
function HudButton({ label, icon: Icon, onClick, disabled, active, className, art, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      style={artStyle(art)}
      className={cn("slot-hud-btn flex size-10 shrink-0 flex-col items-center justify-center rounded-full text-[8px] font-black uppercase leading-none disabled:opacity-40 sm:size-12", active && "slot-hud-btn-on", art && "slot-art slot-art-bare", art && active && "ring-2 ring-[var(--accent)]", className)}
    >
      {Icon && <Icon className="size-[18px]" strokeWidth={2.4} />}
      {children}
    </button>
  );
}

/**
 * Slots V2 controls: balance, a bet stepper (with a picker of round bets),
 * Auto, Turbo, Buy, Info and Settings, and the big spin button (which stops
 * auto play while it runs).
 */
export function SlotHud({ theme, pack, amount, setAmount, limits, locked, canSpin, busy, auto, onSpin, onStartAuto, onStopAuto, turbo, onTurbo, onInfo, onSettings, buy }) {
  // The pack's control art (btn_*, hud_panel), each used only when the pack has it.
  const tex = pack?.textures ?? {};
  const { data: profile } = useBalancePolling();
  const steps = useMemo(() => betSteps(limits), [limits]);
  const [picker, setPicker] = useState(false);
  const [autoMenu, setAutoMenu] = useState(false);
  const box = useRef(null);
  const lower = [...steps].reverse().find((v) => v < amount - 1e-9);
  const higher = steps.find((v) => v > amount + 1e-9);

  // Menus close on any tap outside them.
  useEffect(() => {
    if (!picker && !autoMenu) return undefined;
    const away = (e) => {
      if (!box.current?.contains(e.target)) {
        setPicker(false);
        setAutoMenu(false);
      }
    };
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [picker, autoMenu]);

  return (
    <div ref={box} className="relative mx-auto mt-3 max-w-[680px] px-2 sm:px-3" style={{ "--accent": theme.accent ?? "#fbbf24", "--edge": theme.edge ?? "#d4a24c" }}>
      <div style={artStyle(tex.hud_panel)} className={cn(tex.hud_panel && "slot-panel-art", "slot-hud flex flex-wrap items-center justify-center gap-x-1.5 gap-y-2.5 rounded-[22px] px-2 py-2 sm:flex-nowrap sm:justify-between sm:gap-3 sm:px-3")}>
        {/* Settings, paytable, balance. */}
        <div className="order-1 flex items-center gap-1 sm:gap-1.5">
          <HudButton label="Settings" icon={Settings} onClick={onSettings} art={tex.btn_sound} />
          <HudButton label="Paytable and rules" icon={Info} onClick={onInfo} art={tex.btn_info} />
          <div className="ml-1 hidden min-w-0 flex-col leading-tight sm:flex">
            <span className="text-[9px] font-black uppercase tracking-[.2em] text-white/55">Balance</span>
            <span className="truncate font-display text-sm font-black tabular-nums text-amber-100">{formatINR(profile?.user?.wallet_balance)}</span>
          </div>
        </div>

        {/* The bet. */}
        <div className="relative order-2 flex items-center">
          <div className="slot-hud-well flex items-center gap-1 rounded-full p-1">
            <button type="button" aria-label="Lower bet" disabled={locked || lower == null} onClick={() => setAmount(lower)} style={artStyle(tex.btn_bet_minus)} className={cn("slot-hud-round flex size-8 items-center justify-center rounded-full disabled:opacity-35", tex.btn_bet_minus && "slot-art slot-art-bare")}>
              <Minus className="size-4" strokeWidth={3} />
            </button>
            <button type="button" disabled={locked} onClick={() => setPicker((open) => !open)} className="flex min-w-[64px] flex-col items-center px-0.5 leading-tight disabled:opacity-60 sm:min-w-[78px]" aria-label="Choose bet">
              <span className="text-[9px] font-black uppercase tracking-[.2em] text-white/55">Bet</span>
              <span className="font-display text-sm font-black tabular-nums text-white sm:text-base">{formatINR(amount)}</span>
            </button>
            <button type="button" aria-label="Raise bet" disabled={locked || higher == null} onClick={() => setAmount(higher)} style={artStyle(tex.btn_bet_plus)} className={cn("slot-hud-round flex size-8 items-center justify-center rounded-full disabled:opacity-35", tex.btn_bet_plus && "slot-art slot-art-bare")}>
              <Plus className="size-4" strokeWidth={3} />
            </button>
          </div>
          {picker && !locked && (
            <div className="slot-hud-pop absolute bottom-full left-1/2 z-30 mb-2 grid w-[min(86vw,300px)] -translate-x-1/2 grid-cols-4 gap-1.5 rounded-2xl p-2">
              {steps.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => {
                    setAmount(v);
                    setPicker(false);
                  }}
                  className={cn("rounded-lg py-2 text-xs font-black tabular-nums", v === amount ? "slot-hud-btn-on" : "slot-hud-btn")}
                >
                  ₹{shortINR(v)}
                </button>
              ))}
            </div>
          )}
          <div className="ml-1.5 flex flex-col leading-tight sm:hidden">
            <span className="text-[8px] font-black uppercase tracking-[.15em] text-white/55">Balance</span>
            <span className="font-display text-[11px] font-black tabular-nums text-amber-100">{formatINR(profile?.user?.wallet_balance)}</span>
          </div>
        </div>

        {/* Auto, turbo, spin, buy. */}
        <div className="relative order-3 flex w-full items-center justify-center gap-2 sm:w-auto">
          {auto > 0 ? (
            <HudButton label={`Stop auto, ${auto} left`} icon={Square} onClick={onStopAuto} className="slot-hud-btn-stop">
              <span className="mt-0.5">{auto}</span>
            </HudButton>
          ) : (
            <HudButton label="Auto play" icon={RotateCw} onClick={() => setAutoMenu((open) => !open)} disabled={!canSpin} active={autoMenu} art={tex.btn_auto}>
              <span className="mt-0.5">Auto</span>
            </HudButton>
          )}
          {autoMenu && !auto && (
            <div className="slot-hud-pop absolute bottom-full left-1/2 z-30 mb-2 flex -translate-x-1/2 gap-1.5 rounded-2xl p-1.5">
              {AUTO_COUNTS.map((spins) => (
                <button
                  key={spins}
                  type="button"
                  onClick={() => {
                    setAutoMenu(false);
                    onStartAuto(spins);
                  }}
                  className="slot-hud-btn h-10 w-12 rounded-xl text-sm font-black"
                >
                  {spins}
                </button>
              ))}
            </div>
          )}
          <HudButton label="Turbo" icon={Zap} onClick={onTurbo} active={turbo} art={tex.btn_turbo}>
            <span className="mt-0.5">Turbo</span>
          </HudButton>
          <button
            type="button"
            onClick={auto > 0 ? onStopAuto : onSpin}
            disabled={auto > 0 ? false : !canSpin}
            aria-label={auto > 0 ? "Stop auto play" : "Spin"}
            style={artStyle(tex.btn_spin)}
            className={cn("slot-spin relative mx-1 flex size-[76px] shrink-0 items-center justify-center rounded-full sm:size-[84px]", busy && "slot-spin-busy", tex.btn_spin && "slot-art")}
          >
            {tex.btn_spin ? (
              // The art is the button; a running auto play still shows its stop mark.
              auto > 0 && <Square className="size-7 fill-current drop-shadow" />
            ) : (
              <>
                <span className="slot-spin-ring absolute inset-0 rounded-full" />
                <span className="slot-spin-core absolute inset-[7px] flex items-center justify-center rounded-full">
                  {auto > 0 ? <Square className="size-7 fill-current" /> : <RotateCw className={cn("size-9", busy && "slot-spin-btn")} strokeWidth={3} />}
                </span>
              </>
            )}
          </button>
          {buy ? (
            <button type="button" onClick={buy.onBuy} disabled={buy.disabled} style={artStyle(tex.btn_buy)} className={cn("slot-hud-buy flex h-12 min-w-[62px] flex-col items-center justify-center rounded-2xl px-2 text-[9px] font-black uppercase leading-tight disabled:opacity-40", tex.btn_buy && "slot-art min-w-[96px] justify-end pb-1")}>
              {!tex.btn_buy && <ShoppingBag className="size-4" />}
              {!tex.btn_buy && <span>Buy</span>}
              <span className="tabular-nums">₹{shortINR(buy.price)}</span>
            </button>
          ) : (
            <span className="hidden w-[62px] sm:block" />
          )}
        </div>
      </div>
    </div>
  );
}
