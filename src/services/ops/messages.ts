import type { OrganizeReport, RestoreReport, UndoReport } from '@/types';
import type { PlannedGroup } from '@/features/organize/plan';
import type { Operations } from './operations';

/**
 * Long-running or state-changing operations run in the background service
 * worker so closing the popup mid-way can't leave things half done.
 */
export type OpsRequest =
  | { type: 'tt/apply'; groups: PlannedGroup[]; collapse: boolean }
  | { type: 'tt/undo'; undoId: string }
  | { type: 'tt/restoreSession'; sessionId: string; newWindow: boolean }
  | { type: 'tt/openWorkspace'; workspaceId: string };

export type OpsResponse<T = unknown> = { ok: true; data: T } | { ok: false; error: string };

export interface ResultMap {
  'tt/apply': OrganizeReport;
  'tt/undo': UndoReport;
  'tt/restoreSession': RestoreReport;
  'tt/openWorkspace': RestoreReport & { focusedExisting: boolean };
}

export function isOpsRequest(x: unknown): x is OpsRequest {
  if (!x || typeof x !== 'object') return false;
  const t = (x as { type?: unknown }).type;
  return t === 'tt/apply' || t === 'tt/undo' || t === 'tt/restoreSession' || t === 'tt/openWorkspace';
}

export async function handleOpsRequest(ops: Operations, req: OpsRequest): Promise<unknown> {
  switch (req.type) {
    case 'tt/apply':
      if (!Array.isArray(req.groups)) throw new Error('Invalid request');
      return ops.applyPlan(req.groups, { collapse: !!req.collapse });
    case 'tt/undo':
      return ops.undo(String(req.undoId));
    case 'tt/restoreSession':
      return ops.restoreSession(String(req.sessionId), { newWindow: req.newWindow !== false });
    case 'tt/openWorkspace':
      return ops.openWorkspace(String(req.workspaceId));
  }
}

/** UI-facing facade: routes heavy operations to the worker in the extension, runs them in-page in the demo. */
export class OpsClient {
  constructor(
    readonly local: Operations,
    private remote: boolean,
  ) {}

  private async call<K extends OpsRequest['type']>(req: Extract<OpsRequest, { type: K }>): Promise<ResultMap[K]> {
    if (!this.remote) return (await handleOpsRequest(this.local, req)) as ResultMap[K];
    const res = (await chrome.runtime.sendMessage(req)) as OpsResponse<ResultMap[K]> | undefined;
    if (!res) throw new Error('TabTidy’s background worker didn’t respond. Try again.');
    if (!res.ok) throw new Error(res.error);
    return res.data;
  }

  apply(groups: PlannedGroup[], collapse: boolean) {
    return this.call({ type: 'tt/apply', groups, collapse });
  }
  undo(undoId: string) {
    return this.call({ type: 'tt/undo', undoId });
  }
  restoreSession(sessionId: string, newWindow = true) {
    return this.call({ type: 'tt/restoreSession', sessionId, newWindow });
  }
  openWorkspace(workspaceId: string) {
    return this.call({ type: 'tt/openWorkspace', workspaceId });
  }
}
