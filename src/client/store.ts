import { useSyncExternalStore } from 'react';
import type { FollowUpSettings } from '../core/types.js';
import { rpc, type RpcContext } from './rpc.js';

type TurnState = { revision: number; dismissedSeqs?: ReadonlySet<number> };
const DEFAULT_TURN: TurnState = { revision: 0 };
const GENERATION_FIELDS = ['mode', 'count', 'languageMode', 'customProvider', 'customModel', 'customGuidance', 'timeoutMs'] as const;
const turnKey = (sessionId: string, turn: number) => JSON.stringify([sessionId, turn]);

export class FollowUpsStore {
  private readonly listeners = new Set<() => void>();
  private readonly turns = new Map<string, TurnState>();
  private snapshot = { settings: null as FollowUpSettings | null, generation: 0, cacheRevision: 0 };
  private pendingSettings?: Promise<FollowUpSettings>;
  private settingsRevision = 0;

  constructor(private readonly ctx: RpcContext) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  getSnapshot = () => this.snapshot;

  private notify() {
    for (const listener of this.listeners) listener();
  }

  private setSettings(settings: FollowUpSettings) {
    const previous = this.snapshot.settings;
    const changed = previous !== null && GENERATION_FIELDS.some((key) => settings[key] !== previous[key]);
    this.snapshot = {
      settings,
      generation: this.snapshot.generation + Number(changed),
      cacheRevision: this.snapshot.cacheRevision + Number(changed),
    };
    this.notify();
  }

  loadSettings(refresh = false): Promise<FollowUpSettings> {
    if (!refresh && this.snapshot.settings) return Promise.resolve(this.snapshot.settings);
    if (!refresh && this.pendingSettings) return this.pendingSettings;
    const revision = ++this.settingsRevision;
    const request = rpc(this.ctx, 'settings', {}).then((settings) => {
      if (this.settingsRevision === revision) this.setSettings(settings);
      return settings;
    }).finally(() => {
      if (this.pendingSettings === request) this.pendingSettings = undefined;
    });
    this.pendingSettings = request;
    return request;
  }

  async updateSettings(patch: Partial<FollowUpSettings>) {
    ++this.settingsRevision;
    const settings = await rpc(this.ctx, 'updateSettings', patch);
    ++this.settingsRevision;
    this.setSettings(settings);
  }

  cacheChanged() {
    this.snapshot = { ...this.snapshot, cacheRevision: this.snapshot.cacheRevision + 1 };
    this.notify();
  }

  getTurn(sessionId: string, turn: number): TurnState {
    return this.turns.get(turnKey(sessionId, turn)) ?? DEFAULT_TURN;
  }

  dismiss(sessionId: string, turn: number, seq: number) {
    const state = this.getTurn(sessionId, turn);
    const dismissedSeqs = new Set(state.dismissedSeqs).add(seq);
    this.turns.set(turnKey(sessionId, turn), { ...state, dismissedSeqs });
    this.snapshot = { ...this.snapshot };
    this.notify();
  }

  reloadTurn(sessionId: string, turn: number) {
    this.turns.set(turnKey(sessionId, turn), { revision: this.getTurn(sessionId, turn).revision + 1 });
    this.cacheChanged();
  }
}

export function useFollowUpsStore(store: FollowUpsStore) {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}
