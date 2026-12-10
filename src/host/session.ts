import type { Session, SessionEvent, SessionId } from '@deepseek-ai/dsh-session';
import { excerpt } from '../core/prompt.js';
import type { FollowUpContext } from '../core/types.js';

export type FollowUpsSession = Pick<Session, 'id'> & Partial<Pick<Session, 'header' | 'requestHeader'>>;

export function isSubagentSession(session: FollowUpsSession): boolean {
  return session.header?.origin === 'subagent' || (session.header?.delegationDepth ?? 0) > 0;
}

export interface CompletedTurn {
  turn: number;
  seq: number;
  context: FollowUpContext;
}

export interface SessionQuery {
  read(id: SessionId, options: { projectionMode: 'none'; signal?: AbortSignal }): Promise<{
    events: readonly SessionEvent[];
    [Symbol.dispose](): void;
  }>;
}

type EndEvent = SessionEvent<'turn/end'>;

function visibleText(blocks: readonly { type: string; text?: string }[], limit: number): string {
  const parts: string[] = [];
  let remaining = limit;
  for (const block of blocks) {
    if (block.type !== 'text' || typeof block.text !== 'string' || !block.text.trim()) continue;
    const part = excerpt(block.text, remaining);
    parts.push(part);
    remaining -= part.length + 1;
    if (remaining < 8) break;
  }
  return parts.join('\n');
}

export function userPrompt(event: SessionEvent<'user/message'>): string {
  const kind: string | undefined = event.data.source?.kind;
  if (event.surfaceOp !== 'append' || (kind && kind !== 'user' && kind !== 'user-question-reply')) return '';
  return visibleText(event.data.content, 1800);
}

export function assistantReply(event: SessionEvent<'assistant/message'>): string {
  if (event.data.interrupted || event.surfaceOp !== 'append') return '';
  return visibleText(event.data.message.content, 6000);
}

export function briefContext(context: FollowUpContext): NonNullable<FollowUpContext['earlierContext']> {
  return [
    ...(context.userText ? [{ role: 'user' as const, text: excerpt(context.userText, 180) }] : []),
    ...(context.assistantText ? [{ role: 'assistant' as const, text: excerpt(context.assistantText, 220) }] : []),
  ];
}

function readTurn(events: readonly SessionEvent[], at: number, end: EndEvent) {
  let userText = '';
  let assistantText = '';
  let from = at - 1;
  for (; from >= 0; from--) {
    const event = events[from];
    if (event.type === 'turn/start' || event.type === 'turn/end') break;
    if (!userText && event.type === 'user/message') userText = userPrompt(event);
    if (!assistantText && event.type === 'assistant/message' && event.data.turn === end.data.turn) {
      assistantText = assistantReply(event);
    }
  }
  return { from, context: { userText, assistantText } };
}

function findTurn(events: readonly SessionEvent[], turn?: number): CompletedTurn | undefined {
  for (let index = events.length - 1; index >= 0; index--) {
    const event = events[index];
    if (event.type !== 'turn/end' || (turn !== undefined && event.data.turn !== turn)) continue;
    if (event.data.reason.kind !== 'completed') {
      if (turn !== undefined) return undefined;
      continue;
    }
    const { from, context } = readTurn(events, index, event);
    if (!context.assistantText) {
      if (turn !== undefined) return undefined;
      continue;
    }
    const earlierContext: NonNullable<FollowUpContext['earlierContext']>[number][] = [];
    for (let before = from - 1; before >= 0; before--) {
      const previous = events[before];
      if (previous.type !== 'turn/end' || previous.data.reason.kind !== 'completed') continue;
      earlierContext.push(...briefContext(readTurn(events, before, previous).context));
      break;
    }
    return { turn: event.data.turn, seq: event.seq, context: { ...context, earlierContext } };
  }
  return undefined;
}

export async function queryCompletedTurn(query: SessionQuery | undefined, id: string, turn?: number, signal?: AbortSignal) {
  if (typeof query?.read !== 'function') return undefined;
  const observation = await query.read(id as SessionId, { projectionMode: 'none', signal });
  try {
    signal?.throwIfAborted();
    return findTurn(observation.events, turn);
  } finally {
    observation[Symbol.dispose]();
  }
}
