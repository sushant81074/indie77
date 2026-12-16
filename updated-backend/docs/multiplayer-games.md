# Multiplayer games: how they work, and how this platform runs them

Research notes on real-money multiplayer games (Snakes & Ladders, Ludo,
Rummy, Teen Patti) and the design they lead to. Snakes & Ladders is built
first (`src/modules/games/board`); the others reuse the same lobby, escrow,
seat and settlement pieces.

## 1. Two families of games

| | Match games (Snakes & Ladders, Ludo) | Table games (Points Rummy, Teen Patti) |
|---|---|---|
| Unit of play | One match: fixed players from start to finish | A table that keeps dealing hands/deals |
| Money | Entry fee paid once, into a prize pool | Points value per point (rummy) or boot + bets per hand (teen patti) |
| When it ends | Someone wins (or the time limit) | Each hand ends; the table carries on |
| Joining | Only before it starts (matchmaking) | Any free seat; you play from the next hand |
| Leaving | Forfeit: your entry stays in the pool | Between hands: free. Mid-hand: a "drop"/"pack" with its penalty |

## 2. Lobbies and bet tiers

Every real-money app shows a lobby of tiers that the operator configures, not
free-form stakes: entry ₹10 / ₹25 / ₹50 / ₹100 / ₹500 …, 2 or 4 players, and
the prize shown up front ("Entry ₹50 → Win ₹90"). A player taps a tier and is
matched with others who picked the same tier.

- Matchmaking per tier: the first player opens a "waiting" match; others fill
  its seats; when the last seat fills the match starts. Seat reservation has to
  be atomic, or two players race for the last seat.
- Waiting has a time limit (typically 30–90 s). If the seats don't fill, the
  waiting players get their entry back. Many apps fill with bots instead; with
  real money that is deceptive, so this platform does not.
- A player can leave while still waiting and gets the entry back.
- The entry is taken when the seat is taken (escrow), so nobody plays without
  having paid, and refunds are exact.

## 3. Prize pool and commission

- Pool = entry x seats. The platform keeps a fee (rake) from the pool:
  published examples are 10–13% (Ludolite) up to 12–27% (Tamasha) depending on
  the format. The fee is the operator's only income from player-vs-player
  games; the platform takes no side in the result.
- Prize = pool − fee, paid to the winner (2 players), or split by rank in
  4-player "2-winner/3-winner" formats (e.g. 70% / 30% of the prize).
- The prize is fixed and shown before joining; it does not change when a
  player forfeits (their entry stays in the pool).
- Referral commission (this platform already pays it on bets from
  `commission_levels`) is paid out of the operator's fee, so it never touches
  the prize.

## 4. Game flow (Snakes & Ladders)

- 100 squares, fixed snakes and ladders, everyone starts off the board.
- Turns go round the seats. On your turn you tap Roll; the server rolls (never
  the device). A 6 rolls again; three 6s in a row lose the turn.
- You must land exactly on 100; a roll that would pass it is wasted.
- Each turn has a timer (10–15 s on cash apps). If it runs out the server rolls
  for you and it counts as a missed turn. Three missed turns in a row and you
  are out (the usual "auto-move limit"); being disconnected is handled the same
  way, so a player who drops has a few turns to come back.
- Cash apps cap a match's length (a few minutes) so it can't drag on. When time
  is up, the player furthest along wins; on a tie, the one who got there first.
- Zupee's "Snakes & Ladders Plus" is a scored variant (several tokens, points
  per square, cutting opponents). Classic race rules are used here; a scored
  variant can be added as another rule set.

### Ludo

- A 52-square track round a cross, four yards in the corners, a home column
  up each arm. Each colour starts a quarter of the way round from the last;
  two players sit at opposite corners.
- A 6 brings a token out of the yard onto its start square. A 6, sending a
  rival home, or getting a token home all roll again; three 6s in a row lose
  the turn. Tokens need the exact roll to get home.
- Landing on a rival's token sends it back to its yard, except on the 8 safe
  squares (the start squares and the stars 8 squares after them).
- A turn has two steps: roll, then pick the token. If only one move is
  possible (or several tokens would move the same way) it is played at once;
  if none is, the turn passes. Each step has its own timer; when it runs out
  the server rolls and makes the best move it sees (capture, home, coming out,
  a safe square, the furthest token) and the turn counts as missed.
- Cash tables cap the match (6–15 minutes here). When time is up, players
  rank by the sum of their tokens' progress (a token sent home loses its
  progress); the first to get there wins a tie. Tables set how many tokens
  each player brings home (1–4; "Quick" tables use 2).

## 5. Leaving, disconnecting, replacing

- Match games never refill a seat once the match has started: the others
  agreed to play for a pool of N entries, and a newcomer would start behind.
  A leaver forfeits (their entry stays in the pool) and play continues without
  them; when one player is left, they win the prize.
- Table games refill seats: a newcomer takes the empty seat and is dealt in
  from the next hand. Leaving mid-hand counts as dropping/packing:
  - Points Rummy: first drop (before drawing) 20 points, middle drop 40;
    the points x point value is paid to the winner of the deal. (Some apps
    count leaving without dropping as a full 80; Rummy Live treats leaving as
    a drop.)
  - Teen Patti: leaving mid-hand is a pack; whatever you already put in the
    pot stays there. You can sit out and return for the next hand.

## 6. Rummy and Teen Patti (built)

**Rummy Live** (`rummy.engine.js`, `rummy.rules.js`) is one deal of 13-card
Points Rummy per table, on the shared match engine:

- Tables set a point value (and 2–6 seats); sitting down holds 80 points'
  worth, the most a deal can cost. Two-seat tables start when full; bigger
  tables deal to everyone seated (two or more) when the wait runs out.
- One deck for two players, two decks (with their printed jokers) for more.
  A cut card makes its rank wild (the aces, if a printed joker is cut).
- A turn is draw (closed stock, or the open card unless it is a joker), then
  discard or declare. The server checks a declaration against every way to
  group the 13 cards: at least two sequences, one pure, the rest sets or
  sequences. The other hands are scored in their best arrangement (so a player
  never loses points for not arranging in time).
- Drop before drawing: 20 points before your first draw in the deal, 40
  after; leaving and three missed turns count as drops; a wrong declaration
  costs 80. A player who is out is settled at once (the rest of their hold back).
- End of the deal: each loser pays points x point value; the winner takes it
  all less the table's fee; everyone gets the rest of their hold back. If the
  deal's time runs out, the fewest points wins.
- Hands are private: the socket sends each player their own copy of the
  match (`broadcastRoomEach`); the room sees card counts only, and every hand
  is shown when the deal ends.

**Teen Patti Live** (`teenpatti.engine.js`, `teenpatti.rules.js`) is one hand
per table:

- Tables set the boot (everyone pays it into the pot to sit down), a chaal
  limit (the most the blind stake can be raised to) and a pot limit; 2–6
  seats, dealt to two or more when the wait runs out.
- Players start blind and the server keeps their cards from them until they
  choose to see them. Blind: bet the stake, or twice it raising (the stake
  doubles). Seen: twice the stake, or four times raising.
- Bets are taken from the wallet as they are made, tagged with the player's
  entry (so a called-off hand refunds every bet exactly).
- Pack folds; leaving and a timed-out turn pack too. Sideshow: a seen player
  asks the seen player before them, paying a seen bet; accepted, the two see
  each other's cards and the weaker packs (the asker on a tie); unanswered in
  12 s, it is declined. Show: with two left, paying a bet; the better hand
  wins, the asker losing a tie.
- At the pot limit or time up, every hand still in is shown; equal best hands
  share. The last player in wins without a show, and their cards stay hidden.
- The winner takes the pot less the fee on what they win from the others.
- Rankings: trail, pure sequence, sequence (A-K-Q, A-2-3, K-Q-J, …), colour,
  pair, high card.

**Colour Clash** (`clash.engine.js`, `clash.rules.js`) is our own colour-and-symbol
shedding game in four rule sets (Classic, Mayhem, Flip Side, All Wild), each
playable for a pool (prizes by the order players go out) or for points
(losers pay the points left in their hands, at most the table's maximum). The
rules are a pure state machine (`act(state, seat, action)`), tested rule by
rule on exact hands and by self-playing hundreds of games per rule set with
every card accounted for after each move. Edge cases handled: the first card
turned up (a Wild Draw Four goes back; Wild, Skip, Reverse, Draw Two act on
the first player), Reverse as Skip with two players, Wild Draw Four / Wild
Draw Two / Wild Draw Colour challenges (bluff caught: the player draws; failed:
the challenger draws 2 more), going out on a challengeable wild (decided after
the challenge), going out on a draw card (the next player still draws), the
draw pile running out (the discards, less the top card, are reshuffled),
"last card" calls and catches until the next player moves, stacking only equal
or bigger draws, mercy at 25 cards, 7/0 not applying when the player just went
out, a winning Flip that turns up a wild (the next player names the colour),
leaving or timing out mid-turn (the cards go under the deck, play moves on the
right way round, a pending stack or challenge is dropped).

**Poker** is no-limit Texas Hold'em in two formats sharing one rules module
(`poker.rules.js`, a pure state machine: `newHand`, `options`, `act`,
`forceFold`, `autoAction`). **Sit & Go** (`pokersng.engine.js`) runs on the
match engine: everyone pays the entry and starts with the same chips; hands
are dealt one after another with the button moving round; the blinds rise every
`level_minutes` (10/20 up to 3000/6000); a player with no chips is out and
takes the next place down (two out in the same hand: the one who started it
with more places higher); the last player with chips wins and places are paid
from the pool less the fee; time up, places go by chips. Leaving or three
missed turns in a row is going out (chips in front of the player stay in the
pot). **Cash tables** (`pokercash.engine.js`, `pokercash.controller.js`) are
not matches: a table (`PokerCashTable`) keeps its seats, stacks in paise and
the hand in play, changed only through a version-checked update; each time a
player sits down is a `PokerCashSession` (buy-in plus top-ups, cash-out).
Buying in debits the wallet; standing up pays the stack back, up to what was
paid in as a refund and the rest as withdrawable winnings. Top-ups only
between hands, up to the table's maximum. Two missed turns sit a player out
(they are skipped until "I'm back"); five minutes sitting out, or a minute
with no chips, stands them up and cashes them out. Leaving mid-hand folds the
hand (an all-in hand plays on) and pays out when the hand ends. Switching the game off voids the hand in play
(everyone gets back what they put in) and cashes everyone out.

Rules handled and tested on exact decks, plus 3,700 self-played hands with
chips counted after each: heads-up (the button posts the small blind and acts
first before the flop, last after it), a short blind (posted all in), the
minimum raise (the size of the last full raise), a short all-in that is not a
full raise (players who already acted may only call or fold), the big blind's
option, side pots by contribution level with the best hand in each pot taking
it, folded players' chips staying in the pots, the uncalled part of a bet
returned to its owner before pots are built, split pots with the odd chip to
the first winner after the button, dealing the rest of the board when nobody
can bet, and timeouts (check if free, else fold). Rake (cash tables only): a
percentage of every pot in hands that see a flop (folded players' chips
included, never an uncalled bet), up to the table's cap, recorded on the
table.

**Baccarat** comes in two multiplayer forms sharing `baccarat.rules.js` (card
values, a real shoe with the burn and cut card, the punto banco tableau, and
Chemin de fer played step by step). **Baccarat Live** (`table/games/baccarat-live.js`)
is punto banco at one shared table on the card-table engine, dealt from an
8-deck shoe kept in `TableShoe`: the first card is turned and as many burned,
the cut card sits 16 from the end and the coup it comes out in is the shoe's
last. Payouts are fixed (Player 1:1, Banker 0.95:1, Tie 8:1 with Player and
Banker returned, pairs 11:1) whatever the RTP setting, results can't be forced,
and each result carries the shoe's road for the bead plate and big road.
**Chemin de fer** (`chemmy.engine.js`) is player-banked, run like the poker
cash tables (a table document changed by version-checked updates, its own
socket room): the shoe holder sets a bank or passes; punters in order from
the banker's left (banco suivi first) call Banco, stake part of the bank or
pass; the uncovered part goes straight back; the biggest stake plays the
Player hand (choice on 5); the banker draws by the Chemin de fer table with
choices at 3 v 9 and 5 v 4; a timeout plays the punto banco rule. Player wins:
punters paid even money, the shoe moves on. Banker wins: stakes less the
commission, the banker may only continue with the whole bank or pass. Tie:
everything back. Every bank and stake is a `ChemmyStake` debited when put up
and paid when the coup settles, so no money sits on a table between coups.
Hidden cards stay hidden while a coup is played (the punter sees the Player's
two cards, the banker the Banker's). Three missed turns stand a player up;
the banker leaving while punters cover calls the coup off with every stake
back; a punter leaving with a stake stays until it is paid. Rules were checked
against Wikipedia's and Pagat's baccarat pages (where they differ, a tie
returns the stakes, as Pagat has it).

**Call Break** (`callbreak.engine.js`, `callbreak.rules.js`) is four players,
five rounds, spades trumps, on the match engine. Bids 1-13 from the dealer's
next seat (who also leads); follow suit and beat the highest card of it if
you can (unless the trick is trumped); void, you must win with a spade if you
can (overtrumping), else anything. Made bids score the bid plus 0.1 per extra
trick (kept in tenths, so exact); short loses the bid. A deal where anyone has
no spades is redealt. Pool tables pay places by total (ties share the places
they cover); points tables settle each player's gap to the average total at
the point value, losses capped at the hold, winners sharing in proportion.
A player who leaves or misses three turns is out: the server plays their seat
to the end (the game needs all four hands) and they place last (points: the
whole hold). Rules from Bhoos (the main Call Break app maker) and Pagat; where they differ, Bhoos' scoring
and Pagat's must-trump rule.

**Pool & Deals Rummy** (`rummytour.engine.js`) plays Rummy Live's deals
(`rummy.rules.js`) one after another for an entry pool. The table's format
(`variant`): Pool 101 / Pool 201 (each deal the winner scores 0, the rest
their points; drops 20/40 in 101, 25/50 in 201; a wrong declaration 80;
reach the target and you're out; the last player in wins) or Deals, best of
2 or 3 (everyone starts with 80 chips per player; each deal the others pay
their points in chips to its winner; the most chips after the last deal wins,
level players share; no chips left and you're out). The whole tournament
(hands, piles, cut joker, running scores or chips, each deal's result and
the hands shown) is the match's game state; between deals the server shows
the result for a few seconds and deals the next, the deal moving one seat on.
Leaving or three missed turns is out of the game (and the deal in play, at
80); places go finishers first, then by when players were knocked out
(later is higher), then those who left. Tables may now run up to 180 minutes.

**Blackjack Tables** (`blackjack.engine.js`, `blackjack.rules.js`, run like
the poker and Chemin de fer tables: a version-checked table document and its
own socket room) seat up to six players against the dealer from a 6-deck shoe
(one card burned, the cut card three-quarters in). Bets go down in a short
window; the round is dealt to every seat that bet. An ace up opens insurance
(half the bet, pays 2:1) for a few seconds; with an ace or ten up the dealer
checks for blackjack and ends the round if it has one (player blackjacks
push). Players then act in seat order, hand by hand: hit, stand, double (any
first two cards), split (up to four hands; split aces one card each; 21 after
a split isn't blackjack), late surrender (half back). The dealer stands on
soft 17; blackjack pays 3:2. Every bet, double, split hand and insurance is a
`BjBet` taken when placed and paid at the end of the round; a second chip on
the same bet folds into it. Time running out stands; leaving mid-hand stands
the hand and pays it; five dealt rounds without a bet stand a player up. A
simulation of 100,000 rounds with a simple strategy returns about 99%.

**Carrom** (`carrom.engine.js`, physics in `carrom.physics.js`) is two
players, white against black, on the match engine. A shot is where the
striker sits on the player's baseline, an angle and a power; the server
simulates it (sliding friction, restitution between pieces and off the
cushions, pockets in the corners; fixed time step, no randomness) and stores
the frames, which both pages replay. Pocket your colour or the queen and you
shoot again; the other colour stays down for them. The queen must be covered
by one of your coins in the same or the next shot, else she returns to the
centre. A striker in a pocket is a foul: your coins from that shot come back
plus a penalty coin (owed when you have none, paid from the next one that
falls). Your last coin can't fall before the queen is covered (it comes back).
First to clear nine coins with the queen covered wins the pool; at time up,
more coins wins (a covered queen counts 3), level players share. A timed-out
shot is played gently up the middle and counts as missed; three in a row, or
leaving, loses.

**Pot-Limit Omaha** is a `game` setting of the poker rules (`poker.rules.js`):
four hole cards, the best hand from exactly two of them and three of the
board (`bestOmaha`), and raises capped at the pot (`options` returns the cap;
"all in" means the most allowed). Sit & Go tables set it as `variant: "omaha"`,
cash tables as `game: "omaha"`. Default tables added after a game first set up
its tables are marked `ensure` and created once (a `BoardSeed` record per
table), so an admin's deletion sticks.

**Casino tables against the dealer** (`modules/games/dealer`): one engine
(`dealer.engine.js`, run like the blackjack tables) drives seven games whose
rules are pure modules in `dealer/games` (spots, `expand`, `deal`, `choices`,
`choose`, `auto`, `advance`, `settle`). Bets go down in a short window (spots
a game takes with it, like the Blind in Ultimate Texas Hold'em, are taken at
the same time); everyone still in decides at once against a clock, a timeout
taking the free choice; extra bets (Play, Call, Raise, War) are taken when
chosen; each stake is a `DealerBet` paid when the round settles. Fresh decks
every round (Casino War: 6 decks; Pai Gow: 53 cards with a joker). Paytables:
Three Card Poker (Ante Bonus 1/4/5, Pair Plus 40/30/6/4/1, dealer Q-high),
Ultimate Texas Hold'em (Play 4x/3x, 2x, 1x; Blind 500/50/10/3/1.5/1; Trips
50/40/30/8/7/4/3; dealer a pair), Casino Hold'em (Call 2x; Ante
100/20/10/3/2/1; dealer fours), Caribbean Stud (Raise 2x; 100/50/20/7/5/4/3/2/1;
dealer A-K), Let It Ride (two pull-backs; tens or better
1000/200/50/11/8/5/3/2/1), Casino War (war or surrender; tie bet 10:1) and Pai
Gow Poker (house way; 5% commission; copies to the dealer). Simulated returns
match the published house edges.

The rest of this section is the original research note.


- Points Rummy: 13 cards, a pure sequence plus melds to declare. Each deal, the
  losers pay (their points x the point value) to the winner, and the platform
  takes its fee from the winner's take. The table keeps dealing; players join
  or leave between deals and must keep enough balance for the 80-point
  maximum.
- Pool Rummy (101/201): an entry fee into a pool; players are eliminated at
  101/201 points; the last one standing wins pool − fee. Same as a match game.
- Teen Patti: a boot from everyone starts the pot; blind players bet the
  current stake, seen players twice it (chaal); pot limit and chaal limit per
  table; sideshow with the previous seen player; show when two remain. The fee
  is a share of each pot. Seats refill between hands.

### Card games on the card engine, and solo contests (built)

`cardgame.engine.js` turns a pure rules module (newGame, act, autoAction, publicOf, seatView, scores, parse) into a game on the match engine. A turn may take several actions (draw, meld, discard); its clock runs from the turn's start. When it runs out the server finishes the turn (one miss, however many actions that takes); three misses in a row put the player out, and from then on (as after leaving) the server plays the seat to the end while the player places last. Money: pool tables pay places by final score, tied scores (and partners, who share a score) sharing the prizes of the places they cover; points tables hold max_points x the point value, and each player's result is the sum of their score differences with every other player still in, divided by (players − 1), at the point value, capped at the hold (two players: the loser pays the difference).

Rummy family (rules checked against the published rules of each game): Straight Rummy (7 or 10 cards, A low or high, rummy doubles, the discard pile turned over once), Gin Rummy (the up-card ritual, knock at 10 or less, lay-offs, undercut +10, gin +20, dead hand at two cards, game bonus 100/200 and line bonus 20), Canasta (partnerships, 108 cards, red 3s, black 3s, one meld per rank per side, wild limits, first-meld minimums by score, frozen pile, concealed going out, the stock-out end, to 5000 or 2500) and Hand & Foot (partnerships, 270 cards, hand then foot, books of exactly seven, clean/dirty/wild, top-seven pickups, going-out requirements, four or two rounds). Classics: Cribbage (crib, his heels, pegging with go/31/last card, the show with fifteens, pairs, runs, flushes and nobs; the game ends the moment someone reaches the target), Crazy Eights, Go Fish (the server's auto-play uses only public information, so timing out never helps) and Old Maid.

Trick-taking games share one play routine (`playCard` in `tricks.rules.js`: follow suit, the trick's winner, the next lead; a game passes its own legal-card rule and card order). Hearts, Spades, Euchre, Whist and Sergeant Major are in `tricks.rules.js`; Pinochle and Double Deck Pinochle (one factory, `makePinochle`, with the meld tables for both), Bridge, Sheepshead and Twenty-Nine in `tricks2.rules.js`. Two engine hooks exist for them: `endsTurn` (a card played to a trick always ends the turn, so a player who wins a trick and leads again gets a fresh clock) and `actorOf` (Bridge: when it is the dummy's turn the declarer acts, and the clock and missed turns are theirs). Partnership games score per side (partners share a score, so pool prizes are shared); Pinochle's "bidder out" and Sergeant Major's twelve tricks rank the winner first whatever the totals.


`solo/solo.engine.js` runs Klondike, FreeCell, Spider and Twin Tiles as same-deal contests on the same match engine: the table fills (or starts with two or more when the wait runs out), every player gets the deal made from one secret seed, and each plays their own board (`cs.runs[seat]`, written with a version check per board so players never block each other) against the contest clock. A run ends when cleared, stuck or ended by the player; the contest ends when every player still in has finished, or at time up (boards scored as they stand). Places by score, ties share; leaving forfeits.

## 7. How this platform runs them

- **Tables (tiers)** are admin-set: game, name, entry, seats, fee %, prize
  split, turn seconds, match minutes, on/off (and tokens for Ludo).
- **One match engine** (`match-engine.js`) does everything the games share:
  tables, matchmaking, entries, turns and timers, leaving, settlement. Each
  game adds its moves (`board.engine.js` for Snakes & Ladders,
  `ludo.engine.js` + `ludo.rules.js` for Ludo).
- **Matches** live in MongoDB (`board_matches`). Joining takes the entry from
  the wallet (tagged with the match, so it can be found and refunded) and
  claims a seat in one atomic update; the last seat starts the match.
- **The engine** runs on the instance holding the `board-engine` lease, like
  the crash and card-table engines. Every few hundred ms it rolls for players
  whose timer ran out, removes those out of missed turns, ends matches whose
  time is up, and refunds matches that waited too long.
- **Moves** come from the player over the encrypted channel (`POST roll`,
  and `POST move` for Ludo's token). A
  move is applied with a conditional update on the match's turn counter, so a
  late or repeated tap can never move twice.
- **Live updates** go over Socket.IO (`/board`, a room per match): every move,
  the timer, a player leaving, the result. A page that reconnects gets the
  whole match again.
- **Settlement** happens once (status `playing → finished` claimed in one
  update): the prize goes to the winner(s) as withdrawable winnings, the fee
  and payouts are stored on the match for the admin's reports.

Sources consulted: Ludolite help pages, Ludo Culture and Zupee store listings,
Tamasha Pro fee breakdown, Business Standard/The Week on Snakes & Ladders Plus,
Pagat and Wikipedia on Teen Patti and Rummy, PokerNews on Points/Pool Rummy,
Board Game Arena discussions on timeouts and leavers, Heroic Labs forum on seat
reservation races.
