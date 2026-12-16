// Rummy meld scoring used when a room is settled. These rules are kept
// exactly as the game has always applied them.

const FACE_CARDS = ["J", "Q", "K", "A"];
const MAX_POINTS = 80;

function isSet(cards) {
  cards.sort((a, b) => a.sno == b.sno);
  const seen = [];
  const unique = cards.filter((card) => {
    if (seen.includes(card.sno)) return false;
    seen.push(card.sno);
    return true;
  });
  if (unique.length <= 2) return false;
  for (let i = 1; i < unique.length; i += 1) {
    if (unique[i].value_text != "joker" && (unique[i].sno - unique[i - 1].sno) % 13 == 0) return false;
  }
  return true;
}

function isSequence(cards) {
  cards.sort((a, b) => a.rank - b.rank);
  const suit = cards[0].suit;
  if (cards.some((card) => card.suit !== suit)) return false;
  for (let i = 1; i < cards.length; i += 1) {
    if (cards[i].rank !== cards[i - 1].rank + 1 || !(cards[i].value_text == "joker")) return false;
    if (cards[i].value_text == "joker") cards[i - 1].rank = cards[i - 1].rank + 1;
  }
  return true;
}

function isPureSequence(cards) {
  cards.sort((a, b) => a.rank - b.rank);
  const suit = cards[0].suit;
  if (cards.some((card) => card.suit !== suit)) return false;
  for (let i = 1; i < cards.length; i += 1) {
    if (cards[i].rank !== cards[i - 1].rank + 1 || cards[i].value_text === "joker") return false;
  }
  return true;
}

// Points for a player's declared melds (lower is better). The player who
// declared gets 0 for a valid declaration, otherwise the maximum.
function scoreMelds(declaration, isDeclarer = false) {
  let sequences = 0;
  let hasPureSequence = false;
  let points = 0;
  let valid = false;

  for (const meld of declaration.meld) {
    if (isSequence(meld.cards)) {
      sequences += 1;
      valid = true;
      if (isPureSequence(meld.cards)) hasPureSequence = true;
    }
    if (isSet(meld.cards)) valid = true;
    if (!valid) {
      for (const card of meld.cards) {
        if (FACE_CARDS.includes(card.value_symbol)) points += 10;
        else if (card.value_text != "joker") points += card.rank;
      }
    }
  }

  if (points > MAX_POINTS || !hasPureSequence) points = MAX_POINTS;
  if (isDeclarer) points = valid ? 0 : MAX_POINTS;

  return { status: sequences >= 2 && hasPureSequence, point: points };
}

module.exports = { scoreMelds };
