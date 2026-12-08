import fs from 'node:fs';
import path from 'node:path';
import { isFollowUpCategory, MAX_SUGGESTIONS, MIN_SUGGESTIONS, type FollowUpSuggestion, type FollowUpTurnRecord } from '../core/types.js';
import { writeCacheJsonAtomic } from './storage.js';

export const MAX_CACHE_ENTRIES = 200;
export type TurnKey = Pick<FollowUpTurnRecord, 'sessionId' | 'turn' | 'seq'>;

export function turnKey({ sessionId, turn, seq }: TurnKey): string {
  return `${sessionId}:${turn}:${seq}`;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSuggestion(value: unknown): value is FollowUpSuggestion {
  return isObject(value) && typeof value.id === 'string' && typeof value.text === 'string' && value.text.trim().length >= 4
    && (value.category === undefined || isFollowUpCategory(value.category));
}

function isTurnRecord(value: unknown): value is FollowUpTurnRecord {
  return isObject(value)
    && typeof value.sessionId === 'string' && value.sessionId.length > 0
    && typeof value.turn === 'number' && Number.isSafeInteger(value.turn) && value.turn >= 0
    && typeof value.seq === 'number' && Number.isSafeInteger(value.seq) && value.seq >= 0
    && (value.source === 'llm' || value.source === 'heuristic' || value.source === 'hybrid')
    && typeof value.language === 'string' && typeof value.generatedAt === 'number' && Number.isFinite(value.generatedAt)
    && (value.model === undefined || typeof value.model === 'string')
    && Array.isArray(value.suggestions) && value.suggestions.length >= MIN_SUGGESTIONS
    && value.suggestions.length <= MAX_SUGGESTIONS && value.suggestions.every(isSuggestion);
}

function clone(record: FollowUpTurnRecord): FollowUpTurnRecord {
  return { ...record, suggestions: record.suggestions.map((suggestion) => ({ ...suggestion })) };
}

export class FollowUpCache {
  readonly filePath: string | null;
  private readonly entries = new Map<string, FollowUpTurnRecord>();
  private writes = Promise.resolve();

  constructor(dataDir: string) {
    this.filePath = dataDir === ':memory:' ? null : path.join(dataDir, 'cache.json');
    if (!this.filePath) return;
    try {
      const records: unknown = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      if (Array.isArray(records)) {
        for (const record of records.slice(-MAX_CACHE_ENTRIES)) {
          if (isTurnRecord(record)) this.entries.set(turnKey(record), record);
        }
      }
    } catch {
      // The cache is disposable and can be rebuilt from the next request.
    }
  }

  get size(): number {
    return this.entries.size;
  }

  get(key: TurnKey, fallback = true): FollowUpTurnRecord | null {
    const record = this.entries.get(turnKey(key)) ?? (fallback ? this.latest(key.sessionId, key.turn) : undefined);
    if (!record) return null;
    this.touch(record);
    return clone(record);
  }

  private latest(sessionId: string, turn: number): FollowUpTurnRecord | undefined {
    let latest: FollowUpTurnRecord | undefined;
    for (const record of this.entries.values()) {
      if (record.sessionId === sessionId && record.turn === turn && (!latest || record.seq > latest.seq)) latest = record;
    }
    return latest;
  }

  private touch(record: FollowUpTurnRecord): void {
    const key = turnKey(record);
    this.entries.delete(key);
    this.entries.set(key, record);
  }

  set(record: FollowUpTurnRecord): Promise<void> {
    this.touch(clone(record));
    if (this.entries.size > MAX_CACHE_ENTRIES) {
      const oldest = this.entries.keys().next();
      if (!oldest.done) this.entries.delete(oldest.value);
    }
    return this.persist();
  }

  async clear(): Promise<number> {
    const size = this.entries.size;
    this.entries.clear();
    await this.persist();
    return size;
  }

  private persist(): Promise<void> {
    const file = this.filePath;
    if (!file) return Promise.resolve();
    const snapshot = [...this.entries.values()];
    const write = this.writes.then(() => writeCacheJsonAtomic(file, snapshot));
    this.writes = write.catch(() => undefined);
    return write;
  }
}
