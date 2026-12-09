import fs from 'node:fs';
import path from 'node:path';
import { resolveDshHome } from '@deepseek-ai/dsh-home-paths';
import type { FollowUpTurnRecord } from '../core/types.js';

export const MAX_CACHE_ENTRIES = 200;
export type TurnKey = Pick<FollowUpTurnRecord, 'sessionId' | 'turn' | 'seq'>;

export function resolveDataDir(dataDir?: string): string {
  return dataDir?.trim() || path.join(resolveDshHome(), 'dsh-followups');
}

export function turnKey({ sessionId, turn, seq }: TurnKey): string {
  return `${sessionId}:${turn}:${seq}`;
}

export class FollowUpCache {
  readonly filePath: string | null;
  private readonly entries = new Map<string, FollowUpTurnRecord>();
  private writes = Promise.resolve();

  constructor(dataDir?: string) {
    const dir = resolveDataDir(dataDir);
    this.filePath = dir === ':memory:' ? null : path.join(dir, 'cache.json');
    if (!this.filePath) return;
    try {
      const records: FollowUpTurnRecord[] = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      for (const record of records.slice(-MAX_CACHE_ENTRIES)) {
        this.entries.set(turnKey(record), record);
      }
    } catch {
      // Cache starts empty when cache.json does not exist yet.
    }
  }

  get size(): number {
    return this.entries.size;
  }

  get(key: TurnKey, matchTurn = true): FollowUpTurnRecord | null {
    const record = this.entries.get(turnKey(key)) ?? (matchTurn ? this.latest(key.sessionId, key.turn) : undefined);
    if (!record) return null;
    this.touch(record);
    return record;
  }

  private latest(sessionId: string, turn: number): FollowUpTurnRecord | undefined {
    let latest: FollowUpTurnRecord | undefined;
    for (const record of this.entries.values()) {
      if (record.sessionId === sessionId && record.turn === turn && (!latest || record.seq > latest.seq)) {
        latest = record;
      }
    }
    return latest;
  }

  private touch(record: FollowUpTurnRecord): void {
    const key = turnKey(record);
    this.entries.delete(key);
    this.entries.set(key, record);
  }

  set(record: FollowUpTurnRecord): Promise<void> {
    this.touch(record);
    if (this.entries.size > MAX_CACHE_ENTRIES) {
      const oldest = this.entries.keys().next();
      if (!oldest.done) this.entries.delete(oldest.value);
    }
    return this.persist();
  }

  private persist(): Promise<void> {
    const file = this.filePath;
    if (!file) return Promise.resolve();
    const snapshot = `${JSON.stringify([...this.entries.values()])}\n`;
    const write = this.writes.then(async () => {
      await fs.promises.mkdir(path.dirname(file), { recursive: true });
      await fs.promises.writeFile(file, snapshot, 'utf8');
    });
    this.writes = write.catch(() => undefined);
    return write;
  }
}
