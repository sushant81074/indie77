import { isSoundOn } from "@/stores/sound-store";

// The game announcer: short calls spoken by the browser's own speech voice
// ("Place your bets", "No more bets", "Big win!"). Nothing to download; it
// stays silent while game sound is off. A new call replaces one still
// talking, and the same call is never repeated within a moment.
const PREFERRED = ["Google UK English Male", "Daniel", "Microsoft Ryan Online", "Microsoft Guy Online", "Google US English", "Alex", "Samantha", "Rishi", "Microsoft Ravi"];
let chosen = null;
let last = { text: "", at: 0 };

const pick = () => {
  if (chosen || typeof window === "undefined" || !window.speechSynthesis) return chosen;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  chosen =
    PREFERRED.map((name) => voices.find((v) => v.name === name)).find(Boolean) ??
    voices.find((v) => /^en[-_](GB|US|IN|AU)/i.test(v.lang)) ??
    voices.find((v) => /^en/i.test(v.lang)) ??
    null;
  return chosen;
};
if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.onvoiceschanged = () => pick();

export const say = (text, { rate = 1.05, pitch = 1, volume = 1, interrupt = true } = {}) => {
  if (!text || !isSoundOn() || typeof window === "undefined" || !window.speechSynthesis) return;
  if (typeof document !== "undefined" && document.hidden) return;
  const now = Date.now();
  if (last.text === text && now - last.at < 2500) return;
  last = { text, at: now };
  try {
    const synth = window.speechSynthesis;
    if (interrupt) synth.cancel();
    const line = new SpeechSynthesisUtterance(text);
    const v = pick();
    if (v) line.voice = v;
    line.lang = v?.lang ?? "en-GB";
    line.rate = rate;
    line.pitch = pitch;
    line.volume = volume;
    synth.speak(line);
  } catch {
    // Speech is a nice-to-have; never let it break a game.
  }
};

const one = (lines) => lines[Math.floor(Math.random() * lines.length)];

export const voice = {
  placeBets: () => say(one(["Place your bets", "Place your bets, please", "Bets are open"])),
  noMoreBets: () => say("No more bets", { rate: 1 }),
  goodLuck: () => say(one(["Good luck", "Good luck!"])),
  /** The call for a settled bet or game: louder words for bigger wins. */
  result: ({ win, multiplier } = {}) => {
    if (!(win > 0)) return;
    // Queued after any call still being spoken (a drawn number, a total).
    if (multiplier >= 50) say("Mega win!", { pitch: 1.1, rate: 0.95, interrupt: false });
    else if (multiplier >= 10) say("Big win!", { pitch: 1.08, interrupt: false });
    else say(one(["You win!", "Winner!", "Nice win!"]), { interrupt: false });
  },
  cashOut: () => say(one(["Cashed out", "Cash out!"])),
  /** A word or two about what happened: "Six!", "Red", "Goal!". */
  call: (text, options) => say(text, options),
};
