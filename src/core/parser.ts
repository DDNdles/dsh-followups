import { fillWithHeuristics } from './heuristic.js';
import type { FollowUpLanguage } from './language.js';
import { LIST_MARKER, selectSuggestions, type SuggestionDraft } from './suggestions.js';
import { clampSuggestionCount, isFollowUpCategory, MAX_SUGGESTIONS, type FollowUpContext, type FollowUpTurnRecord } from './types.js';

function readJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function jsonDrafts(value: unknown): SuggestionDraft[] | undefined {
  const list = value && typeof value === 'object' && 'suggestions' in value ? value.suggestions : value;
  if (!Array.isArray(list)) return undefined;
  const drafts: SuggestionDraft[] = [];
  for (const item of list) {
    if (typeof item === 'string') {
      drafts.push({ text: item });
    } else if (item && typeof item.text === 'string') {
      drafts.push({ text: item.text, ...(isFollowUpCategory(item.category) ? { category: item.category } : {}) });
    }
  }
  return drafts;
}

// Recover complete items if the provider wrapped the JSON in prose or hit its token limit.
function embeddedArray(text: string): unknown {
  const field = /"suggestions"\s*:\s*\[/.exec(text);
  const start = field ? field.index + field[0].length - 1 : text.indexOf('[');
  if (start < 0) return undefined;

  let quoted = false;
  let escaped = false;
  let depth = 0;
  let lastItemEnd = start + 1;
  for (let index = start; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') quoted = false;
      continue;
    }
    if (char === '"') quoted = true;
    else if (char === '[' || char === '{') depth++;
    else if (char === ']' || char === '}') depth--;
    if (depth === 0) return readJson(text.slice(start, index + 1));
    if (depth === 1 && char === ',') lastItemEnd = index;
  }
  return readJson(`${text.slice(start, lastItemEnd)}]`);
}

function parseDrafts(output: string): SuggestionDraft[] {
  const text = output.slice(0, 16_000).trim();
  const fenced = /```(?:json)?[ \t]*\r?\n?([\s\S]*?)(?:```|$)/i.exec(text)?.[1]?.trim() ?? text;
  return jsonDrafts(readJson(fenced))
    ?? jsonDrafts(embeddedArray(fenced))
    ?? text.split(/\r?\n/u).map((line) => line.trim()).filter((line) => LIST_MARKER.test(line)).map((line) => ({ text: line }));
}

export function parseFollowUpSuggestions(
  output: string,
  context: FollowUpContext,
  language: FollowUpLanguage,
  count?: number,
  avoid: readonly string[] = [],
): Pick<FollowUpTurnRecord, 'suggestions' | 'source'> {
  const limit = clampSuggestionCount(count);
  const previous = avoid.slice(0, MAX_SUGGESTIONS);
  const parsed = selectSuggestions(parseDrafts(output), limit, previous);
  if (parsed.length === limit) return { suggestions: parsed, source: 'llm' };

  const suggestions = fillWithHeuristics(parsed, context, language, limit, previous);
  return { suggestions, source: parsed.length ? 'hybrid' : 'heuristic' };
}
