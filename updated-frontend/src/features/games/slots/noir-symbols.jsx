// The symbols of the 25 machines added on 7 Dec 2026 (the eight of the first batch and the
// seventeen of the second): our own cast-metal medallions, in the style of wild-symbols.jsx.
// People are drawn by noir-busts.jsx, objects by noir-objects*.jsx. Rendered to WebP packs by
// scripts/render-slot-textures.sh like every other machine.
import { PEOPLE } from "./noir-busts";
import * as A from "./noir-objects";
import * as B from "./noir-objects-2";
import { Collector, Medal, Minted, Rank, Ribbon, WildMedal } from "./wild-symbols";

const O = { ...A, ...B };
const SILVER = "ws-rim-silver";

/** A drawing on an enamel medallion, shrunk to sit inside the rim. */
const onMedal = (Art, { enamel, rim, word, ribbon, glow, scale = 0.74 }) => {
  function Medallion() {
    return (
      <Medal enamel={enamel} rim={rim} glow={glow}>
        <g transform={`translate(50 ${word ? 45 : 50}) scale(${word ? scale * 0.9 : scale}) translate(-50 -50)`}>
          <Art />
        </g>
        {word ? <Ribbon text={word} fill={ribbon} y={84} /> : null}
      </Medal>
    );
  }
  return Medallion;
};

/**
 * One machine. `high` is four [drawing, enamel]; `wild`, `scatter`, `mystery` are [drawing,
 * enamel]; `coin` is the emblem drawing; `collector` is [drawing, enamel].
 */
function machine({ high, low = ["gold", "silver", "bronze", "silver"], rim, wild, wildWord = "WILD", ribbon = "#7f1d1d", scatter, mystery, coin, coinMetal, collector }) {
  const set = {};
  high.forEach(([Art, enamel], i) => (set[`H${i + 1}`] = onMedal(Art, { enamel, rim })));
  ["A", "K", "Q", "J"].forEach((ch, i) => {
    const Low = () => <Rank ch={ch} metal={low[i]} />;
    set[`L${i + 1}`] = Low;
  });
  const [WildArt, wildEnamel] = wild;
  set.W = function Wild() {
    return (
      <WildMedal enamel={wildEnamel} ribbon={ribbon} word={wildWord}>
        <WildArt />
      </WildMedal>
    );
  };
  if (scatter) set.S = onMedal(scatter[0], { enamel: scatter[1], rim, word: "FREE SPINS", ribbon, glow: "rgba(253,224,71,.9)" });
  if (mystery) set.M = onMedal(mystery[0], { enamel: mystery[1], rim, word: "MYSTERY", ribbon: "#4c1d95", glow: "rgba(196,181,253,.9)" });
  if (coin) {
    const Emblem = coin;
    set.C = function Coin({ label, tag }) {
      return (
        <Minted
          label={label}
          tag={tag}
          metal={coinMetal}
          emblem={
            <g transform="translate(50 50) scale(.5) translate(-50 -50)" opacity=".95">
              <Emblem />
            </g>
          }
        />
      );
    };
  }
  if (collector) {
    const [Art, enamel] = collector;
    set.collector = function Collect({ label }) {
      return (
        <Collector label={label} enamel={enamel}>
          <g transform="translate(50 44) scale(.66) translate(-50 -50)">
            <Art />
          </g>
        </Collector>
      );
    };
  }
  return set;
}

const P = PEOPLE;
export const NOIR_SYMBOLS = {
  hollowmanor: machine({ rim: SILVER, high: [[P.lady, "violet"], [P.butler, "slate"], [O.Candelabra, "violet"], [() => <A.Bat />, "slate"]], low: ["silver", "frost", "silver", "frost"], wild: [O.Ghost, "violet"], ribbon: "#3b0764", mystery: [O.Coffin, "slate"], scatter: [O.Bell, "violet"] }),
  blastshaft: machine({ high: [[P.foreman, "umber"], [O.GoldVein, "amber"], [O.Pickaxe, "umber"], [O.MineCart, "amber"]], wild: [O.HardHat, "umber"], ribbon: "#78350f", mystery: [() => <O.Crate label="TNT" />, "crimson"], scatter: [O.MinerLamp, "amber"] }),
  bayoubounty: machine({ high: [[P.swampguide, "emerald"], [() => <O.Boat fan />, "teal"], [O.Lantern, "emerald"], [O.Catfish, "teal"]], wild: [O.Gator, "emerald"], ribbon: "#14532d", coin: O.Gator, collector: [P.trapper, "olive"] }),
  marshdecoy: machine({ high: [[P.hunter, "ember"], [() => <O.DogHead c="bronze" />, "olive"], [O.Duck, "teal"], [() => <O.Duck decoy />, "ember"]], wild: [O.DuckCall, "amber"], ribbon: "#7c2d12", scatter: [O.Feather, "olive"] }),
  graveshift: machine({ rim: SILVER, high: [[P.undertaker, "slate"], [() => <O.Car hearse c="onyx" />, "night"], [() => <O.Lantern c="silver" />, "slate"], [O.Shovel, "night"]], low: ["silver", "frost", "silver", "frost"], wild: [O.Tombstone, "slate"], ribbon: "#1e293b", scatter: [O.Wreath, "night"] }),
  coldcontract: machine({ rim: SILVER, high: [[P.fixer, "night"], [() => <O.Car c="slate" />, "cyan"], [O.Phone, "night"], [O.CashStack, "cyan"]], low: ["silver", "frost", "silver", "frost"], wild: [O.Dossier, "night"], ribbon: "#0c4a6e", scatter: [() => <O.Paper title="CONTRACT" seal />, "cyan"], coin: () => <O.SheriffStar c="gold" />, coinMetal: "gold" }),
  contrabandcheck: machine({ rim: SILVER, high: [[P.inspector, "lapis"], [() => <O.DogHead c="umber" collar="lapis" />, "cyan"], [O.Passport, "lapis"], [() => <O.Ticket />, "cyan"]], low: ["silver", "frost", "silver", "frost"], wild: [O.Stamp, "lapis"], ribbon: "#155e75", mystery: [O.Suitcase, "slate"], scatter: [O.XrayTray, "cyan"] }),
  rumrunners: machine({ high: [[P.captain, "crimson"], [P.firstmate, "lapis"], [O.Barrel, "crimson"], [O.ShipWheel, "lapis"]], wild: [O.JollyFlag, "crimson"], ribbon: "#881337", scatter: [O.TreasureMap, "lapis"] }),
  ironcrawler: machine({ high: [[P.commander, "olive"], [() => <O.Car jeep c="olive" />, "umber"], [O.Radio, "olive"], [O.DogTags, "umber"]], low: ["bronze", "silver", "bronze", "silver"], wild: [O.Tank, "olive"], ribbon: "#3f6212", mystery: [() => <O.Crate label="AMMO" c="olive" ink="#1a2e05" />, "umber"], scatter: [O.ValourMedal, "olive"] }),
  outlawridge: machine({ high: [[P.bountyhunter, "umber"], [P.preacher, "crimson"], [O.Revolver, "umber"], [O.Saddlebag, "crimson"]], low: ["gold", "bronze", "gold", "bronze"], wild: [O.SheriffStar, "umber"], ribbon: "#7c2d12", scatter: [O.Wanted, "crimson"] }),
  boomtownmarshal: machine({ rim: SILVER, high: [[P.marshal, "umber"], [P.gambler, "velvet"], [O.Bottle, "umber"], [O.Horseshoe, "velvet"]], low: ["silver", "gold", "silver", "gold"], wild: [P.lawman, "umber"], ribbon: "#78350f", coin: O.SilverDollar, coinMetal: "silver", collector: [() => <O.SheriffStar />, "umber"] }),
  lockdownyard: machine({ rim: SILVER, high: [[P.warden, "slate"], [() => <O.DogHead c="onyx" collar="slate" />, "night"], [O.Handcuffs, "slate"], [O.KeyRing, "night"]], low: ["silver", "frost", "silver", "frost"], wild: [O.RiotShield, "night"], ribbon: "#1e293b", scatter: [O.Searchlight, "slate"] }),
  riotamp: machine({ high: [[P.singer, "rose"], [O.Guitar, "plum"], [O.Boombox, "rose"], [O.Jacket, "plum"]], low: ["silver", "gold", "silver", "gold"], wild: [P.punk, "rose"], ribbon: "#9d174d", mystery: [O.Speaker, "plum"], scatter: [O.Vinyl, "rose"] }),
  mudcatrun: machine({ high: [[P.fisherman, "teal"], [() => <O.Boat />, "olive"], [O.FishingReel, "teal"], [O.Bucket, "olive"]], wild: [() => <O.Catfish crown />, "teal"], ribbon: "#115e59", coin: O.Pearl, collector: [P.angler, "olive"] }),
  catacombkeys: machine({ rim: SILVER, high: [[P.gravekeeper, "slate"], [O.Gargoyle, "violet"], [O.Chalice, "slate"], [O.Bat, "violet"]], low: ["silver", "frost", "silver", "frost"], wild: [O.Skull, "violet"], ribbon: "#3b0764", mystery: [() => <O.Coffin c="slate" />, "slate"], scatter: [O.CryptKey, "violet"] }),
  megamunch: machine({ high: [[P.chef, "crimson"], [O.HotDog, "amber"], [O.Milkshake, "crimson"], [O.Donut, "amber"]], low: ["gold", "silver", "gold", "silver"], wild: [O.Burger, "crimson"], ribbon: "#b91c1c", scatter: [O.Fries, "amber"] }),
  coincloudburst: machine({ high: [[P.stormqueen, "lapis"], [O.Umbrella, "night"], [O.Boots, "lapis"], [O.Rainbow, "night"]], wild: [O.Cloud, "lapis"], ribbon: "#1e3a8a", coin: O.Drop }),
  lodgehappyhour: machine({ high: [[P.bartender, "umber"], [O.MooseHead, "emerald"], [O.Dartboard, "umber"], [O.Pretzel, "emerald"]], wild: [O.Stein, "umber"], ribbon: "#78350f", scatter: [() => <O.Bell c="gold" />, "emerald"] }),
  deeptorpedo: machine({ rim: SILVER, high: [[P.subcaptain, "lapis"], [O.Submarine, "teal"], [O.Torpedo, "lapis"], [O.DivingHelmet, "teal"]], low: ["silver", "frost", "silver", "frost"], wild: [O.Periscope, "lapis"], ribbon: "#1e3a8a", scatter: [O.Sonar, "teal"] }),
  heartbreakhavoc: machine({ high: [[P.bride, "rose"], [O.Bouquet, "plum"], [O.Perfume, "rose"], [O.Ring, "plum"]], low: ["gold", "silver", "gold", "silver"], wild: [O.BrokenHeart, "rose"], ribbon: "#9f1239", mystery: [O.Letter, "plum"], scatter: [O.Lipstick, "rose"] }),
  oddityshow: machine({ high: [[P.fortuneteller, "plum"], [P.strongman, "crimson"], [O.CrystalBall, "plum"], [O.SnakeBasket, "crimson"]], wild: [O.RingmasterHat, "plum"], ribbon: "#701a75", scatter: [() => <O.Ticket word="ADMIT" gold />, "crimson"] }),
  staticward: machine({ rim: SILVER, high: [[P.inventor, "teal"], [O.Robot, "slate"], [O.Bulb, "teal"], [O.Gears, "slate"]], low: ["silver", "gold", "silver", "gold"], wild: [O.TeslaCoil, "teal"], ribbon: "#134e4a", scatter: [O.BrainJar, "slate"], coin: O.Fuse }),
  monsooncellblock: machine({ high: [[P.boss, "jade"], [O.TukTuk, "amber"], [() => <O.Bell c="gold" />, "jade"], [O.BoxingGloves, "amber"]], wild: [O.TigerHead, "jade"], ribbon: "#065f46", scatter: [O.Lotus, "jade"] }),
  tunnelbreakout: machine({ rim: SILVER, high: [[P.escapee, "slate"], [O.GuardTower, "night"], [O.RopeLadder, "slate"], [O.TinCup, "night"]], low: ["silver", "bronze", "silver", "bronze"], wild: [O.Spoon, "night"], ribbon: "#334155", mystery: [O.Brick, "slate"], scatter: [() => <O.Paper title="ESCAPE" blue lines={3} />, "night"] }),
  lastmilerow: machine({ rim: SILVER, high: [[P.chaplain, "slate"], [O.IronGate, "jade"], [O.PocketWatch, "slate"], [() => <O.Lantern c="silver" glass="#a7f3d0" />, "jade"]], low: ["silver", "frost", "silver", "frost"], wild: [P.zombie, "jade"], ribbon: "#064e3b", coin: O.Soul, coinMetal: "silver", collector: [P.reaper, "slate"] }),
};
