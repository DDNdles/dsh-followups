import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setImmediate as nextTick } from 'node:timers/promises';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { Context } from '@deepseek-ai/cordis';
import { TypertGatewayService } from '@deepseek-ai/dsh-api-gateway';
import { MessageId, type GenerateOptions, type StreamChunk } from '@deepseek-ai/dsh-llm';
import { Session, SessionId, SessionStore, type TurnEndReason } from '@deepseek-ai/dsh-session';
import type { PeerScope } from '@deepseek-ai/dsh-typert-protocol';
import { TypertRegistry } from '@deepseek-ai/dsh-typert-registry';
import type { FollowUpTurnRecord } from '../src/core/types.js';
import { FollowUpCache, MAX_CACHE_ENTRIES, type TurnKey } from '../src/host/cache.js';
import { registerFollowUpsCommand } from '../src/host/command.js';
import * as plugin from '../src/host/index.js';
import type { FollowUpsRpcService } from '../src/host/rpc.js';
import { FollowUpsService, type TurnRequest } from '../src/host/service.js';
import { FollowUpSettingsStore } from '../src/host/settings.js';

declare module '@deepseek-ai/dsh-typert-protocol/types' {
  interface PrincipalMap {
    'followups-test-guest': { kind: 'followups-test-guest' };
  }
}

const route = { provider: 'test-provider', model: 'test-model' };
const sessionId = SessionId('session-1');
const conversation = {
  userText: 'Why does config.json need a validation step?',
  assistantText: 'Validate config.json before using the settings.',
};
const remoteSignal = new AbortController().signal;
const temporaryDirectories: string[] = [];
const services: FollowUpsService[] = [];

afterEach(() => {
  vi.useRealTimers();
  for (const service of services.splice(0)) service.dispose();
  const base = fs.realpathSync(os.tmpdir());
  for (const directory of temporaryDirectories.splice(0)) {
    const resolved = fs.realpathSync(directory);
    if (path.dirname(resolved) === base && path.basename(resolved).startsWith('dsh-followups-test-')) {
      fs.rmSync(resolved, { recursive: true, force: true });
    }
  }
});

function temporaryDirectory(): string {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-followups-test-'));
  temporaryDirectories.push(directory);
  return directory;
}

function createService(dependencies: Record<string, unknown> = {}) {
  const service = new FollowUpsService({ get: (name: string) => dependencies[name] }, ':memory:');
  services.push(service);
  return service;
}

function liveSession() {
  const ctx = new Context();
  const sessions = new SessionStore(ctx);
  const session = sessions.create(sessionId);
  session.append('request/header', { header: { config: route }, reason: 'initial' });
  return { ctx, sessions, session };
}

function endTurn(
  session: Session,
  turn: number,
  reason: TurnEndReason = { kind: 'completed' },
  input = conversation,
) {
  session.append('turn/start', { turn });
  session.append('user/message', {
    id: MessageId(`user-${turn}`),
    role: 'user',
    source: { kind: 'user' },
    content: [{ type: 'text', text: input.userText }],
  }, { surfaceOp: 'append' });
  const reply = session.append('assistant/message', {
    turn,
    step: 1,
    message: {
      id: MessageId(`assistant-${turn}`),
      role: 'assistant',
      source: { kind: 'model', ...route },
      content: [{ type: 'reasoning', text: 'private reasoning' }, { type: 'text', text: input.assistantText }],
    },
    stream: [],
  }, { surfaceOp: 'append' });
  const end = session.append('turn/end', { turn, reason });
  return { request: { sessionId: session.id, turn, seq: reply.seq }, end };
}

function record(turn: number, seq = turn * 4): FollowUpTurnRecord {
  return {
    sessionId,
    turn,
    seq,
    suggestions: [
      { id: 'verify', text: 'Show me a test for the configuration.', category: 'verify' },
      { id: 'deepen', text: 'Explain the implementation choices.', category: 'deepen' },
      { id: 'expand', text: 'What edge cases should I consider?', category: 'expand' },
    ],
    source: 'heuristic',
    language: 'en',
    generatedAt: 1000 + turn,
  };
}

const MODEL_SUGGESTIONS = [
  { text: 'Which malformed settings can I use as a test case?', category: 'verify' },
  { text: 'Help me compare strict and permissive validation.', category: 'expand' },
  { text: 'Where should I call this validator in the startup flow?', category: 'next' },
];

async function* modelStream(suggestions = MODEL_SUGGESTIONS): AsyncIterable<StreamChunk> {
  const json = JSON.stringify({ suggestions });
  yield { type: 'block-start', index: 0, blockType: 'text' };
  yield { type: 'text-delta', index: 0, text: json.slice(0, 15) };
  yield { type: 'text-delta', index: 0, text: json.slice(15) };
  yield { type: 'finish', reason: { kind: 'stop' } };
}

function streamService(stream: (request: GenerateOptions) => AsyncIterable<StreamChunk>) {
  return createService({ llm: { stream }, agentDefaultModel: { currentSelection: () => route } });
}

function turnRequest(seq = 3): TurnRequest {
  return { sessionId, turn: 1, seq, ...conversation };
}

describe('settings and disk cache', () => {
  test('clamps counts and timeouts and rejects invalid partial updates', () => {
    const directory = temporaryDirectory();
    const store = new FollowUpSettingsStore(directory);
    expect(store.get()).toMatchObject({ count: 3, timeoutMs: 12_000 });
    expect(store.update({ count: -20, timeoutMs: 1 })).toMatchObject({ count: 3, timeoutMs: 2_000 });
    expect(store.update({ count: 12, timeoutMs: 90_000 })).toMatchObject({ count: 5, timeoutMs: 30_000 });
    expect(() => store.update({ count: 4, mode: 'invalid' })).toThrow(/mode/u);
    expect(new FollowUpSettingsStore(directory).get()).toMatchObject({ count: 5, timeoutMs: 30_000, mode: 'llm' });
    expect(fs.readdirSync(directory)).toEqual(['settings.json']);
  });

  test('persists, reloads, and evicts the least recently used of 200 turns', async () => {
    const directory = temporaryDirectory();
    const seeded = Array.from({ length: MAX_CACHE_ENTRIES }, (_, turn) => record(turn));
    fs.writeFileSync(path.join(directory, 'cache.json'), JSON.stringify(seeded));
    const cache = new FollowUpCache(directory);
    expect(cache.get(seeded[0], false)?.turn).toBe(0);
    await cache.set(record(MAX_CACHE_ENTRIES));

    const restored = new FollowUpCache(directory);
    expect(restored.size).toBe(MAX_CACHE_ENTRIES);
    expect(restored.get(seeded[0], false)?.turn).toBe(0);
    expect(restored.get(seeded[1], false)).toBeNull();
    expect(restored.get(record(MAX_CACHE_ENTRIES), false)?.turn).toBe(MAX_CACHE_ENTRIES);
    await restored.clear();
    expect(new FollowUpCache(directory).size).toBe(0);
    expect(fs.readdirSync(directory)).toEqual(['cache.json']);
  });

  test('tries the exact sequence first, then the newest sequence for the same turn', async () => {
    const cache = new FollowUpCache(temporaryDirectory());
    const older = record(8, 28);
    const newer = record(8, 31);
    await Promise.all([cache.set(older), cache.set(newer)]);
    expect(cache.get(older)?.seq).toBe(28);
    const lookup: TurnKey = { sessionId, turn: 8, seq: 20 };
    expect(cache.get(lookup)?.seq).toBe(31);
  });
});

describe('follow-up generation service', () => {
  test('streams the configured route and pads a one-item model response', async () => {
    const stream = vi.fn((request: GenerateOptions) => modelStream(MODEL_SUGGESTIONS.slice(0, 1)));
    const service = streamService(stream);
    await service.updateSettings({ customProvider: 'custom-provider', customModel: 'custom-model', count: 4 });
    const result = await service.getForTurn(turnRequest());
    expect(stream).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      provider: 'custom-provider', model: 'custom-model', purpose: 'followups', temperature: 0.4, maxTokens: 360,
    }));
    expect(result.record).toMatchObject({ source: 'hybrid', model: 'custom-model', suggestions: expect.any(Array) });
    expect(result.record?.suggestions).toHaveLength(4);
    expect(result.record?.suggestions[0].text).toBe(MODEL_SUGGESTIONS[0].text);
  });

  test('returns heuristics when the stream throws, finishes in error, or has no route', async () => {
    const throwing = vi.fn(async function* (): AsyncIterable<StreamChunk> { throw new Error('provider failed'); });
    const failing = vi.fn(async function* (): AsyncIterable<StreamChunk> {
      yield { type: 'finish', reason: { kind: 'error', failure: { code: 'FAIL', message: 'provider failed' } } };
    });
    const noRoute = vi.fn(() => modelStream());
    for (const service of [streamService(throwing), streamService(failing), createService({ llm: { stream: noRoute } })]) {
      const result = await service.getForTurn(turnRequest());
      expect(result.record?.source).toBe('heuristic');
      expect(result.record?.suggestions).toHaveLength(3);
    }
    expect(throwing).toHaveBeenCalledOnce();
    expect(failing).toHaveBeenCalledOnce();
    expect(noRoute).not.toHaveBeenCalled();
  });

  test('times out an adapter that ignores cancellation', async () => {
    vi.useFakeTimers();
    const stream = vi.fn(async function* (_request: GenerateOptions): AsyncIterable<StreamChunk> {
      await new Promise<void>(() => undefined);
    });
    const service = streamService(stream);
    await service.updateSettings({ timeoutMs: 2000 });
    const waiting = service.getForTurn(turnRequest());
    await vi.advanceTimersByTimeAsync(2000);
    const result = await waiting;
    expect(stream.mock.calls[0][0].signal?.aborted).toBe(true);
    expect(result.record?.source).toBe('heuristic');
    expect(result.record?.suggestions).toHaveLength(3);
  });

  test('prewarms asynchronously, shares the in-flight request across sequence aliases, and keeps the log untouched', async () => {
    const { ctx, sessions, session } = liveSession();
    const started = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    const stream = vi.fn(async function* (_request: GenerateOptions) {
      started.resolve();
      await release.promise;
      yield* modelStream();
    });
    const service = createService({ llm: { stream }, sessions });
    const unsubscribe = ctx.on('session/event', (observed, event) => service.onSessionEvent(observed, event));
    try {
      const { request, end } = endTurn(session, 1);
      expect(stream).not.toHaveBeenCalled();
      await started.promise;
      const waiting = service.getForTurn(request);
      const same = service.getForTurn({ ...request, seq: end.seq });
      expect(waiting).toBe(same);
      expect(service.status().inFlight).toBe(1);
      release.resolve();
      const [result, duplicate] = await Promise.all([waiting, same]);
      expect(result).toEqual(duplicate);
      expect(result.record).toMatchObject({ seq: end.seq, source: 'llm', model: route.model });
      expect(stream).toHaveBeenCalledOnce();
      const modelRequest = stream.mock.calls[0][0];
      expect(modelRequest.messages[0].content).toEqual([expect.objectContaining({ text: expect.stringContaining(conversation.assistantText) })]);
      expect(JSON.stringify(modelRequest.messages)).not.toContain('private reasoning');
      expect(session.seq).toBe(end.seq + 1);
      expect(await service.getForTurn(request)).toEqual(result);
    } finally {
      release.resolve();
      unsubscribe();
    }
  });

  test('keeps an explicit UI locale when a foreground request starts before the prewarm', async () => {
    const { ctx, sessions, session } = liveSession();
    const release = Promise.withResolvers<void>();
    const stream = vi.fn(async function* (_request: GenerateOptions) {
      await release.promise;
      yield* modelStream();
    });
    const service = createService({ llm: { stream }, sessions });
    await service.updateSettings({ languageMode: 'ui' });
    const unsubscribe = ctx.on('session/event', (observed, event) => service.onSessionEvent(observed, event));
    try {
      const { request } = endTurn(session, 1);
      const waiting = service.getForTurn({ ...request, uiLocale: 'de-DE' });
      await nextTick();
      expect(stream).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ system: expect.stringContaining('German') }));
      release.resolve();
      expect((await waiting).record?.language).toBe('de');
    } finally {
      release.resolve();
      unsubscribe();
    }
  });

  test('cancels prior work when a newer turn starts and skips aborted or failed turns', async () => {
    const { ctx, sessions, session } = liveSession();
    const ready = Promise.withResolvers<GenerateOptions>();
    const stream = vi.fn(async function* (request: GenerateOptions): AsyncIterable<StreamChunk> {
      ready.resolve(request);
      await new Promise<void>(() => undefined);
    });
    const service = createService({ llm: { stream }, sessions });
    const unsubscribe = ctx.on('session/event', (observed, event) => service.onSessionEvent(observed, event));
    try {
      const { request } = endTurn(session, 1);
      const waiting = service.getForTurn(request);
      const modelRequest = await ready.promise;
      endTurn(session, 2, { kind: 'error', error: { message: 'failed', code: 'TEST' } });
      await waiting;
      endTurn(session, 3, { kind: 'aborted', reason: { kind: 'user' } });
      await nextTick();
      expect(modelRequest.signal?.aborted).toBe(true);
      expect(stream).toHaveBeenCalledOnce();
      expect(service.status()).toMatchObject({ inFlight: 0, cacheEntries: 0 });
    } finally {
      unsubscribe();
    }
  });

  test('regenerates at higher temperature, asks the model to avoid previous prompts, and filters repeats', async () => {
    const stream = vi.fn((_request: GenerateOptions) => modelStream());
    const service = streamService(stream);
    const original = await service.getForTurn(turnRequest());
    const refreshed = await service.regenerate(turnRequest());
    expect(stream).toHaveBeenCalledTimes(2);
    expect(stream.mock.calls[1][0]).toMatchObject({ temperature: 0.65, system: expect.stringContaining(MODEL_SUGGESTIONS[0].text) });
    expect(refreshed.record?.suggestions).toHaveLength(3);
    expect(refreshed.record?.suggestions.map(({ text }) => text)).not.toContain(original.record?.suggestions[0].text);
  });

  test('returns cached conversation-language suggestions even when the UI locale differs', async () => {
    const stream = vi.fn((_request: GenerateOptions) => modelStream());
    const service = streamService(stream);
    const request = { ...turnRequest(), uiLocale: 'de-DE' };
    const first = await service.getForTurn(request);
    expect(first.record?.language).toBe('en');
    expect(await service.getForTurn({ sessionId, turn: request.turn, seq: request.seq, uiLocale: request.uiLocale })).toEqual(first);
    expect(stream).toHaveBeenCalledOnce();
  });

  test('can query a session whose turn completed before plugin activation', async () => {
    const { sessions, session } = liveSession();
    const { request, end } = endTurn(session, 1);
    endTurn(session, 2, { kind: 'completed' }, {
      userText: 'Where do I register the command?',
      assistantText: 'Register it through the commands service.',
    });
    const dispose = vi.fn();
    const read = vi.fn(async () => ({ events: session.snapshotEvents(), [Symbol.dispose]: dispose }));
    const stream = vi.fn((_request: GenerateOptions) => modelStream());
    const service = createService({ sessions, sessionQuery: { read }, llm: { stream } });
    expect((await service.getForTurn(request)).record?.seq).toBe(end.seq);
    expect(JSON.stringify(stream.mock.calls[0][0].messages)).toContain(conversation.assistantText);
    expect(JSON.stringify(stream.mock.calls[0][0].messages)).not.toContain('Register it through the commands service.');
    expect(dispose).toHaveBeenCalledOnce();
    expect((await service.refreshLatest(session)).record?.turn).toBe(2);
  });

  test('honors off mode and runs a localized preview without caching it', async () => {
    const service = createService();
    await service.updateSettings({ mode: 'off', languageMode: 'ui' });
    expect(await service.getForTurn(turnRequest())).toEqual({ enabled: false, record: null });
    const preview = await service.preview({ ...conversation, mode: 'heuristic', uiLocale: 'pt-BR' });
    expect(preview.record).toMatchObject({ source: 'heuristic', language: 'pt' });
    expect(preview.record?.suggestions).toHaveLength(3);
    expect(service.status().cacheEntries).toBe(0);
  });
});

describe('DSH entry points', () => {
  test('mounts each RPC and checks owner permissions in the actual Typert gateway', async () => {
    const ctx = new Context();
    new TypertRegistry(ctx);
    ctx.provide('remoteAccess', { decide: () => ({ kind: 'allow' }) });
    ctx.provide('llm', {});
    const gateway = new TypertGatewayService(ctx, {
      websocketHeartbeatIntervalMs: 2000, streamInboxBytes: 262144, websocketCompression: 'deflate',
    });
    const fiber = ctx.plugin(plugin, { dataDir: ':memory:' });
    const owner: PeerScope = {
      id: 'owner-peer' as PeerScope['id'],
      ctx: ctx.extend(),
      principal: { kind: 'owner' },
      signal: remoteSignal,
      interactions: 'answer',
      dispose: async () => undefined,
    };
    const invoke = (method: string, args: Record<string, unknown>, peer = owner) => gateway.invoke({
      namespace: 'dshFollowups', method, args, peer,
    });
    try {
      await fiber;
      const denied = { ...owner, principal: { kind: 'followups-test-guest' as const } };
      await expect(invoke('settings', { payload: {} })).resolves.toMatchObject({ count: 3 });
      await expect(invoke('updateSettings', { payload: { count: 4, mode: 'heuristic' } })).resolves.toMatchObject({ count: 4 });
      const localOwner = { ...owner, interactions: undefined } as unknown as PeerScope;
      await expect(invoke('updateSettings', { payload: { count: 4 } }, localOwner)).resolves.toMatchObject({ count: 4 });
      const inProcess = ctx.extend({ invocation: { peer: { interactions: 'answer' } } });
      const localRpc = inProcess.get('dshFollowups') as FollowUpsRpcService;
      await expect(localRpc.updateSettings({ count: 4 }, remoteSignal)).resolves.toMatchObject({ count: 4 });
      await expect(invoke('status', { payload: {} })).resolves.toMatchObject({ enabled: true, cacheEntries: 0 });
      await expect(invoke('updateSettings', { payload: { enabled: false } }, denied)).rejects.toMatchObject({ code: 'followups/unauthorized' });
      const silent = { ...owner, interactions: 'none' as const };
      await expect(invoke('call', { endpoint: 'clearCache', payload: {} }, silent)).rejects.toMatchObject({ code: 'followups/unauthorized' });
      await expect(invoke('getForTurn', { payload: { seq: -1 } })).rejects.toMatchObject({ code: 'followups/invalid' });
      const result = await invoke('getForTurn', { payload: turnRequest() });
      expect(result).toMatchObject({ record: { source: 'heuristic' } });
      await expect(invoke('regenerate', { payload: turnRequest() })).resolves.toMatchObject({ enabled: true });
      await expect(invoke('preview', { payload: { mode: 'heuristic', ...conversation } })).resolves.toMatchObject({ enabled: true });
      await expect(invoke('clearCache', { payload: {} })).resolves.toEqual({ cleared: 1 });
      await expect(invoke('call', { endpoint: 'status', payload: {} })).resolves.toMatchObject({ cacheEntries: 0 });
    } finally {
      await fiber.dispose();
    }
  });

  test('registers /followups and handles status, refresh, mode, count, scope, toggles, and clear', async () => {
    const { ctx, session } = liveSession();
    const service = createService();
    expect(typeof registerFollowUpsCommand(ctx, service)).toBe('function');
    const register = vi.fn((_definition: unknown) => () => undefined);
    ctx.provide('commands', { register });
    const dispose = registerFollowUpsCommand(ctx, service);
    const definition = register.mock.calls[0][0] as {
      name: string;
      handler(input: { rawInput?: string; agent?: { session: Session } }): Promise<{ kind: string; text: string }>;
    };
    const unsubscribe = ctx.on('session/event', (observed, event) => service.onSessionEvent(observed, event));
    const run = (rawInput: string) => definition.handler({ rawInput, agent: { session } });
    try {
      expect(definition.name).toBe('followups');
      expect((await run('status')).text).toContain('enabled');
      expect((await run('count 2')).kind).toBe('error');
      expect((await run('count 5')).kind).toBe('success');
      expect((await run('scope all-turns')).kind).toBe('success');
      expect((await run('mode heuristic')).kind).toBe('success');
      endTurn(session, 1);
      await expect(run('refresh')).resolves.toEqual({ kind: 'success', text: 'Refreshed 5 follow-up suggestions for turn 1.' });
      expect((await run('clear')).text).toContain('Cleared 1');
      expect((await run('off')).kind).toBe('success');
      expect((await run('status')).text).toContain('disabled');
      expect((await run('on')).kind).toBe('success');
      expect(service.getSettings()).toMatchObject({ count: 5, mode: 'heuristic', displayScope: 'all-turns', enabled: true });
    } finally {
      unsubscribe();
      dispose();
    }
  });
});
