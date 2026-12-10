import type { Context } from '@deepseek-ai/cordis';
import { BlockAssembler, type GenerateOptions, type LlmRuntime } from '@deepseek-ai/dsh-llm';
import type { SessionEvent, SessionId, SessionStore } from '@deepseek-ai/dsh-session';
import { parseFollowUpSuggestions } from '../core/parser.js';
import { buildFollowUpPrompt, excerpt } from '../core/prompt.js';
import type { FollowUpContext, FollowUpTurnRecord } from '../core/types.js';
import { FollowUpCache, turnKey, type TurnKey } from './cache.js';
import {
  assistantReply,
  briefContext,
  isSubagentSession,
  queryCompletedTurn,
  userPrompt,
  type CompletedTurn,
  type FollowUpsSession,
  type SessionQuery,
} from './session.js';

declare module '@deepseek-ai/dsh-llm/types' {
  interface LlmRequestPurposeMap {
    followups: true;
  }
}

export const TIMEOUT_MS = 12_000;

export interface TurnRequest extends TurnKey {
  userText?: string;
  assistantText?: string;
  force?: boolean;
}

interface ActiveTurn {
  turn: number;
  userText?: string;
  assistantText: string;
}

type HostContext = Pick<Context, 'get'> & { logger?: Pick<Context['logger'], 'warn'> };
type Llm = Pick<LlmRuntime, 'stream'>;
type Route = { provider: string; model: string };

interface InFlight {
  sessionId: string;
  force: boolean;
  abort: AbortController;
  promise: Promise<FollowUpTurnRecord>;
}

function mergeContext(input: TurnRequest, live?: CompletedTurn): FollowUpContext {
  return {
    userText: live?.context.userText || excerpt(input.userText, 1800),
    assistantText: live?.context.assistantText || excerpt(input.assistantText, 6000),
    earlierContext: live?.context.earlierContext,
  };
}

async function streamReply(llm: Llm, request: GenerateOptions, lifetime: AbortSignal): Promise<string> {
  const timeout = new AbortController();
  const signal = AbortSignal.any([lifetime, timeout.signal]);
  const timer = setTimeout(() => timeout.abort(new Error('Follow-up model request timed out.')), TIMEOUT_MS);
  try {
    const assembler = new BlockAssembler();
    for await (const chunk of llm.stream({ ...request, signal })) {
      signal.throwIfAborted();
      assembler.push(chunk);
    }
    const finish = assembler.finish;
    if (finish.kind === 'error' || finish.kind === 'aborted') {
      throw new Error(finish.failure?.message ?? `Follow-up model stream ${finish.kind}.`);
    }
    return assembler.blocks().flatMap((block) => block.type === 'text' ? [block.text] : []).join('\n');
  } finally {
    clearTimeout(timer);
  }
}

export class FollowUpsService {
  private readonly cache: FollowUpCache;
  private readonly inFlight = new Map<string, InFlight>();
  private readonly warmups = new Map<string, NodeJS.Immediate>();
  private readonly activeTurns = new Map<string, ActiveTurn>();
  private readonly completedTurns = new Map<string, CompletedTurn[]>();
  private disposed = false;

  constructor(private readonly ctx: HostContext, dataDir?: string) {
    this.cache = new FollowUpCache(dataDir);
  }

  private warn(message: string): void {
    this.ctx.logger?.warn(`[dsh-followups] ${message}`);
  }

  private cancelSession(sessionId: string): void {
    const warmup = this.warmups.get(sessionId);
    if (warmup) clearImmediate(warmup);
    this.warmups.delete(sessionId);
    for (const [key, work] of this.inFlight) {
      if (work.sessionId !== sessionId) continue;
      this.inFlight.delete(key);
      work.abort.abort();
    }
  }

  dispose(): void {
    this.disposed = true;
    for (const warmup of this.warmups.values()) clearImmediate(warmup);
    this.warmups.clear();
    for (const work of this.inFlight.values()) work.abort.abort();
    this.inFlight.clear();
    this.activeTurns.clear();
    this.completedTurns.clear();
  }

  onSessionDisposed(session: FollowUpsSession): void {
    this.cancelSession(session.id);
    this.activeTurns.delete(session.id);
    this.completedTurns.delete(session.id);
  }

  onSessionEvent(session: FollowUpsSession, event: SessionEvent): void {
    if (this.disposed || isSubagentSession(session)) return;
    if (event.type === 'turn/start') {
      this.cancelSession(session.id);
      this.activeTurns.set(session.id, { turn: event.data.turn, assistantText: '' });
      return;
    }
    const active = this.activeTurns.get(session.id);
    if (!active) return;
    if (event.type === 'user/message') {
      const text = userPrompt(event);
      if (text) active.userText = text;
      return;
    }
    if (event.type === 'assistant/message') {
      if (active.turn === event.data.turn) active.assistantText = assistantReply(event) || active.assistantText;
      return;
    }
    if (event.type !== 'turn/end') return;
    this.activeTurns.delete(session.id);
    if (event.data.reason.kind !== 'completed' || active.turn !== event.data.turn || !active.assistantText) return;

    const recent = (this.completedTurns.get(session.id) ?? []).filter(({ turn }) => turn !== active.turn);
    const completed: CompletedTurn = {
      turn: event.data.turn,
      seq: event.seq,
      context: {
        userText: active.userText,
        assistantText: active.assistantText,
        earlierContext: recent.flatMap(({ context }) => briefContext(context)),
      },
    };
    this.completedTurns.set(session.id, [...recent, completed].slice(-2));

    const key = { sessionId: session.id, turn: completed.turn, seq: completed.seq };
    const warmup = setImmediate(() => {
      this.warmups.delete(session.id);
      if (this.inFlight.has(turnKey(key))) return;
      void this.request(key, session, completed)
        .catch(() => this.warn('Failed to prewarm follow-up suggestions.'));
    });
    this.warmups.set(session.id, warmup);
  }

  getForTurn(input: TurnRequest): Promise<FollowUpTurnRecord> {
    return this.request(input);
  }

  regenerate(input: TurnRequest): Promise<FollowUpTurnRecord> {
    return this.request({ ...input, force: true });
  }

  private liveSession(sessionId: string): FollowUpsSession | undefined {
    const sessions = this.ctx.get('sessions') as Pick<SessionStore, 'get'> | undefined;
    return sessions?.get?.(sessionId as SessionId);
  }

  private route(session?: FollowUpsSession): Route {
    const active = session?.requestHeader?.()?.config;
    const agents = session && !active
      ? this.ctx.get('agents') as { get(id: SessionId): { options?: Partial<Route> } | undefined } | undefined
      : undefined;
    const current = active ?? (session && agents?.get(session.id)?.options);
    const defaults = this.ctx.get('agentDefaultModel') as { currentSelection(): Route } | undefined;
    const selected = current?.provider && current.model ? current : defaults?.currentSelection();
    if (!selected?.provider || !selected.model) {
      throw new Error('No model route is available for follow-up suggestions.');
    }
    return { provider: selected.provider, model: selected.model };
  }

  private request(input: TurnRequest, session?: FollowUpsSession, completed?: CompletedTurn): Promise<FollowUpTurnRecord> {
    if (this.disposed) return Promise.reject(new Error('Follow-ups service has been disposed.'));
    const liveTurn = completed ?? this.completedTurns.get(input.sessionId)?.find(({ turn }) => turn === input.turn);
    const key = { sessionId: input.sessionId, turn: input.turn, seq: liveTurn?.seq ?? input.seq };
    const id = turnKey(key);
    const cached = this.cache.get(key, !liveTurn);
    if (!input.force && cached) return Promise.resolve(cached);

    const running = this.inFlight.get(id);
    if (running && (!input.force || running.force)) return running.promise;
    running?.abort.abort();

    const abort = new AbortController();
    const avoid = input.force ? (cached ?? this.cache.get(input))?.suggestions.map(({ text }) => text) ?? [] : [];
    const context = mergeContext(input, liveTurn);

    const promise = Promise.resolve().then(async () => {
      const query = this.ctx.get('sessionQuery') as SessionQuery | undefined;
      const historical = !liveTurn && (!context.userText || !context.assistantText) && !abort.signal.aborted
        ? await queryCompletedTurn(query, input.sessionId, input.turn, abort.signal)
        : undefined;
      const conversation = historical ? mergeContext(input, historical) : context;
      const live = session ?? this.liveSession(input.sessionId);
      const recordKey = historical ? { ...key, seq: historical.seq } : key;
      const llm = this.ctx.get('llm') as Llm | undefined;
      if (!llm?.stream) throw new Error('LLM runtime is unavailable.');
      const route = this.route(live);
      const prompt = buildFollowUpPrompt({ ...conversation, avoid });
      const reply = await streamReply(llm, {
        ...route,
        ...prompt,
        temperature: input.force ? 0.65 : 0.4,
        maxTokens: 360,
        purpose: 'followups',
        sessionId: recordKey.sessionId as SessionId,
      }, abort.signal);
      const suggestions = parseFollowUpSuggestions(reply, avoid);
      const record: FollowUpTurnRecord = {
        ...recordKey,
        suggestions,
        generatedAt: Date.now(),
        model: route.model,
      };
      if (!abort.signal.aborted) {
        await this.cache.set(record).catch(() => this.warn('Could not save follow-up cache to disk.'));
      }
      return record;
    }).finally(() => {
      if (this.inFlight.get(id)?.abort === abort) this.inFlight.delete(id);
    });

    this.inFlight.set(id, { sessionId: key.sessionId, force: input.force === true, abort, promise });
    return promise;
  }
}
