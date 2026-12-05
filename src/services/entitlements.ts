// Plan & entitlement seam. There is no payment system in the MVP: everyone is
// on the free plan and limits are NOT enforced (ENFORCE_LIMITS = false),
// because capping a feature with no way to lift the cap only degrades the
// product. The seam exists so paid plans can be added later by swapping the
// `currentPlan` source (e.g. a signed license in storage) without touching UI.

export type PlanId = 'free' | 'pro';

export interface Entitlements {
  plan: PlanId;
  maxWorkspaces: number;
  sessionHistoryDays: number;
  sync: boolean;
  advancedRules: boolean;
}

export const PLANS: Record<PlanId, Entitlements> = {
  free: { plan: 'free', maxWorkspaces: 3, sessionHistoryDays: 30, sync: false, advancedRules: false },
  pro: { plan: 'pro', maxWorkspaces: Infinity, sessionHistoryDays: 365, sync: true, advancedRules: true },
};

export const ENFORCE_LIMITS = false;

export function currentEntitlements(): Entitlements {
  return PLANS.free;
}

export function canCreateWorkspace(existing: number, ent: Entitlements = currentEntitlements()): boolean {
  if (!ENFORCE_LIMITS) return true;
  return existing < ent.maxWorkspaces;
}
