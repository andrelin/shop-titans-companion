// Shared game-data types. Kept in `src/data` so all tools can import the same shapes.

export type Quality = "Common" | "Superior" | "Flawless" | "Epic" | "Legendary";

export const QUALITY_ORDER: Quality[] = [
  "Common",
  "Superior",
  "Flawless",
  "Epic",
  "Legendary",
];

// Multipliers taken from the Dragon Invasion reference sheet's Key.
// Applied to base item stats. For crit/eva items the compounding makes
// final airship power slightly higher than the linear scaling — we accept
// that approximation, matching how the official sheet ranks items.
export const QUALITY_MULTIPLIER: Record<Quality, number> = {
  Common: 1,
  Superior: 1.25,
  Flawless: 1.5,
  Epic: 2,
  Legendary: 3,
};

// Standard Shop Titans quality tier colours (white/green/blue/purple/gold),
// matched to the in-game item-rarity palette.
export const QUALITY_COLOR: Record<Quality, string> = {
  Common: "#d8dde6",
  Superior: "#4ade80",
  Flawless: "#60a5fa",
  Epic: "#c084fc",
  Legendary: "#fbbf24",
};

// Stat modifications from an artifact-chest item's unique artifact skill —
// e.g. Urist's Sturdiness on Rock Stompers adds +250 Defense, +25% Defense,
// and pins evasion at 0. Applied to the item's base stats *before* enchants,
// so cap calculations and quality scaling see the modified values.
//
// Order of operations per stat: add the flat amount → multiply by the
// percentage → if `set` is present, override entirely (used for "fixed at X"
// effects).
export interface ArtifactStatMod {
  atkAdd?: number;
  defAdd?: number;
  hpAdd?: number;
  evaAdd?: number; // additive on the eva decimal (e.g. 0.10 for "+10% Evasion")
  critAdd?: number;
  atkMult?: number; // 1.4 for "+40% Attack"
  defMult?: number;
  hpMult?: number;
  evaMult?: number;
  critMult?: number;
  evaSet?: number; // override (e.g. Urist's "Evasion is set to 0%")
  critSet?: number;
}

// One of an item's three Transcendence upgrade slots. Slots unlock
// sequentially with Transcendence Seals (after the item's Ascension is
// complete), so a player is at "level N" when the first N slots are unlocked.
// Most AP-relevant items have two flat stat adds and one "+X% Base ATK, DEF and
// HP" multiplier across their three slots; some slots are economy upgrades
// (`Quality Chance x2`, multicraft, craft-time) that don't affect airship power
// — those parse to kind "other" but still occupy their slot position so the
// level→effect mapping stays correct.
//
// NOTE: the *data* here is a faithful parse of the sheet's Transcendence
// columns. How these combine into airship power (order of operations vs
// quality, enchants, Starforged, and whether flat adds scale with quality) is
// NOT yet modelled — that needs in-game calibration readings, tracked in
// docs/PLAN-transcendence.md. Until then `computePower` ignores this field.
export type TranscendenceUpgrade =
  | {
      slot: 1 | 2 | 3;
      // Transcendence Seals to unlock this slot (from the "Seals Needed"
      // column). Seals are the scarce resource, so this is the denominator for
      // an AP-per-seal recommendation. Whether it's marginal or cumulative
      // across slots is noted in docs/PLAN-transcendence.md pending confirmation.
      seals: number;
      kind: "stat";
      // atk/def/hp amounts are flat stat points; crit/eva amounts are decimals
      // (0.02 = "+2%"), matching how the Blueprint stores its own crit/eva.
      stat: "atk" | "def" | "hp" | "eva" | "crit";
      amount: number;
      raw: string;
    }
  | { slot: 1 | 2 | 3; seals: number; kind: "pctBase"; pct: number; raw: string } // "+10% Base ATK, DEF and HP" → 0.10
  | { slot: 1 | 2 | 3; seals: number; kind: "other"; raw: string }; // economy upgrade, no AP effect

export interface RequiredWorker {
  worker: string; // e.g. "Blacksmith"
  level: number;
}

export interface Component {
  name: string; // e.g. "Iron Sword" or a quest component like "White Sand"
  quality: string; // sheet's "Component Quality": "Normal" | "Superior" | "Flawless"
  amount: number;
}

export interface Blueprint {
  name: string;
  type: string;
  tier: number;
  value: number; // gold sell value at Common quality, before upgrades
  craftTimeSeconds: number; // base crafting time, before craft-time upgrades
  merchantXp: number;
  workerXp: number;
  fusionXp: number;
  favor: number;
  requiredWorkers: RequiredWorker[]; // up to three, in sheet order
  components: Component[]; // up to two item/quest components
  airshipPower: number; // base AP at Common quality, no APU, no enchant
  atk: number;
  def: number;
  hp: number;
  eva: number; // 0..1
  crit: number; // 0..1
  // Flat Mana Shield stat; 0 for most items. Synced only: how it enters airship
  // power is unverified, so the power model does not read it yet.
  manaShield: number;
  elementalAffinity: string[]; // e.g. ["Air", "Dark"]
  spiritAffinity: string[]; // e.g. ["Ouroboros"]
  builtInElement: string[];
  builtInSpirit: string[];
  // Crafting / Starforged / Ascension upgrade strings — parsed downstream.
  craftingUpgrades: string[];
  starforgedMilestones: string[];
  ascensionUpgrades: string[];
  // Derived flags (filled at sync time):
  hasAirshipPowerUpgrade: boolean; // any +X% Bonus Airship Power upgrade
  airshipPowerUpgradeBonus: number; // e.g. 0.25 for "+25% Bonus Airship Power"; 0 if none
  // Artifact skill that modifies base stats (Urist's Sturdiness, Savard's
  // Aloofness, Myrthee's Left Hook). Only set for the small number of items
  // listed in `ARTIFACT_STAT_MODS` in `scripts/sync-data.ts`; null/absent
  // for everything else.
  artifactSkillName?: string;
  artifactStatMods?: ArtifactStatMod;
  // Stat-boosting Starforged Milestone(s) the item *can* carry — e.g.
  // "+25% Base ATK, DEF and HP". Always populated from the sheet's
  // starforgedMilestones list at sync time when a stat-boost milestone is
  // present; the player still has to unlock the milestone for it to apply
  // in their game, hence the `includeStarforgedStatBoosts` option in
  // PowerOptions controls whether the model factors it in.
  starforgedStatBoosts?: {
    atk?: number; // 0.25 for "+25% Base ATK"
    def?: number;
    hp?: number;
    eva?: number;
    crit?: number;
  };
  // The item's three Transcendence upgrade slots, in unlock order (slot 1..3).
  // Absent slots (sheet "---") are omitted; present economy slots are kept as
  // kind "other". Parsed at sync time from the Transcendence columns.
  transcendence?: TranscendenceUpgrade[];
  // Acquisition info (parsed from the sheet). `unlockPrerequisite` is the raw
  // "Unlock Prerequisite" cell — a worker (Blacksmith/Tailor/…) for freely
  // craftable items, or a pack/offer/chest name for premium items.
  // `antiqueFrom` is the "Available as an Antique starting on (UTC)" date,
  // present only for premium items that rotate into the Antiques store.
  // `premium` is derived: the item is not freely craftable (has an antique date
  // or a pack/offer/chest prerequisite). The UI badges premium items and flips
  // the badge to "in Antiques" once `antiqueFrom` is in the past.
  unlockPrerequisite?: string;
  antiqueFrom?: string | null;
  premium?: boolean;
}

export interface Enchantment {
  name: string;
  type: string; // "Element" | "Spirit"
  // Tier and base stats are read directly from the enchant's own blueprint row
  // in the canonical Blueprints tab (each enchant is a craftable item). These
  // are authoritative — the in-game affinity-match value is floor(1.5 × base).
  tier: number;
  atk: number;
  def: number;
  hp: number;
}

export interface DataMeta {
  syncedAt: string; // ISO timestamp
  sourceSpreadsheet: string;
  sourceSheetVersion: string | null; // taken from the Home tab title if available
  blueprintCount: number;
  enchantmentCount: number;
}

export interface GameData {
  meta: DataMeta;
  blueprints: Blueprint[];
  enchantments: Enchantment[];
}
