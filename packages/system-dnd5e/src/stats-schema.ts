import { z } from 'zod';
import { ConditionSchema } from './condition-schema.ts';

// Creature statistics and the SRD content they're built from. Monsters and
// items live as JSON in packages/system-dnd5e/content; tokens refer to them by id.

const id = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'use lowercase letters, digits and dashes');

/** Which rules a world or character follows: 2014 (SRD 5.1) or 2024 (SRD 5.2). */
export const EditionSchema = z.enum(['2014', '2024']);
export type Edition = z.infer<typeof EditionSchema>;

export const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
export type Ability = (typeof ABILITIES)[number];

/** An ability score: any whole number, as high or low as a GM's table needs. */
const score = z.number().int().default(10);
export const AbilitiesSchema = z.object({ str: score, dex: score, con: score, int: score, wis: score, cha: score });
export type Abilities = z.infer<typeof AbilitiesSchema>;

/** Other ways of moving, in feet; "walk" is as fast as the creature walks (winged boots). */
const MoveSpeedSchema = z.union([z.number().nonnegative(), z.literal('walk')]);
export const OtherSpeedsSchema = z
  .object({ fly: MoveSpeedSchema, swim: MoveSpeedSchema, climb: MoveSpeedSchema, hover: z.boolean() })
  .partial();

export const DamageTypeSchema = z.enum([
  'acid',
  'bludgeoning',
  'cold',
  'fire',
  'force',
  'lightning',
  'necrotic',
  'piercing',
  'poison',
  'psychic',
  'radiant',
  'slashing',
  'thunder',
]);
export type DamageType = z.infer<typeof DamageTypeSchema>;

/** One damage roll of an attack, e.g. { "dice": "1d8+3", "type": "piercing" }. */
export const DamageSchema = z.object({
  dice: z.string().min(1),
  type: DamageTypeSchema,
  /** The roll is multiplied by this, rounded down (half a bolt: 0.5). */
  times: z.number().positive().optional(),
});
export type Damage = z.infer<typeof DamageSchema>;

/** Normal and long range in feet. */
export const RangeSchema = z.tuple([z.number().positive(), z.number().positive()]);

export const WeaponPropertySchema = z.enum([
  'ammunition',
  'finesse',
  'heavy',
  'light',
  'loading',
  'reach',
  'thrown',
  'two-handed',
  'versatile',
]);

/** Extra damage a magic weapon deals on a hit: always, or only against creatures of the `vs` types (dragon slayer). */
export const WeaponRiderSchema = z.object({
  dice: z.string().min(1),
  /** "weapon": the weapon's own damage type (vicious weapon). */
  type: z.union([DamageTypeSchema, z.literal('weapon')]),
  vs: z.array(z.string()).optional(),
});
export type WeaponRider = z.infer<typeof WeaponRiderSchema>;

/** What rides on a monster's hit (hit-saves.ts): a ghoul's paralysis, a spider's poison, a wolf knocking prone. */
export const OnHitSchema = z.object({
  /** The target saves against it; without one it simply happens. */
  save: z.object({ ability: z.enum(ABILITIES), dc: z.number().int().positive() }).optional(),
  /** Damage a failed save takes on top; `half`: half of it on a success. */
  damage: z.array(DamageSchema).optional(),
  half: z.boolean().optional(),
  conditions: z.array(ConditionSchema).optional(),
  /** Rounds the conditions last; missing: until something ends them. */
  rounds: z.number().int().positive().optional(),
  /** The target repeats the save at the end of each of its turns. */
  repeatSave: z.boolean().optional(),
  /** The largest creature (squares across) the conditions work on. */
  maxSize: z.number().positive().optional(),
  /** A grapple's escape DC. */
  escape: z.number().int().positive().optional(),
});
export type OnHit = z.infer<typeof OnHitSchema>;

/** A ready-to-roll attack, as printed in a stat block. */
export const AttackSchema = z.object({
  name: z.string().min(1),
  kind: z.enum(['melee', 'ranged']),
  toHit: z.number().int(),
  /** Melee reach in feet. */
  reach: z.number().positive().optional(),
  range: RangeSchema.optional(),
  damage: z.array(DamageSchema).min(1),
  /** Set on attacks made with a weapon: the ability it used, its properties and mastery. */
  weapon: z
    .object({
      ability: z.enum(ABILITIES),
      properties: z.array(WeaponPropertySchema).default([]),
      mastery: z.string().optional(),
      /** The magic weapon's extra damage on a hit (flame tongue, dragon slayer). */
      hitDamage: z.array(WeaponRiderSchema).optional(),
    })
    .optional(),
  /** The bonus attack of two-weapon fighting: no ability modifier to damage. */
  offHand: z.boolean().optional(),
  onHit: OnHitSchema.optional(),
  /** Damage added to its first hit on each of the attacker's turns (empowered arms). */
  onceDamage: z.array(DamageSchema).optional(),
  /** The weapon's own picture, when it has one (an item's `img`). */
  img: z.string().optional(),
});
export type Attack = z.infer<typeof AttackSchema>;

export const defenseFields = {
  resistances: z.array(DamageTypeSchema).default([]),
  immunities: z.array(DamageTypeSchema).default([]),
  vulnerabilities: z.array(DamageTypeSchema).default([]),
};

/** Legendary actions: how many per round, and what they can be spent on. */
export const LegendarySchema = z.object({
  actions: z.number().int().positive(),
  options: z.array(
    z.object({
      id,
      name: z.string().min(1),
      cost: z.number().int().min(1).max(3).default(1),
      /** The name of the attack it makes (a dragon's tail attack); without one it is described in chat. */
      attack: z.string().optional(),
      /** A save action run like a breath weapon (Wing Attack): spell fields such as targets, range, area, save, damage, effect. */
      spell: z.record(z.string(), z.unknown()).optional(),
      /** A spell it casts (a 2024 dragon's Frightful Presence): at a level, with its own save DC, or on itself only. */
      casts: z
        .object({
          spell: id,
          level: z.number().int().min(1).max(9).optional(),
          dc: z.number().int().positive().optional(),
          self: z.boolean().optional(),
        })
        .optional(),
      /** It can't be taken again until the start of the creature's next turn. */
      oncePerRound: z.boolean().optional(),
      description: z.string().optional(),
    }),
  ),
});
export type Legendary = z.infer<typeof LegendarySchema>;

/** Lair actions, one taken on initiative count 20 each round (losing ties). */
export const LairSchema = z.object({
  actions: z.array(z.object({ id, name: z.string().min(1), description: z.string().optional() })).min(1),
});
export type Lair = z.infer<typeof LairSchema>;

export const legendaryFields = {
  legendary: LegendarySchema.optional(),
  /** Failed saves it may turn into successes, per day. */
  legendaryResistance: z.number().int().positive().optional(),
  lair: LairSchema.optional(),
};

/** Levels in one class of a multiclassed character. */
export const ClassLevelSchema = z.object({
  class: z.string().min(1),
  level: z.number().int().min(1).max(20),
  subclass: z.string().optional(),
});
export type ClassLevelEntry = z.infer<typeof ClassLevelSchema>;

/** What one level up gave (its class, the hit points added to a written maximum, ability points, a subclass), so level down can take it back. */
export const LevelStepSchema = z.object({
  class: z.string().min(1),
  hp: z.number().int().optional(),
  improvement: z.partialRecord(z.enum(ABILITIES), z.number().int()).optional(),
  subclass: z.string().optional(),
});
export type LevelStep = z.infer<typeof LevelStepSchema>;

/** Stats written on a token. Each one overrides the monster's or the computed value. */
export const StatsSchema = z.object({
  /** Follow the other edition's rules than the world, e.g. a 2024 class in a 2014 game. */
  rules: EditionSchema.optional(),
  level: z.number().int().min(1).max(20).optional(),
  /** Experience points earned. */
  xp: z.number().int().min(0).optional(),
  class: z.string().optional(),
  /** A multiclassed character's classes, the first one taken at 1st level; instead of `class` and `level`. */
  classes: z.array(ClassLevelSchema).min(1).optional(),
  /** The level ups made at the table, last last (see level-down.ts). */
  levelLog: z.array(LevelStepSchema).optional(),
  abilities: AbilitiesSchema.partial().optional(),
  ac: z.number().int().optional(),
  maxHp: z.number().int().positive().optional(),
  proficiency: z.number().int().optional(),
  /** Extra attacks besides the equipped weapons. */
  attacks: z.array(AttackSchema).optional(),
  /**
   * The character's species and lineage (subrace), by id: the spells they give (species-spells.ts). A species
   * dropped on the sheet sets it (sheet-drops.ts); a creator character's is also in its build.
   */
  species: id.optional(),
  lineage: id.optional(),
  /** The ability a 2024 species' spells are cast with (Intelligence, Wisdom or Charisma); missing: the best of them. */
  speciesAbility: z.enum(['int', 'wis', 'cha']).optional(),
  /** The ability a spell is cast with when the player changed it on the sheet, by spell id (over the class's and species'). */
  spellAbilities: z.record(id, z.enum(ABILITIES)).optional(),
  /** Spells picked for a feature to cast without a slot (Mystic Arcanum), by feature id. */
  spellPicks: z.record(id, z.array(id).max(10)).optional(),
  /** Spells the character knows or has prepared, by id. */
  spells: z.array(id).optional(),
  /** Class features granted on top of the class's own, as "<class>/<feature>" (e.g. "barbarian/rage"). */
  features: z.array(z.string().regex(/^[a-z0-9-]+\/[a-z0-9-]+$/, 'use "<class>/<feature>"')).optional(),
  /**
   * Saving throw proficiency set on the sheet, by ability: 0 none, 1 proficient, 2 expertise (twice the bonus).
   * Over what the class, stat block and features give; abilities not named keep that.
   */
  saves: z.partialRecord(z.enum(ABILITIES), z.union([z.literal(0), z.literal(1), z.literal(2)])).optional(),
  /** Skills the character is proficient in, e.g. "stealth". */
  skills: z.array(id).optional(),
  /** Skills with expertise: their proficiency bonus counts twice. */
  expertise: z.array(id).optional(),
  /** The character's own ability for a campaign skill (game-skills.ts), or "none" for a typed bonus, by skill id. */
  skillAbilities: z.record(id, z.enum([...ABILITIES, 'none'])).optional(),
  /** Typed bonuses for skills that use no ability (a campaign's own, game-skills.ts), by skill id. */
  skillValues: z.record(id, z.number().int().min(-20).max(40)).optional(),
  /** Armor, weapons, tools and languages by id (proficiency-catalog.ts); older ones may be words. */
  proficiencies: z.array(z.string().trim().min(1).max(60)).max(80).optional(),
  /**
   * Spellcasting for creatures without a caster class (a homebrew class, a
   * monster). Progression "none": no slots, only its homemade spells, each
   * cast at its own level without one.
   */
  spellcasting: z
    .object({
      ability: z.enum(ABILITIES),
      progression: z.enum(['full', 'half', 'third', 'pact', 'none']).default('full'),
      /** Caster level for slots and cantrips; defaults to `level`. */
      level: z.number().int().min(1).max(20).optional(),
    })
    .optional(),
  resistances: z.array(DamageTypeSchema).optional(),
  immunities: z.array(DamageTypeSchema).optional(),
  vulnerabilities: z.array(DamageTypeSchema).optional(),
  /** Legendary actions, resistance and a lair for any creature (a boss NPC), or overriding the monster's. */
  ...legendaryFields,
});
export type Stats = z.infer<typeof StatsSchema>;

export const InventoryEntrySchema = z.object({
  /** Names the entry when other entries are inside it (a backpack). */
  id: id.optional(),
  item: id,
  /** The id of the container entry it is carried in. */
  in: id.optional(),
  /** Attuned to this magic item (see `attunement` on the item). */
  attuned: z.boolean().optional(),
  /** For a spell scroll: the spell written on it. */
  spell: id.optional(),
  equipped: z.boolean().default(false),
  qty: z.number().int().positive().default(1),
  /** Charges used from a magic item (a wand); it regains some each dawn. */
  spent: z.number().int().positive().optional(),
  /** Spells of the item used today (a cloak of arachnida's web); a long rest clears them. */
  usedToday: z.array(id).optional(),
});
export type InventoryEntry = z.infer<typeof InventoryEntrySchema>;

/** At most this many attuned magic items. */
export const MAX_ATTUNED = 3;

/** What a creature carries; no more than three attuned items. */
export const InventorySchema = z
  .array(InventoryEntrySchema)
  .refine((list) => list.filter((e) => e.attuned).length <= MAX_ATTUNED, `at most ${MAX_ATTUNED} attuned items`);

const coins = z.number().int().nonnegative().optional();
/** Coins carried, by kind. */
export const CurrencySchema = z.object({ cp: coins, sp: coins, ep: coins, gp: coins, pp: coins });
export type Currency = z.infer<typeof CurrencySchema>;
export const COINS = ['pp', 'gp', 'ep', 'sp', 'cp'] as const;
export type Coin = (typeof COINS)[number];
