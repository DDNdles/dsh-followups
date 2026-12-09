import type { Context } from '@deepseek-ai/cordis';
import { Remote, RemoteError, remoteErrorOf, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol';
import type { FollowUpsService, TurnRequest } from './service.js';

declare module '@deepseek-ai/dsh-typert-protocol/types' {
  interface RemoteErrorDetailsMap {
    'followups/unauthorized': { endpoint: string };
    'followups/invalid': { endpoint: string };
    'followups/error': { endpoint: string };
  }
}

type Payload = Record<string, unknown> | TurnRequest;

function turnInput(payload: Payload, endpoint: string): TurnRequest {
  const { sessionId, turn, seq, userText, assistantText } = payload as Record<string, unknown>;
  if (typeof sessionId !== 'string' || !sessionId || typeof turn !== 'number' || typeof seq !== 'number' || turn < 0 || seq < 0) {
    throw new RemoteError('followups/invalid', 'A sessionId, turn, and seq are required.', { endpoint });
  }
  return {
    sessionId,
    turn,
    seq,
    userText: typeof userText === 'string' ? userText : undefined,
    assistantText: typeof assistantText === 'string' ? assistantText : undefined,
  };
}

export class FollowUpsRpcService extends TypertRemoteService {
  constructor(ctx: Context, private readonly service: FollowUpsService) {
    super(ctx, 'dshFollowups');
  }

  private async invoke(endpoint: string, payload: Payload) {
    const peer = this.ctx.invocation?.peer;
    if ((peer?.principal?.kind && peer.principal.kind !== 'owner') || peer?.interactions === 'none') {
      throw new RemoteError('followups/unauthorized', 'Owner interaction permission is required.', { endpoint });
    }

    try {
      switch (endpoint) {
        case 'getForTurn':
          return await this.service.getForTurn(turnInput(payload, endpoint));
        case 'regenerate':
          return await this.service.regenerate(turnInput(payload, endpoint));
        default:
          throw new RemoteError('followups/invalid', `Unknown dshFollowups endpoint "${endpoint}".`, { endpoint });
      }
    } catch (error) {
      if (remoteErrorOf(error)) throw error;
      throw new RemoteError(
        'followups/error',
        error instanceof Error ? error.message : 'Follow-ups request failed.',
        { endpoint },
        { cause: error },
      );
    }
  }

  @Remote
  async call(endpoint: string, payload: Payload) {
    return this.invoke(endpoint, payload);
  }

  @Remote
  async getForTurn(payload: Payload) {
    return this.invoke('getForTurn', payload);
  }

  @Remote
  async regenerate(payload: Payload) {
    return this.invoke('regenerate', payload);
  }
}
