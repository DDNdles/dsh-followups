import fs from 'node:fs';
import path from 'node:path';
import { resolveDshHome } from '@deepseek-ai/dsh-home-paths';
import {
  clampSuggestionCount,
  MAX_GUIDANCE_LENGTH,
  MIN_SUGGESTIONS,
  type DisplayScope,
  type FollowUpMode,
  type FollowUpSettings,
} from '../core/types.js';
import { writeJsonAtomic } from './storage.js';

export const DEFAULT_FOLLOWUP_SETTINGS: Readonly<FollowUpSettings> = Object.freeze({
  enabled: true,
  mode: 'llm',
  count: MIN_SUGGESTIONS,
  displayScope: 'latest-only',
  clickBehavior: 'replace',
  languageMode: 'auto',
  customProvider: '',
  customModel: '',
  customGuidance: '',
  timeoutMs: 12_000,
});

export type FollowUpSettingsPatch = Partial<FollowUpSettings>;

export function normalizeMode(value: unknown): FollowUpMode | undefined {
  return value === 'llm' || value === 'heuristic' || value === 'off' ? value : undefined;
}

export function normalizeScope(value: unknown): DisplayScope | undefined {
  return value === 'latest-only' || value === 'all-turns' ? value : undefined;
}

function finiteNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

const normalize: { [K in keyof FollowUpSettings]: (value: unknown) => FollowUpSettings[K] | undefined } = {
  enabled: (value) => typeof value === 'boolean' ? value : undefined,
  mode: normalizeMode,
  count: (value) => {
    const number = finiteNumber(value);
    return number === undefined ? undefined : clampSuggestionCount(number);
  },
  displayScope: normalizeScope,
  clickBehavior: (value) => value === 'replace' || value === 'append' ? value : undefined,
  languageMode: (value) => value === 'auto' || value === 'ui' ? value : undefined,
  customProvider: (value) => typeof value === 'string' ? value.trim() : undefined,
  customModel: (value) => typeof value === 'string' ? value.trim() : undefined,
  customGuidance: (value) => typeof value === 'string' ? value.trim().slice(0, MAX_GUIDANCE_LENGTH) : undefined,
  timeoutMs: (value) => {
    const number = finiteNumber(value);
    return number === undefined ? undefined : Math.min(30_000, Math.max(2_000, Math.round(number)));
  },
};

function normalizeSettings(raw: unknown, base: Readonly<FollowUpSettings>, strict: boolean): FollowUpSettings {
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
  const next: FollowUpSettings = { ...base };
  function apply<K extends keyof FollowUpSettings>(key: K) {
    if (!Object.hasOwn(input, key) || input[key] === undefined) return;
    const value = normalize[key](input[key]);
    if (value !== undefined) next[key] = value;
    else if (strict) throw new TypeError(`Invalid follow-ups setting "${key}".`);
  }
  for (const key of Object.keys(normalize) as (keyof FollowUpSettings)[]) apply(key);
  return next;
}

export function resolveDataDir(dataDir?: string): string {
  return dataDir?.trim() || path.join(resolveDshHome(), 'dsh-followups');
}

export class FollowUpSettingsStore {
  readonly dataDir: string;
  readonly filePath: string | null;
  private current: FollowUpSettings;

  constructor(dataDir?: string) {
    this.dataDir = resolveDataDir(dataDir);
    this.filePath = this.dataDir === ':memory:' ? null : path.join(this.dataDir, 'settings.json');
    this.current = { ...DEFAULT_FOLLOWUP_SETTINGS };
    if (!this.filePath) return;
    try {
      const raw: unknown = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      this.current = normalizeSettings(raw, this.current, false);
    } catch {
      // A missing or corrupt settings file starts with the defaults.
    }
  }

  get(): FollowUpSettings {
    return { ...this.current };
  }

  update(patch: Readonly<Record<string, unknown>> | FollowUpSettingsPatch): FollowUpSettings {
    const next = normalizeSettings(patch, this.current, true);
    if (this.filePath) writeJsonAtomic(this.filePath, next);
    this.current = next;
    return this.get();
  }
}
