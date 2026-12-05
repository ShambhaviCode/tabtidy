import type { BrowserApi } from '@/services/browser/types';
import { createChromeBrowser, isExtensionContext } from '@/services/browser/chromeBrowser';
import { createFakeBrowser } from '@/services/browser/fakeBrowser';
import { demoSeed } from '@/services/browser/demoData';
import { createChromeStore, createMemoryStore } from '@/services/persistence/storage';
import { Repository } from '@/services/persistence/repository';
import { Operations } from '@/services/ops/operations';
import { OpsClient } from '@/services/ops/messages';
import { TabStore } from '@/features/tabs/tabStore';

export interface Env {
  mode: 'extension' | 'demo';
  browser: BrowserApi;
  repo: Repository;
  ops: OpsClient;
  tabs: TabStore;
  ready: Promise<void>;
}

let env: Env | null = null;

/**
 * Wire the app for its context. Inside the extension everything is real.
 * Opened as a plain web page (dev server, landing page demo), the same UI runs
 * against an in-memory browser with sample tabs. Nothing is persisted there.
 */
export function getEnv(): Env {
  if (env) return env;
  const extension = isExtensionContext();
  const browser = extension ? createChromeBrowser() : createFakeBrowser(demoSeed());
  const repo = new Repository(extension ? createChromeStore('local') : createMemoryStore(demoStorage()));
  const operations = new Operations(browser, repo);
  const ops = new OpsClient(operations, extension);
  // `?window=<id>` pins the popup to a window when it's opened as a page (development, tests).
  const override = Number(new URLSearchParams(globalThis.location?.search ?? '').get('window'));
  const tabs = new TabStore(browser, Number.isInteger(override) && override > 0 ? { windowOverride: override } : {});
  const ready = (async () => {
    await repo.init();
    await tabs.start();
  })();
  env = { mode: extension ? 'extension' : 'demo', browser, repo, ops, tabs, ready };
  return env;
}

function demoStorage(): Record<string, unknown> {
  const now = Date.now();
  const day = 86_400_000;
  return {
    'tt.schemaVersion': 2,
    'tt.workspaces': [
      {
        id: 'ws_demo_capstone', name: 'Capstone project', accent: 'coral', order: 0, groups: [], createdAt: now - 9 * day, updatedAt: now - day, lastOpenedAt: now - 3_600_000,
        tabs: [
          { url: 'https://github.com/ShambhaviCode/capstone', title: 'ShambhaviCode/capstone', pinned: false },
          { url: 'https://linear.app/capstone', title: 'Capstone — Linear', pinned: false },
          { url: 'https://www.figma.com/design/k2Lp/capstone-ui', title: 'Capstone UI — Figma', pinned: false },
          { url: 'https://docs.google.com/document/d/1x9Fq/edit', title: 'Capstone Report — Draft 3', pinned: false },
          { url: 'https://react.dev/reference/react', title: 'React Reference', pinned: false },
        ],
      },
      {
        id: 'ws_demo_ds', name: 'Distributed systems', accent: 'lavender', order: 1, groups: [], createdAt: now - 20 * day, updatedAt: now - 2 * day, lastOpenedAt: now - 2 * day,
        tabs: [
          { url: 'https://nptel.ac.in/courses/106105171', title: 'NPTEL Distributed Systems', pinned: false },
          { url: 'https://www.coursera.org/learn/cloud-computing', title: 'Cloud Computing Concepts | Coursera', pinned: false },
          { url: 'https://arxiv.org/abs/2310.06825', title: 'CRDTs: An Overview', pinned: false },
        ],
      },
      {
        id: 'ws_demo_goa', name: 'Goa trip', accent: 'mint', order: 2, groups: [], createdAt: now - 4 * day, updatedAt: now - 4 * day, lastOpenedAt: now - 4 * day,
        tabs: [
          { url: 'https://www.makemytrip.com/hotels/goa-hotels.html', title: 'Hotels in Goa', pinned: false },
          { url: 'https://www.goibibo.com/flights/', title: 'Flights', pinned: false },
        ],
      },
    ],
    'tt.sessions': [
      {
        id: 'ses_demo_1', name: 'Before restart, Dec 5, 11:42 PM', source: 'before-restart', createdAt: now - day, updatedAt: now - day,
        windows: [{ groups: [], tabs: [
          { url: 'https://github.com/ShambhaviCode/capstone/pull/39', title: 'Refactor storage layer · PR #39', pinned: false },
          { url: 'https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API', title: 'Web Workers API - MDN', pinned: false },
          { url: 'https://www.youtube.com/watch?v=8aGhZQkoFbQ', title: 'What the heck is the event loop anyway?', pinned: false },
        ] }],
      },
      {
        id: 'ses_demo_2', name: 'Exam prep — networks', source: 'manual', createdAt: now - 6 * day, updatedAt: now - 6 * day,
        windows: [{ groups: [], tabs: [
          { url: 'https://www.geeksforgeeks.org/tcp-ip-model/', title: 'TCP/IP Model - GeeksforGeeks', pinned: false },
          { url: 'https://www.khanacademy.org/computing/computers-and-internet', title: 'Computers and the Internet | Khan Academy', pinned: false },
        ] }],
      },
    ],
  };
}
