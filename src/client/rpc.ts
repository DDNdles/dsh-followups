import type { FollowUpSettings } from '../core/types.js';
import type { FollowUpsResult, FollowUpsService, PreviewRequest, TurnRequest } from '../host/service.js';

interface Endpoints {
  settings: [Record<string, never>, FollowUpSettings];
  updateSettings: [Partial<FollowUpSettings>, FollowUpSettings];
  getForTurn: [TurnRequest, FollowUpsResult];
  regenerate: [TurnRequest, FollowUpsResult];
  preview: [PreviewRequest, FollowUpsResult];
  clearCache: [Record<string, never>, { cleared: number }];
  status: [Record<string, never>, ReturnType<FollowUpsService['status']>];
}

type Endpoint = keyof Endpoints;
type RemoteNamespace = Partial<Record<Endpoint, (payload: Endpoints[Endpoint][0], signal?: AbortSignal) => Promise<unknown>>>;
type Remote = { dshFollowups?: RemoteNamespace };

export interface RpcContext {
  get?(name: 'remote'): Remote | undefined;
  remote?: Remote;
  connection: {
    rpc: {
      call(path: string, method: string, input: { args: { endpoint: Endpoint; payload: Endpoints[Endpoint][0] } }, signal?: AbortSignal): Promise<unknown>;
    };
  };
}

export class RemoteCallError extends Error {
  constructor(readonly code: string, message: string, readonly details?: unknown) {
    super(message);
    this.name = 'RemoteCallError';
  }
}

export function unwrapRemote<T>(result: unknown): T {
  if (result && typeof result === 'object' && 'ok' in result) {
    const envelope = result as { ok: boolean; value?: T; error?: { code?: string; message?: string; details?: unknown } };
    if (envelope.ok) return envelope.value as T;
    const error = envelope.error;
    throw new RemoteCallError(error?.code ?? 'followups/error', error?.message ?? 'Follow-up request failed', error?.details);
  }
  return result as T;
}

function remoteNamespace(ctx: RpcContext): RemoteNamespace | undefined {
  try {
    return (ctx.get?.('remote') ?? ctx.remote)?.dshFollowups;
  } catch {
    return ctx.remote?.dshFollowups;
  }
}

export async function rpc<K extends Endpoint>(
  ctx: RpcContext,
  endpoint: K,
  payload: Endpoints[K][0],
  signal?: AbortSignal,
): Promise<Endpoints[K][1]> {
  const namespace = remoteNamespace(ctx);
  const method = namespace?.[endpoint];
  const response = typeof method === 'function'
    ? await method.call(namespace, payload, signal)
    : await ctx.connection.rpc.call('/api', 'dshFollowups/call', { args: { endpoint, payload } }, signal);
  return unwrapRemote<Endpoints[K][1]>(response);
}
