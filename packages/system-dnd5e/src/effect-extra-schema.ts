import { z } from 'zod';
import { DamageTypeSchema } from './stats-schema.ts';

// Effect fields about how the bearer stands against others: dice on attacks
// against it, held to the ground, resistances it loses. Kept apart from
// spell-schema.ts, which is at its size limit.

export const extraEffectFields = {
  /** Added to attack rolls against the bearer: "-1d4" makes it harder to hit (blade ward 2024). */
  attackedBonus: z.string().min(1).optional(),
  /** The bearer can't fly or hover, whatever gives it flight (earthbind). */
  grounded: z.boolean().optional(),
  /** Resistances the bearer loses while it lasts (elemental bane). */
  loses: z.array(DamageTypeSchema).optional(),
};
