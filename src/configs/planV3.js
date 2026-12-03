/**
 * Plan V3 switch for the website. Must match the server's PLAN_V3 env var.
 * Set NEXT_PUBLIC_PLAN_V3=true when the new plan goes live.
 */
export const isPlanV3 = process.env.NEXT_PUBLIC_PLAN_V3 === 'true'
