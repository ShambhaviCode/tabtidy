// TabTidy background service worker (MV3, module).
//
// Responsibilities:
// - run long/state-changing operations requested by extension pages
// - keep a debounced snapshot of open windows for restart recovery
// - on browser start, preserve last session and resume interrupted restores
// - keyboard command to open the workspace page
//
// No network requests are made from here (or anywhere in TabTidy).

import { createChromeBrowser } from '@/services/browser/chromeBrowser';
import { createChromeStore } from '@/services/persistence/storage';
import { Repository } from '@/services/persistence/repository';
import { Operations } from '@/services/ops/operations';
import { handleOpsRequest, isOpsRequest, type OpsResponse } from '@/services/ops/messages';

const browser = createChromeBrowser();
const repo = new Repository(createChromeStore('local'));
const ops = new Operations(browser, repo);

const ready = repo.init().catch((err) => console.error('[TabTidy] migration failed', err));

// ---- messages from our own pages only ----
chrome.runtime.onMessage.addListener((msg: unknown, sender, sendResponse: (r: OpsResponse) => void) => {
  if (sender.id !== chrome.runtime.id || !isOpsRequest(msg)) return false;
  (async () => {
    await ready;
    try {
      const data = await handleOpsRequest(ops, msg);
      sendResponse({ ok: true, data });
    } catch (err) {
      sendResponse({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  })();
  return true; // async response
});

// ---- restart recovery ----
//
// chrome.storage.session is cleared whenever the browser restarts (and when the
// extension is reloaded or updated). So "no session flag" means a new browser
// session: before overwriting anything, move the last auto-snapshot into the
// saved sessions list. onStartup isn't relied on alone because it doesn't fire
// in every launch mode.

let startup: Promise<void> | null = null;
function ensureStartupHandled(): Promise<void> {
  startup ??= (async () => {
    await ready;
    const flag = await chrome.storage.session.get('tt.startupHandled').catch(() => ({}) as Record<string, unknown>);
    if (flag['tt.startupHandled']) return;
    await chrome.storage.session.set({ 'tt.startupHandled': true }).catch(() => undefined);
    const settings = await repo.settings();
    if (settings.autoSnapshots) {
      const saved = await ops.preserveSnapshotAfterRestart().catch((err) => console.warn('[TabTidy] preserve failed', err));
      if (saved) console.info('[TabTidy] kept previous session', saved.name);
    }
    // Tab group ids don't survive a restart.
    await repo.clearOwnedGroups();
    const resumed = await ops.resumeInterruptedRestore().catch(() => null);
    if (resumed) console.info('[TabTidy] resumed interrupted restore', resumed);
  })();
  return startup;
}

let snapshotTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleSnapshot() {
  if (snapshotTimer) clearTimeout(snapshotTimer);
  snapshotTimer = setTimeout(async () => {
    snapshotTimer = null;
    await ensureStartupHandled();
    const settings = await repo.settings();
    if (!settings.autoSnapshots) return;
    await ops.writeAutoSnapshot().catch((err) => console.warn('[TabTidy] snapshot failed', err));
  }, 2500);
}

chrome.tabs.onCreated.addListener(scheduleSnapshot);
chrome.tabs.onRemoved.addListener(scheduleSnapshot);
chrome.tabs.onMoved.addListener(scheduleSnapshot);
chrome.tabs.onAttached.addListener(scheduleSnapshot);
chrome.tabGroups.onUpdated.addListener(scheduleSnapshot);
chrome.tabs.onUpdated.addListener((_id, info) => {
  if (info.url || info.title || info.pinned !== undefined || info.groupId !== undefined) scheduleSnapshot();
});

chrome.runtime.onStartup.addListener(() => void ensureStartupHandled());
chrome.runtime.onInstalled.addListener((details) => {
  void ensureStartupHandled();
  if (details.reason === 'install') void browser.openWorkspacePage('welcome');
});
void ensureStartupHandled();

chrome.commands?.onCommand.addListener((command) => {
  if (command === 'open-workspace') void browser.openWorkspacePage();
});
