import { z } from 'zod';

/** `null` means unlimited. */
const limit = z.number().int().min(0).nullable();

/**
 * Shape of `Plan.limits` (and, partially, `Workspace.limitOverrides`).
 * Values live in the database and are edited from the admin panel — application code only ever
 * reads them through `effectiveLimits()`, never hardcodes them.
 */
export const planLimitsSchema = z
  .object({
    maxServices: limit,
    maxScripts: limit,
    maxIntegrations: limit,
    maxFlows: limit,
    maxMembers: limit,
    maxActiveKeys: limit,
    maxScriptBytes: z.number().int().positive(),
    apiRequestsPerMonth: limit,
    apiRatePerMinute: z.number().int().positive(),
    clientRatePerMinute: z.number().int().positive(),
    analyticsRetentionDays: z.number().int().positive(),
    advancedAnalytics: z.boolean(),
    discordBot: z.boolean(),
    obfuscationIntegration: z.boolean(),
  })
  .strict();

export type PlanLimits = z.infer<typeof planLimitsSchema>;

export const planLimitOverridesSchema = planLimitsSchema.partial();
export type PlanLimitOverrides = z.infer<typeof planLimitOverridesSchema>;

/**
 * Plan limits merged with per-workspace overrides. Throws if stored JSON is malformed, because
 * silently falling back to "unlimited" or "zero" would be worse than a loud configuration error.
 */
export function effectiveLimits(planLimits: unknown, overrides: unknown): PlanLimits {
  const base = planLimitsSchema.parse(planLimits);
  if (overrides === null || overrides === undefined) return base;
  return { ...base, ...planLimitOverridesSchema.parse(overrides) };
}

/** True when `current + adding` stays within `max` (null = unlimited). */
export function withinLimit(max: number | null, current: number, adding = 1): boolean {
  return max === null || current + adding <= max;
}
