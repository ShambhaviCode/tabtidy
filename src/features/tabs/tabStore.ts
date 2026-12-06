import type { GroupInfo, TabInfo, WindowInfo } from '@/types';
import type { BrowserApi, BrowserEvent } from '@/services/browser/types';
import { diffStates, emptyState, orderedTabs, reduceEvents, stateFrom, type TabState } from './tabState';

export interface TabSnapshot {
  status: 'loading' | 'ready' | 'error';
  error?: string;
  tabs: TabInfo[];
  groups: GroupInfo[];
  windows: WindowInfo[];
  currentWindowId: number | null;
  focusedWindowId: number | null;
  lastUpdated: number;
  version: number;
}

const LOADING: TabSnapshot = { status: 'loading', tabs: [], groups: [], windows: [], currentWindowId: null, focusedWindowId: null, lastUpdated: 0, version: 0 };

/**
 * The single authoritative tab-state manager for a page.
 *
 * - Loads once, then applies browser events incrementally in batches
 *   (one state copy per animation frame, not per event).
 * - Reconciles against the real browser when an event references something
 *   unknown, after bursts of activity, and when the page regains visibility.
 */
export class TabStore {
  private state: TabState = emptyState();
  private snapshot: TabSnapshot = LOADING;
  private listeners = new Set<() => void>();
  private queue: BrowserEvent[] = [];
  private flushScheduled = false;
  private reconcileTimer: ReturnType<typeof setTimeout> | null = null;
  private unsubscribe: (() => void) | null = null;
  private currentWindowId: number | null = null;
  private version = 0;
  reconcileCount = 0;
  lastReconcileDiffs = 0;

  constructor(
    private browser: BrowserApi,
    private opts: { reconcileDelayMs?: number; schedule?: (fn: () => void) => void; windowOverride?: number } = {},
  ) {}

  getSnapshot = (): TabSnapshot => this.snapshot;

  subscribe = (cb: () => void): (() => void) => {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  };

  async start(): Promise<void> {
    if (this.unsubscribe) return;
    // Subscribe first so nothing that happens during the initial query is lost;
    // events received before load are discarded by the full load that follows.
    this.unsubscribe = this.browser.subscribe((e) => this.enqueue(e));
    try {
      await this.load();
      // Catch anything that changed while the initial query was in flight.
      this.scheduleReconcile(800);
    } catch (err) {
      this.snapshot = { ...LOADING, status: 'error', error: err instanceof Error ? err.message : String(err) };
      this.emit();
    }
  }

  stop(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
    if (this.reconcileTimer) clearTimeout(this.reconcileTimer);
  }

  async load(): Promise<void> {
    const [tabs, groups, windows, current] = await Promise.all([
      this.browser.queryTabs(),
      this.browser.queryGroups(),
      this.browser.queryWindows(),
      this.browser.getCurrentWindowId(),
    ]);
    this.queue = [];
    this.currentWindowId = this.opts.windowOverride ?? current;
    this.state = stateFrom(tabs, groups, windows);
    if (this.state.focusedWindowId === null) this.state.focusedWindowId = current;
    this.publish();
  }

  /** Point "current window" at another window (used by the demo's mini browser). */
  setCurrentWindow(windowId: number): void {
    if (this.currentWindowId === windowId) return;
    this.currentWindowId = windowId;
    this.publish();
  }

  /** Compare with the browser and replace our state if it drifted. Returns the number of differences. */
  async reconcile(): Promise<number> {
    const [tabs, groups, windows] = await Promise.all([this.browser.queryTabs(), this.browser.queryGroups(), this.browser.queryWindows()]);
    // Apply anything queued first so we compare like with like.
    this.flush();
    const truth = stateFrom(tabs, groups, windows);
    truth.focusedWindowId = this.state.focusedWindowId ?? truth.focusedWindowId;
    const diffs = diffStates(this.state, truth);
    this.reconcileCount++;
    this.lastReconcileDiffs = diffs;
    if (diffs > 0 || windows.length !== this.state.windows.size) {
      this.state = truth;
      this.publish();
    }
    return diffs;
  }

  scheduleReconcile(delay = this.opts.reconcileDelayMs ?? 1500): void {
    if (this.reconcileTimer) clearTimeout(this.reconcileTimer);
    this.reconcileTimer = setTimeout(() => {
      this.reconcileTimer = null;
      void this.reconcile().catch(() => undefined);
    }, delay);
  }

  private enqueue(e: BrowserEvent): void {
    if (this.snapshot.status === 'loading') return; // initial load will include it
    this.queue.push(e);
    if (!this.flushScheduled) {
      this.flushScheduled = true;
      const schedule = this.opts.schedule ?? defaultSchedule;
      schedule(() => this.flush());
    }
  }

  /** Apply queued events now. Exposed for tests. */
  flush(): void {
    this.flushScheduled = false;
    if (!this.queue.length) return;
    const events = this.queue;
    this.queue = [];
    const r = reduceEvents(this.state, events);
    this.state = r.state;
    if (r.changed) this.publish();
    // Always settle against the real browser after a burst; sooner if we saw something unknown.
    this.scheduleReconcile(r.needsReconcile ? 150 : undefined);
  }

  private publish(): void {
    this.version++;
    this.snapshot = {
      status: 'ready',
      tabs: orderedTabs(this.state),
      groups: [...this.state.groups.values()],
      windows: [...this.state.windows.values()],
      currentWindowId: this.currentWindowId,
      focusedWindowId: this.state.focusedWindowId,
      lastUpdated: Date.now(),
      version: this.version,
    };
    this.emit();
  }

  private emit(): void {
    for (const l of this.listeners) l();
  }
}

function defaultSchedule(fn: () => void): void {
  if (typeof requestAnimationFrame === 'function' && typeof document !== 'undefined' && document.visibilityState === 'visible') requestAnimationFrame(fn);
  else setTimeout(fn, 16);
}
