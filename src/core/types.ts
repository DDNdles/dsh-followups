export type FollowUpMode = 'llm' | 'heuristic' | 'off';
export type DisplayScope = 'latest-only' | 'all-turns';
export type ClickBehavior = 'replace' | 'append';
export type LanguageMode = 'auto' | 'ui';
export type FollowUpCategory = 'deepen' | 'verify' | 'expand' | 'next';

export interface FollowUpSuggestion {
  id: string;
  text: string;
  category?: FollowUpCategory;
}

export interface FollowUpTurnRecord {
  sessionId: string;
  turn: number;
  seq: number;
  suggestions: FollowUpSuggestion[];
  source: 'llm' | 'heuristic' | 'hybrid';
  language: string;
  generatedAt: number;
  model?: string;
}

export interface FollowUpSettings {
  enabled: boolean;
  mode: FollowUpMode;
  count: number;
  displayScope: DisplayScope;
  clickBehavior: ClickBehavior;
  languageMode: LanguageMode;
  customProvider: string;
  customModel: string;
  customGuidance: string;
  timeoutMs: number;
}

export interface FollowUpContext {
  userText?: string;
  assistantText?: string;
  earlierContext?: readonly { role: 'user' | 'assistant'; text: string }[];
}

export const MIN_SUGGESTIONS = 3;
export const MAX_SUGGESTIONS = 5;
export const MAX_SUGGESTION_LENGTH = 140;
export const MAX_GUIDANCE_LENGTH = 600;

export function clampSuggestionCount(count = MIN_SUGGESTIONS): number {
  if (!Number.isFinite(count)) return MIN_SUGGESTIONS;
  return Math.min(MAX_SUGGESTIONS, Math.max(MIN_SUGGESTIONS, Math.round(count)));
}

export function isFollowUpCategory(value: unknown): value is FollowUpCategory {
  return value === 'deepen' || value === 'verify' || value === 'expand' || value === 'next';
}
