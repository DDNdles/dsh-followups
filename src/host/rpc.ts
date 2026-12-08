import type { Context } from '@deepseek-ai/cordis';
import { Remote, RemoteError, remoteErrorOf, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol';
import type { FollowUpsService, PreviewRequest, TurnRequest } from './service.js';
import { normalizeMode } from './settings.js';

declare module '@deepseek-ai/dsh-typert-protocol/types' {
  interface RemoteErrorDetailsMap {
    'followups/unauthorized': { endpoint: string };
    'followups/invalid': { endpoint: string };
    'followups/error': { endpoint: string };
  }
}

type Payload = Record<string, unknown>;
const OWNER_ENDPOINTS = new Set(['updateSettings', 'getForTurn', 'regenerate', 'preview', 'clearCache']);

function optionalText(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function contextInput(payload: Payload): Pick<PreviewRequest, 'userText' | 'assistantText' | 'uiLocale'> {
  return {
    userText: optionalText(payload.userText),
    assistantText: optionalText(payload.assistantText),
    uiLocale: optionalText(payload.uiLocale),
  };
}

function turnInput(payload: Payload, endpoint: string): TurnRequest {
  const { sessionId, turn, seq, force } = payload;
  if (typeof sessionId !== 'string' || !sessionId.trim() || sessionId !== sessionId.trim() || sessionId.length > 256
    || typeof turn !== 'number' || !Number.isSafeInteger(turn) || turn < 0
    || typeof seq !== 'number' || !Number.isSafeInteger(seq) || seq < 0
    || (force !== undefined && typeof force !== 'boolean')) {
    throw new RemoteError('followups/invalid', 'A sessionId and non-negative integer turn and seq are required.', { endpoint });
  }
  return { sessionId, turn, seq, force, ...contextInput(payload) };
}

export class FollowUpsRpcService extends TypertRemoteService {
  constructor(ctx: Context, private readonly service: FollowUpsService) {
    super(ctx, 'dshFollowups');
  }

  private async invoke(endpoint: string, payload: Payload, signal: AbortSignal) {
    if (typeof endpoint !== 'string' || endpoint.length > 64) {
      throw new RemoteError('followups/invalid', 'Expected a follow-ups endpoint name.', { endpoint: '' });
    }
    const invocation = this.ctx.invocation;
    const principalKind = invocation?.peer?.principal?.kind;
    const interactions = invocation?.peer?.interactions;
    if (OWNER_ENDPOINTS.has(endpoint) && ((principalKind !== undefined && principalKind !== 'owner')
      || (interactions !== undefined && interactions !== 'answer'))) {
      throw new RemoteError('followups/unauthorized', 'Only an owner connection with interaction permission may run this follow-ups action.', { endpoint });
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new RemoteError('followups/invalid', 'Expected an object payload.', { endpoint });
    }

    try {
      switch (endpoint) {
        case 'settings':
          return this.service.getSettings();
        case 'updateSettings':
          return await this.service.updateSettings(payload);
        case 'getForTurn':
          return await this.service.getForTurn(turnInput(payload, endpoint));
        case 'regenerate':
          return await this.service.regenerate(turnInput(payload, endpoint));
        case 'preview': {
          const mode = normalizeMode(payload.mode);
          if (payload.mode !== undefined && mode === undefined) {
            throw new RemoteError('followups/invalid', 'Invalid preview mode.', { endpoint });
          }
          return await this.service.preview({ ...contextInput(payload), mode }, signal);
        }
        case 'clearCache':
          return await this.service.clearCache();
        case 'status':
          return this.service.status();
        default:
          throw new RemoteError('followups/invalid', `Unknown dshFollowups endpoint "${endpoint}".`, { endpoint });
      }
    } catch (error) {
      if (remoteErrorOf(error)) throw error;
      if (error instanceof TypeError) throw new RemoteError('followups/invalid', error.message, { endpoint }, { cause: error });
      throw new RemoteError('followups/error', 'The follow-ups action could not be completed.', { endpoint }, { cause: error });
    }
  }

  @Remote
  async call(endpoint: string, payload: Payload, signal: AbortSignal) {
    return this.invoke(endpoint, payload, signal);
  }

  @Remote
  async settings(payload: Payload, signal: AbortSignal) {
    return this.invoke('settings', payload, signal);
  }

  @Remote
  async updateSettings(payload: Payload, signal: AbortSignal) {
    return this.invoke('updateSettings', payload, signal);
  }

  @Remote
  async getForTurn(payload: Payload, signal: AbortSignal) {
    return this.invoke('getForTurn', payload, signal);
  }

  @Remote
  async regenerate(payload: Payload, signal: AbortSignal) {
    return this.invoke('regenerate', payload, signal);
  }

  @Remote
  async preview(payload: Payload, signal: AbortSignal) {
    return this.invoke('preview', payload, signal);
  }

  @Remote
  async clearCache(payload: Payload, signal: AbortSignal) {
    return this.invoke('clearCache', payload, signal);
  }

  @Remote
  async status(payload: Payload, signal: AbortSignal) {
    return this.invoke('status', payload, signal);
  }
}
