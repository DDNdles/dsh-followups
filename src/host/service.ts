import type { Context } from '@deepseek-ai/cordis';
import { BlockAssembler, type GenerateOptions, type LlmRuntime } from '@deepseek-ai/dsh-llm';
import type { SessionEvent, SessionId, SessionStore } from '@deepseek-ai/dsh-session';
import { generateHeuristicSuggestions } from '../core/heuristic.js';
import { detectConversationLanguage, languageFromLocale, type FollowUpLanguage } from '../core/language.js';
import { parseFollowUpSuggestions } from '../core/parser.js';
import { buildFollowUpPrompt, excerpt } from '../core/prompt.js';
import type { FollowUpContext, FollowUpMode, FollowUpSettings, FollowUpTurnRecord } from '../core/types.js';
import { FollowUpCache, MAX_CACHE_ENTRIES, turnKey, type TurnKey } from './cache.js';
import {
  assistantReply,
  briefContext,
  queryCompletedTurn,
  userPrompt,
  type CompletedTurn,
  type FollowUpsSession,
  type SessionQuery,
} from './session.js';
import { FollowUpSettingsStore } from './settings.js';

declare module '@deepseek-ai/dsh-llm/types' {
  interface LlmRequestPurposeMap {
    followups: true;
  }
}

export interface TurnRequest extends TurnKey {
  userText?: string;
  assistantText?: string;
  uiLocale?: string;
  force?: boolean;
}

export interface PreviewRequest {
  userText?: string;
  assistantText?: string;
  uiLocale?: string;
  mode?: FollowUpMode;
}

export interface FollowUpsResult {
  enabled: boolean;
  record: FollowUpTurnRecord | null;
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
  key: TurnKey;
  language: FollowUpLanguage;
  force: boolean;
  abort: AbortController;
  promise: Promise<FollowUpsResult>;
}

const GENERATION_SETTINGS = [
  'enabled', 'mode', 'count', 'languageMode', 'customProvider', 'customModel', 'customGuidance', 'timeoutMs',
] as const;

function enabled(settings: FollowUpSettings): boolean {
  return settings.enabled && settings.mode !== 'off';
}

function resolveLanguage(context: FollowUpContext, settings: FollowUpSettings, locale?: string): FollowUpLanguage {
  return settings.languageMode === 'ui' ? languageFromLocale(locale) : detectConversationLanguage(context, locale);
}

function mergeContext(input: TurnRequest | PreviewRequest, live?: CompletedTurn): FollowUpContext {
  return {
    userText: live?.context.userText || excerpt(input.userText, 1800),
    assistantText: live?.context.assistantText || excerpt(input.assistantText, 6000),
    earlierContext: live?.context.earlierContext,
  };
}

async function collectText(llm: Llm, request: GenerateOptions, signal: AbortSignal): Promise<string> {
  signal.throwIfAborted();
  const assembler = new BlockAssembler();
  let visibleChars = 0;
  for await (const chunk of llm.stream({ ...request, signal })) {
    signal.throwIfAborted();
    assembler.push(chunk);
    if (chunk.type === 'text-delta') visibleChars += chunk.text.length;
    if (visibleChars > 16_000) throw new Error('Follow-up model output exceeded the limit.');
  }
  const finish = assembler.finish;
  if (finish.kind === 'error' || finish.kind === 'aborted') {
    throw new Error(finish.failure?.message ?? `Follow-up model stream ${finish.kind}.`);
  }
  return assembler.blocks().flatMap((block) => block.type === 'text' ? [block.text] : []).join('\n');
}

async function streamWithTimeout(llm: Llm, request: GenerateOptions, timeoutMs: number, lifetime: AbortSignal): Promise<string> {
  const timeout = new AbortController();
  const signal = AbortSignal.any([lifetime, timeout.signal]);
  signal.throwIfAborted();
  const timer = setTimeout(() => timeout.abort(new Error('Follow-up model request timed out.')), timeoutMs);
  const cancelled = Promise.withResolvers<never>();
  const onAbort = () => cancelled.reject(signal.reason);
  signal.addEventListener('abort', onAbort, { once: true });
  try {
    return await Promise.race([cancelled.promise, collectText(llm, request, signal)]);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', onAbort);
  }
}

export class FollowUpsService {
  private readonly settings: FollowUpSettingsStore;
  private readonly cache: FollowUpCache;
  private readonly inFlight = new Map<string, InFlight>();
  private readonly warmups = new Map<string, NodeJS.Immediate>();
  private readonly previews = new Set<AbortController>();
  private readonly activeTurns = new Map<string, ActiveTurn>();
  private readonly completedTurns = new Map<string, CompletedTurn[]>();
  private disposed = false;

  constructor(private readonly ctx: HostContext, dataDir?: string) {
    this.settings = new FollowUpSettingsStore(dataDir);
    this.cache = new FollowUpCache(this.settings.dataDir);
  }

  getSettings(): FollowUpSettings {
    return this.settings.get();
  }

  async updateSettings(patch: Readonly<Record<string, unknown>>): Promise<FollowUpSettings> {
    const before = this.settings.get();
    const after = this.settings.update(patch);
    if (GENERATION_SETTINGS.some((key) => before[key] !== after[key])) {
      this.cancelAll();
      if (GENERATION_SETTINGS.some((key) => key !== 'enabled' && key !== 'timeoutMs' && before[key] !== after[key])) {
        await this.cache.clear().catch(() => this.warn('Could not reset the follow-up cache on disk.'));
      }
    }
    return after;
  }

  status() {
    const settings = this.settings.get();
    return { enabled: enabled(settings), settings, cacheEntries: this.cache.size, cacheLimit: MAX_CACHE_ENTRIES, inFlight: this.inFlight.size };
  }

  async clearCache(): Promise<{ cleared: number }> {
    this.cancelAll();
    return { cleared: await this.cache.clear() };
  }

  private warn(message: string): void {
    this.ctx.logger?.warn(`[dsh-followups] ${message}`);
  }

  private cancelSession(sessionId: string): void {
    const warmup = this.warmups.get(sessionId);
    if (warmup) clearImmediate(warmup);
    this.warmups.delete(sessionId);
    for (const [key, work] of this.inFlight) {
      if (work.key.sessionId !== sessionId) continue;
      this.inFlight.delete(key);
      work.abort.abort();
    }
  }

  private cancelAll(): void {
    for (const warmup of this.warmups.values()) clearImmediate(warmup);
    this.warmups.clear();
    for (const work of this.inFlight.values()) work.abort.abort();
    this.inFlight.clear();
    for (const abort of this.previews) abort.abort();
    this.previews.clear();
  }

  dispose(): void {
    this.disposed = true;
    this.cancelAll();
    this.activeTurns.clear();
    this.completedTurns.clear();
  }

  onSessionDisposed(session: FollowUpsSession): void {
    this.cancelSession(session.id);
    this.activeTurns.delete(session.id);
    this.completedTurns.delete(session.id);
  }

  onSessionEvent(session: FollowUpsSession, event: SessionEvent): void {
    if (this.disposed) return;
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

    if (!enabled(this.settings.get())) return;
    const key = { sessionId: session.id, turn: completed.turn, seq: completed.seq };
    const warmup = setImmediate(() => {
      this.warmups.delete(session.id);
      if (this.inFlight.has(turnKey(key))) return;
      void this.request(key, session, completed)
        .catch(() => this.warn('Could not prewarm follow-up suggestions.'));
    });
    this.warmups.set(session.id, warmup);
  }

  getForTurn(input: TurnRequest): Promise<FollowUpsResult> {
    return this.request(input);
  }

  regenerate(input: TurnRequest): Promise<FollowUpsResult> {
    return this.request({ ...input, force: true });
  }

  async refreshLatest(session: FollowUpsSession): Promise<FollowUpsResult> {
    if (this.disposed || !enabled(this.settings.get())) return { enabled: false, record: null };
    const completed = this.completedTurns.get(session.id)?.at(-1) ?? await this.readHistory(session.id);
    if (!completed) return { enabled: true, record: null };
    return this.request({ sessionId: session.id, turn: completed.turn, seq: completed.seq, force: true }, session, completed);
  }

  private liveSession(sessionId: string): FollowUpsSession | undefined {
    const sessions = this.ctx.get('sessions') as Pick<SessionStore, 'get'> | undefined;
    return sessions?.get?.(sessionId as SessionId);
  }

  private async readHistory(sessionId: string, turn?: number, signal?: AbortSignal) {
    try {
      const query = this.ctx.get('sessionQuery') as SessionQuery | undefined;
      return await queryCompletedTurn(query, sessionId, turn, signal);
    } catch {
      return undefined;
    }
  }

  private request(input: TurnRequest, session?: FollowUpsSession, completed?: CompletedTurn): Promise<FollowUpsResult> {
    const settings = this.settings.get();
    if (this.disposed || !enabled(settings)) return Promise.resolve({ enabled: false, record: null });
    const liveTurn = completed ?? this.completedTurns.get(input.sessionId)?.find(({ turn }) => turn === input.turn);
    const key = { sessionId: input.sessionId, turn: input.turn, seq: liveTurn?.seq ?? input.seq };
    const id = turnKey(key);
    const cached = this.cache.get(key, !liveTurn);
    const cachedCountMatches = cached?.suggestions.length === settings.count;
    const uiLanguageMatches = !input.uiLocale || cached?.language === languageFromLocale(input.uiLocale);
    const contextAvailable = liveTurn || input.userText || input.assistantText;
    if (!input.force && cachedCountMatches && (uiLanguageMatches || (settings.languageMode === 'auto' && !contextAvailable))) {
      return Promise.resolve({ enabled: true, record: cached });
    }

    const context = mergeContext(input, liveTurn);
    const language = resolveLanguage(context, settings, input.uiLocale || cached?.language);
    if (!input.force && cachedCountMatches && cached.language === language) {
      return Promise.resolve({ enabled: true, record: cached });
    }

    const running = this.inFlight.get(id);
    if (running && running.language === language && (!input.force || running.force)) return running.promise;
    running?.abort.abort();

    const abort = new AbortController();
    const previous = input.force ? cached ?? this.cache.get(input) : undefined;
    const avoid = previous?.suggestions.map(({ text }) => text) ?? [];
    const promise = Promise.resolve().then(async () => {
      const historical = !liveTurn && (!context.userText || !context.assistantText) && !abort.signal.aborted
        ? await this.readHistory(input.sessionId, input.turn, abort.signal)
        : undefined;
      const conversation = historical ? mergeContext(input, historical) : context;
      const outputLanguage = historical ? resolveLanguage(conversation, settings, input.uiLocale || cached?.language) : language;
      const live = session ?? this.liveSession(input.sessionId);
      const recordKey = historical ? { ...key, seq: historical.seq } : key;
      const record = await this.generate(recordKey, conversation, outputLanguage, settings, abort.signal, live, input.force, avoid);
      if (!abort.signal.aborted) await this.cache.set(record).catch(() => this.warn('Could not save follow-up suggestions to disk.'));
      if (this.disposed || !enabled(this.settings.get())) return { enabled: false, record: null };
      return { enabled: true, record };
    }).finally(() => {
      if (this.inFlight.get(id)?.abort === abort) this.inFlight.delete(id);
    });
    this.inFlight.set(id, { key, language, force: input.force === true, abort, promise });
    return promise;
  }

  async preview(input: PreviewRequest, signal?: AbortSignal): Promise<FollowUpsResult> {
    const settings = this.settings.get();
    if (input.mode !== undefined) Object.assign(settings, { mode: input.mode, enabled: input.mode !== 'off' });
    if (this.disposed || !enabled(settings)) return { enabled: false, record: null };
    const context = mergeContext(input);
    const language = resolveLanguage(context, settings, input.uiLocale);
    const abort = new AbortController();
    this.previews.add(abort);
    try {
      const lifetime = signal ? AbortSignal.any([signal, abort.signal]) : abort.signal;
      const record = await this.generate({ sessionId: 'preview', turn: 0, seq: 0 }, context, language, settings, lifetime);
      return { enabled: true, record };
    } finally {
      this.previews.delete(abort);
    }
  }

  private route(settings: FollowUpSettings, session?: FollowUpsSession): Route | undefined {
    if (settings.customProvider && settings.customModel) return { provider: settings.customProvider, model: settings.customModel };
    const active = session?.requestHeader?.()?.config;
    const agents = session && !active ? this.ctx.get('agents') as { get(id: SessionId): { options?: Partial<Route> } | undefined } | undefined : undefined;
    const current = active ?? (session && agents?.get(session.id)?.options);
    const defaults = this.ctx.get('agentDefaultModel') as { currentSelection(): Route } | undefined;
    const selected = current?.provider && current.model ? current : defaults?.currentSelection();
    const provider = settings.customProvider || selected?.provider;
    const model = settings.customModel || selected?.model;
    return provider && model ? { provider, model } : undefined;
  }

  private async generate(
    key: TurnKey,
    context: FollowUpContext,
    language: FollowUpLanguage,
    settings: FollowUpSettings,
    signal: AbortSignal,
    session?: FollowUpsSession,
    force = false,
    avoid: readonly string[] = [],
  ): Promise<FollowUpTurnRecord> {
    if (settings.mode === 'llm' && !signal.aborted) {
      try {
        const llm = this.ctx.get('llm') as Llm | undefined;
        const route = this.route(settings, session);
        if (llm && route) {
          const prompt = buildFollowUpPrompt({ ...context, language, count: settings.count, customGuidance: settings.customGuidance, avoid });
          const reply = await streamWithTimeout(llm, {
            ...route,
            ...prompt,
            temperature: force ? 0.65 : 0.4,
            maxTokens: 360,
            purpose: 'followups',
            ...(key.sessionId !== 'preview' ? { sessionId: key.sessionId as SessionId } : {}),
          }, settings.timeoutMs, signal);
          const parsed = parseFollowUpSuggestions(reply, context, language, settings.count, avoid);
          return { ...key, ...parsed, language, generatedAt: Date.now(), ...(parsed.source !== 'heuristic' ? { model: route.model } : {}) };
        }
      } catch {
        // The local generator also handles provider errors and adapters that ignore cancellation.
      }
    }

    const suggestions = generateHeuristicSuggestions(context, language, settings.count, avoid);
    return { ...key, suggestions, source: 'heuristic', language, generatedAt: Date.now() };
  }
}
