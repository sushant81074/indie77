import { PlayingCard } from "@/features/games/tables/PlayingCard";
import { cn } from "@/lib/utils";

// Each table's look: felt, its hands and the order cards are revealed in.
// `sequence(result)` lists [hand, index] in dealing order; `Felt` draws the
// hands with the first `shown` cards of that sequence face up.

const label = (text, className) => <p className={cn("text-center font-display text-sm font-black uppercase tracking-[0.25em]", className)}>{text}</p>;

function Hand({ title, cards = [], shown, slots, size = "md", win, tone, total, note }) {
  const visible = cards.slice(0, shown);
  const count = Math.max(slots ?? 0, cards.length);
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-2 rounded-2xl border-2 px-3 py-3 transition-all",
        win ? "border-amber-300 bg-amber-300/10 shadow-[0_0_30px_rgba(252,211,77,0.35)]" : "border-white/15 bg-black/15",
      )}
    >
      {label(title, tone)}
      <div className="flex flex-wrap justify-center gap-1.5">
        {Array.from({ length: count }, (_, i) => (
          <PlayingCard key={i} size={size} card={visible[i]} placeholder={i >= cards.length} highlight={win && i < visible.length} />
        ))}
      </div>
      {(total != null || note) && (
        <p className="min-h-5 text-xs font-bold text-white/85">
          {total != null ? `Total ${total}` : ""}
          {note ? ` ${note}` : ""}
        </p>
      )}
    </div>
  );
}

// Hands revealed so far: how many cards of each hand are face up.
const shownPer = (sequence, shown) => {
  const counts = {};
  sequence.slice(0, shown).forEach(([hand]) => {
    counts[hand] = (counts[hand] ?? 0) + 1;
  });
  return counts;
};

const BACCARAT_VALUE = (rank) => (rank >= 10 ? 0 : rank);
const bjValue = (cards) => {
  const hard = cards.reduce((s, c) => s + (c.rank === 1 ? 1 : Math.min(c.rank, 10)), 0);
  return cards.some((c) => c.rank === 1) && hard + 10 <= 21 ? hard + 10 : hard;
};

/** One card decides it: the card in the middle, the three results below. */
function OneCardFelt({ result, shown, done, zones, glow }) {
  const card = shown > 0 ? result?.card : null;
  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative">
        <div className="absolute -inset-8 rounded-full blur-2xl transition-opacity duration-700" style={{ background: glow, opacity: card ? 0.55 : 0.2 }} />
        <div className={cn("relative transition-transform duration-500", card && "scale-105")}>
          <PlayingCard size="xl" card={card} highlight={done} />
        </div>
      </div>
      <div className="grid w-full grid-cols-3 gap-2 sm:gap-3">
        {zones.map((zone) => {
          const win = done && result?.winner === zone.key;
          return (
            <div
              key={zone.key}
              className={cn(
                "flex flex-col items-center gap-1 rounded-2xl border-2 px-2 py-3 text-center transition-all duration-500",
                win
                  ? "scale-105 border-amber-300 bg-amber-300/15 shadow-[0_0_30px_rgba(252,211,77,0.4)]"
                  : done
                    ? "border-white/10 bg-black/20 opacity-60"
                    : "border-white/15 bg-black/20",
              )}
            >
              {zone.badge && (
                <span
                  className="flex size-10 items-center justify-center rounded-full font-display text-sm font-black text-white shadow-lg"
                  style={{ background: zone.colour }}
                >
                  {zone.badge}
                </span>
              )}
              <span className="font-display text-base font-black uppercase tracking-wide sm:text-lg" style={{ color: zone.tone }}>
                {zone.title}
              </span>
              <span className="text-[11px] font-semibold text-white/70">{zone.sub}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const isRedCard = (card) => card?.suit === "hearts" || card?.suit === "diamonds";

export const TABLES = {
  dragontiger: {
    name: "Dragon Tiger",
    felt: "radial-gradient(120% 90% at 50% 0%, #115e59 0%, #0b3b3a 55%, #062524 100%)",
    accent: "#2dd4bf",
    winnerLabel: { dragon: "Dragon wins", tiger: "Tiger wins", tie: "Tie" },
    bead: { dragon: ["D", "#dc2626"], tiger: ["T", "#f59e0b"], tie: ["=", "#22c55e"] },
    sequence: () => [
      ["dragon", 0],
      ["tiger", 0],
    ],
    Felt: ({ result, shown, done }) => {
      const c = shownPer(TABLES.dragontiger.sequence(), shown);
      return (
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
          <Hand
            title="Dragon"
            tone="text-rose-300"
            cards={result ? [result.cards.dragon] : []}
            slots={1}
            shown={c.dragon ?? 0}
            size="lg"
            win={done && result?.winner === "dragon"}
          />
          <span className="font-display text-3xl font-black text-white/40">VS</span>
          <Hand
            title="Tiger"
            tone="text-amber-300"
            cards={result ? [result.cards.tiger] : []}
            slots={1}
            shown={c.tiger ?? 0}
            size="lg"
            win={done && result?.winner === "tiger"}
          />
        </div>
      );
    },
  },
  dtl: {
    name: "Dragon Tiger Lion",
    felt: "radial-gradient(120% 90% at 50% 0%, #1e3a8a 0%, #172554 55%, #0b1230 100%)",
    accent: "#facc15",
    winnerLabel: { dragon: "Dragon wins", tiger: "Tiger wins", lion: "Lion wins" },
    bead: { dragon: ["D", "#dc2626"], tiger: ["T", "#f59e0b"], lion: ["L", "#a16207"] },
    sequence: () => [
      ["dragon", 0],
      ["tiger", 0],
      ["lion", 0],
    ],
    Felt: ({ result, shown, done }) => {
      const c = shownPer(TABLES.dtl.sequence(), shown);
      return (
        <div className="grid grid-cols-3 gap-3">
          {[
            ["dragon", "Dragon", "text-rose-300"],
            ["tiger", "Tiger", "text-amber-300"],
            ["lion", "Lion", "text-yellow-200"],
          ].map(([hand, title, tone]) => (
            <Hand
              key={hand}
              title={title}
              tone={tone}
              cards={result ? [result.cards[hand]] : []}
              slots={1}
              shown={c[hand] ?? 0}
              size="lg"
              win={done && result?.winner === hand}
            />
          ))}
        </div>
      );
    },
  },
  andarbahar: {
    name: "Andar Bahar",
    felt: "radial-gradient(120% 90% at 50% 0%, #7f1d1d 0%, #4c0d10 55%, #2a0508 100%)",
    accent: "#fbbf24",
    winnerLabel: { andar: "Andar wins", bahar: "Bahar wins" },
    bead: { andar: ["A", "#2563eb"], bahar: ["B", "#dc2626"] },
    sequence: (result) => [["joker", 0], ...Array.from({ length: result?.count ?? 0 }, (_, i) => [i % 2 === 0 ? "andar" : "bahar", Math.floor(i / 2)])],
    Felt: ({ result, shown, done }) => {
      const c = shownPer(TABLES.andarbahar.sequence(result), shown);
      // Long deals: only the latest cards of each side are drawn.
      const tail = (cards, n) => {
        const visible = cards?.slice(0, n) ?? [];
        return { cards: visible.slice(-7), hidden: Math.max(0, visible.length - 7) };
      };
      const andar = tail(result?.andar, c.andar ?? 0);
      const bahar = tail(result?.bahar, c.bahar ?? 0);
      return (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[auto_1fr]">
          <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-amber-300/50 bg-black/20 p-3">
            {label("Joker", "text-amber-200")}
            <PlayingCard size="lg" card={c.joker ? result.joker : null} />
          </div>
          <div className="space-y-3">
            {[
              ["andar", "Andar", andar, "text-sky-300"],
              ["bahar", "Bahar", bahar, "text-rose-300"],
            ].map(([side, title, view, tone]) => (
              <div
                key={side}
                className={cn(
                  "flex items-center gap-3 rounded-2xl border-2 px-3 py-2",
                  done && result?.winner === side ? "border-amber-300 bg-amber-300/10" : "border-white/15 bg-black/15",
                )}
              >
                <span className={cn("w-16 font-display text-sm font-black uppercase tracking-widest", tone)}>{title}</span>
                {/* Phones: the cards overlap like a fanned hand (rank in the corner still shows), so all seven fit. */}
                <div className="flex min-h-[58px] min-w-0 flex-1 items-center gap-1.5 overflow-hidden max-sm:gap-0 max-sm:[&>*+*]:-ml-5">
                  {view.hidden > 0 && <span className="shrink-0 text-xs text-white/60 max-sm:mr-6">+{view.hidden}</span>}
                  {view.cards.map((card, i) => (
                    <PlayingCard
                      key={`${side}-${view.hidden + i}`}
                      size="sm"
                      card={card}
                      highlight={done && result?.winner === side && i === view.cards.length - 1}
                    />
                  ))}
                </div>
              </div>
            ))}
            {result && <p className="text-center text-xs text-white/70">Cards dealt: {Math.max(0, shown - 1)}</p>}
          </div>
        </div>
      );
    },
  },
  teenpatti: {
    name: "Teen Patti",
    felt: "radial-gradient(120% 90% at 50% 0%, #6b21a8 0%, #3b0764 55%, #1e0336 100%)",
    accent: "#f0abfc",
    winnerLabel: { a: "Player A wins", b: "Player B wins", tie: "Tie" },
    bead: { a: ["A", "#2563eb"], b: ["B", "#dc2626"], tie: ["=", "#22c55e"] },
    sequence: () =>
      [0, 1, 2].flatMap((i) => [
        ["a", i],
        ["b", i],
      ]),
    Felt: ({ result, shown, done }) => {
      const c = shownPer(TABLES.teenpatti.sequence(), shown);
      return (
        <div className="grid grid-cols-2 gap-4">
          {[
            ["a", "Player A", "text-sky-300"],
            ["b", "Player B", "text-rose-300"],
          ].map(([hand, title, tone]) => (
            <Hand
              key={hand}
              title={title}
              tone={tone}
              cards={result?.cards[hand] ?? []}
              slots={3}
              shown={c[hand] ?? 0}
              win={done && result?.winner === hand}
              note={done ? result.hands[hand] : ""}
            />
          ))}
        </div>
      );
    },
  },
  baccarat: {
    name: "Baccarat",
    felt: "radial-gradient(120% 90% at 50% 0%, #166534 0%, #0f3d22 55%, #072614 100%)",
    accent: "#fde68a",
    winnerLabel: { player: "Player wins", banker: "Banker wins", tie: "Tie" },
    bead: { player: ["P", "#2563eb"], banker: ["B", "#dc2626"], tie: ["T", "#22c55e"] },
    sequence: (result) => {
      const order = [
        ["player", 0],
        ["banker", 0],
        ["player", 1],
        ["banker", 1],
      ];
      if (result?.cards.player.length > 2) order.push(["player", 2]);
      if (result?.cards.banker.length > 2) order.push(["banker", 2]);
      return order;
    },
    Felt: ({ result, shown, done }) => {
      const c = shownPer(TABLES.baccarat.sequence(result), shown);
      const totalOf = (hand) => (result ? result.cards[hand].slice(0, c[hand] ?? 0).reduce((s, card) => s + BACCARAT_VALUE(card.rank), 0) % 10 : null);
      return (
        <div className="grid grid-cols-2 gap-4">
          {[
            ["player", "Player", "text-sky-300"],
            ["banker", "Banker", "text-rose-300"],
          ].map(([hand, title, tone]) => (
            <Hand
              key={hand}
              title={title}
              tone={tone}
              cards={result?.cards[hand] ?? []}
              slots={2}
              shown={c[hand] ?? 0}
              win={done && result?.winner === hand}
              total={c[hand] ? totalOf(hand) : null}
            />
          ))}
        </div>
      );
    },
  },
  blackjack: {
    name: "Blackjack",
    felt: "radial-gradient(130% 100% at 50% 0%, #0f766e 0%, #134e4a 50%, #06221f 100%)",
    accent: "#fcd34d",
    winnerLabel: { player: "Player wins", dealer: "Dealer wins", push: "Push" },
    bead: { player: ["P", "#2563eb"], dealer: ["D", "#dc2626"], push: ["=", "#22c55e"] },
    sequence: (result) => {
      const player = result?.cards.player ?? [];
      const dealer = result?.cards.dealer ?? [];
      return [
        ["player", 0],
        ["dealer", 0],
        ["player", 1],
        ["dealer", 1],
        ...player.slice(2).map((_, i) => ["player", i + 2]),
        ...dealer.slice(2).map((_, i) => ["dealer", i + 2]),
      ];
    },
    Felt: ({ result, shown, done }) => {
      const c = shownPer(TABLES.blackjack.sequence(result), shown);
      const totalOf = (hand) => (result && c[hand] ? bjValue(result.cards[hand].slice(0, c[hand])) : null);
      const note = (hand) => (!done || !result ? "" : result.blackjack[hand] ? "· Blackjack!" : result.totals[hand] > 21 ? "· Bust" : "");
      return (
        <div className="space-y-3">
          <p className="text-center text-[11px] font-semibold uppercase tracking-[0.3em] text-amber-200/70">Both hands draw to 17 · Blackjack beats 21</p>
          <div className="grid grid-cols-2 gap-4">
            {[
              ["dealer", "Dealer", "text-rose-300"],
              ["player", "Player", "text-sky-300"],
            ].map(([hand, title, tone]) => (
              <Hand
                key={hand}
                title={title}
                tone={tone}
                cards={result?.cards[hand] ?? []}
                slots={2}
                shown={c[hand] ?? 0}
                win={done && result?.winner === hand}
                total={totalOf(hand)}
                note={note(hand)}
              />
            ))}
          </div>
        </div>
      );
    },
  },
  lucky7: {
    name: "Lucky 7",
    felt: "radial-gradient(120% 90% at 50% 0%, #b45309 0%, #7c2d12 55%, #3b1206 100%)",
    accent: "#fde047",
    winnerLabel: { low: "Low wins", seven: "Lucky 7!", high: "High wins" },
    bead: { low: ["L", "#2563eb"], seven: ["7", "#eab308"], high: ["H", "#dc2626"] },
    sequence: () => [["card", 0]],
    Felt: ({ result, shown, done }) => (
      <OneCardFelt
        result={result}
        shown={shown}
        done={done}
        glow="radial-gradient(circle, #fde047, transparent 70%)"
        zones={[
          { key: "low", title: "Low", sub: "A – 6", tone: "#93c5fd", badge: "↓", colour: "#2563eb" },
          { key: "seven", title: "Lucky 7", sub: "Only the 7", tone: "#fde047", badge: "7", colour: "linear-gradient(135deg,#facc15,#b45309)" },
          { key: "high", title: "High", sub: "8 – K", tone: "#fca5a5", badge: "↑", colour: "#dc2626" },
        ]}
      />
    ),
  },
  updown7: {
    name: "7 Up 7 Down",
    felt: "radial-gradient(120% 90% at 50% 0%, #0e7490 0%, #164e63 55%, #082f49 100%)",
    accent: "#67e8f9",
    winnerLabel: { down: "7 Down", seven: "Exactly 7", up: "7 Up" },
    bead: { down: ["D", "#0284c7"], seven: ["7", "#22c55e"], up: ["U", "#f97316"] },
    sequence: () => [["card", 0]],
    Felt: ({ result, shown, done }) => (
      <OneCardFelt
        result={result}
        shown={shown}
        done={done}
        glow="radial-gradient(circle, #67e8f9, transparent 70%)"
        zones={[
          { key: "down", title: "7 Down", sub: "A – 6", tone: "#7dd3fc", badge: "▼", colour: "#0284c7" },
          { key: "seven", title: "Seven", sub: "Exactly 7", tone: "#86efac", badge: "7", colour: "#16a34a" },
          { key: "up", title: "7 Up", sub: "8 – K", tone: "#fdba74", badge: "▲", colour: "#ea580c" },
        ]}
      />
    ),
  },
  aaa: {
    name: "Amar Akbar Anthony",
    felt: "radial-gradient(120% 90% at 50% 0%, #be185d 0%, #831843 55%, #3b0525 100%)",
    accent: "#f9a8d4",
    winnerLabel: { amar: "Amar wins", akbar: "Akbar wins", anthony: "Anthony wins" },
    bead: { amar: ["A", "#f59e0b"], akbar: ["K", "#10b981"], anthony: ["N", "#6366f1"] },
    sequence: () => [["card", 0]],
    Felt: ({ result, shown, done }) => (
      <OneCardFelt
        result={result}
        shown={shown}
        done={done}
        glow="radial-gradient(circle, #f9a8d4, transparent 70%)"
        zones={[
          { key: "amar", title: "Amar", sub: "A – 6", tone: "#fcd34d", badge: "AM", colour: "linear-gradient(135deg,#f59e0b,#b45309)" },
          { key: "akbar", title: "Akbar", sub: "7 – 10", tone: "#6ee7b7", badge: "AK", colour: "linear-gradient(135deg,#10b981,#047857)" },
          { key: "anthony", title: "Anthony", sub: "J – K", tone: "#a5b4fc", badge: "AN", colour: "linear-gradient(135deg,#6366f1,#3730a3)" },
        ]}
      />
    ),
  },
  redblack: {
    name: "Red & Black",
    felt: "radial-gradient(120% 90% at 50% 0%, #3f3f46 0%, #18181b 55%, #050507 100%)",
    accent: "#f43f5e",
    winnerLabel: { red: "Red wins", black: "Black wins" },
    bead: { red: ["R", "#e11d48"], black: ["B", "#27272a"] },
    sequence: () => [
      ["cards", 0],
      ["cards", 1],
      ["cards", 2],
    ],
    Felt: ({ result, shown, done }) => {
      const cards = result?.cards ?? [];
      const visible = cards.slice(0, shown);
      const reds = visible.filter(isRedCard).length;
      const blacks = visible.length - reds;
      const extras =
        done && result
          ? [
              result.reds === 3 && "All red",
              result.reds === 0 && "All black",
              new Set(cards.map((c) => c.rank)).size < 3 && "Pair",
              new Set(cards.map((c) => c.suit)).size === 1 && "Suited",
            ].filter(Boolean)
          : [];
      return (
        <div className="flex flex-col items-center gap-5">
          <div className="flex items-end justify-center gap-3 sm:gap-5">
            {[0, 1, 2].map((i) => (
              <div key={i} className={cn("transition-transform duration-500", visible[i] && (i === 1 ? "-translate-y-2" : "translate-y-0"))}>
                <PlayingCard
                  size="xl"
                  card={visible[i]}
                  highlight={done && visible[i] && (isRedCard(visible[i]) ? result.winner === "red" : result.winner === "black")}
                />
              </div>
            ))}
          </div>
          <div className="grid w-full max-w-md grid-cols-2 gap-3">
            {[
              ["red", "Red", reds, "from-rose-500 to-red-700"],
              ["black", "Black", blacks, "from-zinc-600 to-zinc-900"],
            ].map(([key, title, count, gradient]) => (
              <div
                key={key}
                className={cn(
                  "rounded-2xl border-2 bg-gradient-to-b px-3 py-2 text-center text-white transition-all duration-500",
                  gradient,
                  done && result?.winner === key ? "scale-105 border-amber-300 shadow-[0_0_30px_rgba(252,211,77,0.4)]" : "border-white/15",
                  done && result?.winner !== key && "opacity-55",
                )}
              >
                <p className="font-display text-lg font-black uppercase tracking-wide">{title}</p>
                <div className="mt-1 flex justify-center gap-1.5">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className={cn("size-3 rounded-full border border-white/50 transition-colors duration-300", i < count ? "bg-white" : "bg-transparent")}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="flex min-h-6 flex-wrap justify-center gap-2">
            {extras.map((text) => (
              <span key={text} className="animate-pop-in rounded-full bg-amber-300 px-3 py-0.5 text-xs font-black uppercase text-amber-950">
                {text}
              </span>
            ))}
          </div>
        </div>
      );
    },
  },
  muflis: {
    name: "Teen Patti Muflis",
    felt: "radial-gradient(120% 90% at 50% 0%, #4338ca 0%, #1e1b4b 55%, #0b0a24 100%)",
    accent: "#a5b4fc",
    winnerLabel: { a: "Player A wins", b: "Player B wins", tie: "Tie" },
    bead: { a: ["A", "#0ea5e9"], b: ["B", "#f43f5e"], tie: ["=", "#22c55e"] },
    sequence: () =>
      [0, 1, 2].flatMap((i) => [
        ["a", i],
        ["b", i],
      ]),
    Felt: ({ result, shown, done }) => {
      const c = shownPer(TABLES.muflis.sequence(), shown);
      return (
        <div className="space-y-3">
          <p className="text-center text-[11px] font-semibold uppercase tracking-[0.3em] text-indigo-200/80">Lowest hand wins · 5-3-2 is the best hand</p>
          <div className="grid grid-cols-2 gap-4">
            {[
              ["a", "Player A", "text-sky-300"],
              ["b", "Player B", "text-rose-300"],
            ].map(([hand, title, tone]) => (
              <Hand
                key={hand}
                title={title}
                tone={tone}
                cards={result?.cards[hand] ?? []}
                slots={3}
                shown={c[hand] ?? 0}
                win={done && result?.winner === hand}
                note={done ? result.hands[hand] : ""}
              />
            ))}
          </div>
        </div>
      );
    },
  },
};

// Baccarat Live: the same felt and cards, dealt from a real shoe (its roads are drawn by the page).
TABLES.baccaratlive = { ...TABLES.baccarat, name: "Baccarat Live", roads: true };
