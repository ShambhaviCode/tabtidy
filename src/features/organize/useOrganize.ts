import { useCallback, useRef, useState } from 'react';
import { getEnv } from '@/app/env';
import type { OrganizeReport, OrganizeScope } from '@/types';
import { approvePlan, type OrganizationPlan } from './plan';

export type OrganizePhase = 'idle' | 'planning' | 'preview' | 'applying' | 'done' | 'error';

export interface OrganizeState {
  phase: OrganizePhase;
  plan: OrganizationPlan | null;
  excludedGroups: Set<string>;
  excludedTabs: Set<number>;
  report: OrganizeReport | null;
  error: string | null;
}

const idle: OrganizeState = { phase: 'idle', plan: null, excludedGroups: new Set(), excludedTabs: new Set(), report: null, error: null };

/** Drives the signature "Tidy my tabs" flow: plan → (preview) → apply → undo. */
export function useOrganize() {
  const [state, setStateRaw] = useState<OrganizeState>(idle);
  const ref = useRef(state);
  const setState = useCallback((next: OrganizeState | ((s: OrganizeState) => OrganizeState)) => {
    ref.current = typeof next === 'function' ? next(ref.current) : next;
    setStateRaw(ref.current);
  }, []);

  const buildPreview = useCallback(async (scope: OrganizeScope) => {
    setState((s) => ({ ...s, phase: 'planning', error: null }));
    try {
      const plan = await getEnv().ops.local.plan(scope, getEnv().tabs.getSnapshot().currentWindowId ?? undefined);
      setState({ ...idle, phase: 'preview', plan });
      return plan;
    } catch (err) {
      setState({ ...idle, phase: 'error', error: message(err) });
      return null;
    }
  }, [setState]);

  const apply = useCallback(async (planOverride?: OrganizationPlan, collapse = false) => {
    const current = ref.current;
    const plan = planOverride ?? current.plan;
    if (!plan) return null;
    const groups = approvePlan(plan, current.excludedGroups, current.excludedTabs);
    setState((s) => ({ ...s, plan, phase: 'applying' }));
    try {
      const report = await getEnv().ops.apply(groups, collapse);
      setState((s) => ({ ...s, phase: 'done', report }));
      return report;
    } catch (err) {
      setState((s) => ({ ...s, phase: 'error', error: message(err) }));
      return null;
    }
  }, [setState]);

  /** One click: plan and apply immediately (still undoable, never closes tabs). */
  const tidyNow = useCallback(
    async (scope: OrganizeScope, collapse: boolean) => {
      setState({ ...idle, phase: 'planning' });
      try {
        const plan = await getEnv().ops.local.plan(scope, getEnv().tabs.getSnapshot().currentWindowId ?? undefined);
        setState({ ...idle, phase: 'applying', plan });
        const report = await getEnv().ops.apply(approvePlan(plan, new Set(), new Set()), collapse);
        setState({ ...idle, phase: 'done', plan, report });
        return report;
      } catch (err) {
        setState({ ...idle, phase: 'error', error: message(err) });
        return null;
      }
    },
    [setState],
  );

  const toggleGroup = useCallback((key: string) => {
    setState((s) => {
      const next = new Set(s.excludedGroups);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return { ...s, excludedGroups: next };
    });
  }, [setState]);

  const toggleTab = useCallback((tabId: number) => {
    setState((s) => {
      const next = new Set(s.excludedTabs);
      if (next.has(tabId)) next.delete(tabId);
      else next.add(tabId);
      return { ...s, excludedTabs: next };
    });
  }, [setState]);

  const reset = useCallback(() => setState(idle), [setState]);

  return { state, buildPreview, apply, tidyNow, toggleGroup, toggleTab, reset };
}

function message(err: unknown) {
  return err instanceof Error ? err.message : String(err);
}

export function approvedCount(s: OrganizeState): { tabs: number; groups: number } {
  if (!s.plan) return { tabs: 0, groups: 0 };
  const groups = approvePlan(s.plan, s.excludedGroups, s.excludedTabs);
  return { tabs: groups.reduce((n, g) => n + g.tabs.length, 0), groups: groups.length };
}
