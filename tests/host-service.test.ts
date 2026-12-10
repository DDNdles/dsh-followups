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
import * as plugin from '../src/host/index.js';
import type { FollowUpsRpcService } from '../src/host/rpc.js';
import { FollowUpsService, TIMEOUT_MS, type TurnRequest } from '../src/host/service.js';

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
      { id: 'followup-1', text: 'Show me a test for the configuration.' },
      { id: 'followup-2', text: 'Explain the implementation choices.' },
      { id: 'followup-3', text: 'What edge cases should I consider?' },
    ],
    generatedAt: 1000 + turn,
    model: route.model,
  };
}

const MODEL_SUGGESTIONS = [
  'Which malformed settings can I use as a test case?',
  'Help me compare strict and permissive validation.',
  'Where should I call this validator in the startup flow?',
];

const ALT_SUGGESTIONS = [
  'Show me how to report validation errors clearly.',
  'Give me a minimal schema example to start from.',
  'What defaults make sense when a field is omitted?',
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

describe('disk cache', () => {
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
  test('rejects directly without fallback when stream fails, errors, returns too few items, or has no route', async () => {
    const throwing = vi.fn(async function* (): AsyncIterable<StreamChunk> { throw new Error('provider failed'); });
    const failing = vi.fn(async function* (): AsyncIterable<StreamChunk> {
      yield { type: 'finish', reason: { kind: 'error', failure: { code: 'FAIL', message: 'provider failed' } } };
    });
    const partial = vi.fn(() => modelStream(MODEL_SUGGESTIONS.slice(0, 1)));
    const noRoute = vi.fn(() => modelStream());

    await expect(streamService(throwing).getForTurn(turnRequest())).rejects.toThrow('provider failed');
    await expect(streamService(failing).getForTurn(turnRequest())).rejects.toThrow('provider failed');
    await expect(streamService(partial).getForTurn(turnRequest())).rejects.toThrow(/Expected 3/u);
    await expect(createService({ llm: { stream: noRoute } }).getForTurn(turnRequest())).rejects.toThrow(/No model route/u);
    expect(noRoute).not.toHaveBeenCalled();
  });

  test('aborts the LLM stream when TIMEOUT_MS elapses', async () => {
    vi.useFakeTimers();
    const stream = vi.fn(async function* (request: GenerateOptions): AsyncIterable<StreamChunk> {
      await new Promise<void>((_resolve, reject) => {
        request.signal?.addEventListener('abort', () => reject(request.signal?.reason), { once: true });
      });
    });
    const service = streamService(stream);
    const waiting = service.getForTurn(turnRequest());
    const assertion = expect(waiting).rejects.toThrow(/timed out/u);
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS);
    await assertion;
    expect(stream.mock.calls[0][0].signal?.aborted).toBe(true);
  });

  test('prewarms asynchronously, shares in-flight work across sequence aliases, and excludes reasoning', async () => {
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
      release.resolve();
      const [result, duplicate] = await Promise.all([waiting, same]);
      expect(result).toEqual(duplicate);
      expect(result).toMatchObject({ seq: end.seq, model: route.model });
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

  test('cancels prior work when a newer turn starts and skips aborted or failed turns', async () => {
    const { ctx, sessions, session } = liveSession();
    const ready = Promise.withResolvers<GenerateOptions>();
    const stream = vi.fn(async function* (request: GenerateOptions): AsyncIterable<StreamChunk> {
      ready.resolve(request);
      await new Promise<void>((_resolve, reject) => {
        request.signal?.addEventListener('abort', () => reject(request.signal?.reason), { once: true });
      });
    });
    const service = createService({ llm: { stream }, sessions });
    const unsubscribe = ctx.on('session/event', (observed, event) => service.onSessionEvent(observed, event));
    try {
      const { request } = endTurn(session, 1);
      const waiting = service.getForTurn(request);
      const modelRequest = await ready.promise;
      endTurn(session, 2, { kind: 'error', error: { message: 'failed', code: 'TEST' } });
      await expect(waiting).rejects.toThrow();
      endTurn(session, 3, { kind: 'aborted', reason: { kind: 'user' } });
      await nextTick();
      expect(modelRequest.signal?.aborted).toBe(true);
      expect(stream).toHaveBeenCalledOnce();
    } finally {
      unsubscribe();
    }
  });

  test('skips background prewarming for subagent sessions', async () => {
    const ctx = new Context();
    const sessions = new SessionStore(ctx);
    const subagent = sessions.create(SessionId('subagent-1'), { meta: { origin: 'subagent', delegationDepth: 1 } });
    subagent.append('request/header', { header: { config: route }, reason: 'initial' });
    const stream = vi.fn((_request: GenerateOptions) => modelStream());
    const service = createService({ llm: { stream }, sessions });
    const unsubscribe = ctx.on('session/event', (observed, event) => service.onSessionEvent(observed, event));
    try {
      endTurn(subagent, 1);
      await nextTick();
      expect(stream).not.toHaveBeenCalled();
    } finally {
      unsubscribe();
    }
  });

  test('regenerates at higher temperature and passes previous suggestions to avoid', async () => {
    const stream = vi.fn()
      .mockImplementationOnce(() => modelStream(MODEL_SUGGESTIONS))
      .mockImplementationOnce(() => modelStream(ALT_SUGGESTIONS));
    const service = streamService(stream);
    const original = await service.getForTurn(turnRequest());
    const refreshed = await service.regenerate(turnRequest());
    expect(stream).toHaveBeenCalledTimes(2);
    expect(stream.mock.calls[1][0]).toMatchObject({ temperature: 0.65, system: expect.stringContaining(MODEL_SUGGESTIONS[0]) });
    expect(refreshed.suggestions.map(({ text }) => text)).toEqual(ALT_SUGGESTIONS);
    expect(refreshed.suggestions.map(({ text }) => text)).not.toContain(original.suggestions[0].text);
  });

  test('queries historical session turns completed before plugin activation', async () => {
    const { sessions, session } = liveSession();
    const { request, end } = endTurn(session, 1);
    const dispose = vi.fn();
    const read = vi.fn(async () => ({ events: session.snapshotEvents(), [Symbol.dispose]: dispose }));
    const stream = vi.fn((_request: GenerateOptions) => modelStream());
    const service = createService({ sessions, sessionQuery: { read }, llm: { stream } });
    expect((await service.getForTurn(request)).seq).toBe(end.seq);
    expect(JSON.stringify(stream.mock.calls[0][0].messages)).toContain(conversation.assistantText);
    expect(dispose).toHaveBeenCalledOnce();
  });
});

describe('DSH entry points', () => {
  test('mounts getForTurn, regenerate, and call in the real Typert gateway and enforces owner checks', async () => {
    const ctx = new Context();
    new TypertRegistry(ctx);
    ctx.provide('remoteAccess', { decide: () => ({ kind: 'allow' }) });
    ctx.provide('agentDefaultModel', { currentSelection: () => route });
    const stream = vi.fn()
      .mockImplementationOnce(() => modelStream(MODEL_SUGGESTIONS))
      .mockImplementationOnce(() => modelStream(ALT_SUGGESTIONS));
    ctx.provide('llm', { stream });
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
      const silent = { ...owner, interactions: 'none' as const };
      await expect(invoke('getForTurn', { payload: turnRequest() }, denied)).rejects.toMatchObject({ code: 'followups/unauthorized' });
      await expect(invoke('call', { endpoint: 'regenerate', payload: turnRequest() }, silent)).rejects.toMatchObject({ code: 'followups/unauthorized' });
      await expect(invoke('getForTurn', { payload: { seq: -1 } })).rejects.toMatchObject({ code: 'followups/invalid' });
      await expect(invoke('getForTurn', { payload: turnRequest() })).resolves.toMatchObject({ model: route.model });
      const inProcess = ctx.extend({ invocation: { peer: { interactions: 'answer' } } });
      const localRpc = inProcess.get('dshFollowups') as FollowUpsRpcService;
      await expect(localRpc.regenerate(turnRequest())).resolves.toMatchObject({
        suggestions: ALT_SUGGESTIONS.map((text, index) => ({ id: `followup-${index + 1}`, text })),
      });
    } finally {
      await fiber.dispose();
    }
  });
});
