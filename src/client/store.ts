import { useSyncExternalStore } from 'react';

type TurnState = { revision: number; dismissedSeqs?: ReadonlySet<number> };
const DEFAULT_TURN: TurnState = { revision: 0 };
const turnKey = (sessionId: string, turn: number) => `${sessionId}:${turn}`;

export class FollowUpsStore {
  private readonly listeners = new Set<() => void>();
  private readonly turns = new Map<string, TurnState>();
  private version = 0;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  getSnapshot = () => this.version;

  private notify() {
    this.version += 1;
    for (const listener of this.listeners) listener();
  }

  getTurn(sessionId: string, turn: number): TurnState {
    return this.turns.get(turnKey(sessionId, turn)) ?? DEFAULT_TURN;
  }

  dismiss(sessionId: string, turn: number, seq: number) {
    const state = this.getTurn(sessionId, turn);
    const dismissedSeqs = new Set(state.dismissedSeqs).add(seq);
    this.turns.set(turnKey(sessionId, turn), { ...state, dismissedSeqs });
    this.notify();
  }

  reloadTurn(sessionId: string, turn: number) {
    this.turns.set(turnKey(sessionId, turn), { revision: this.getTurn(sessionId, turn).revision + 1 });
    this.notify();
  }
}

export function useFollowUpsStore(store: FollowUpsStore) {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}
