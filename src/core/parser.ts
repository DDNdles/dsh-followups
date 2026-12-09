import { MAX_SUGGESTION_LENGTH, SUGGESTION_COUNT, type FollowUpSuggestion } from './types.js';

function cleanText(raw: string): string {
  const text = raw.replace(/\s+/gu, ' ').trim();
  if (!text) return '';
  if (text.length <= MAX_SUGGESTION_LENGTH) return text;
  return `${text.slice(0, MAX_SUGGESTION_LENGTH - 1).trimEnd()}…`;
}

export function parseFollowUpSuggestions(
  output: string,
  avoid: readonly string[] = [],
): FollowUpSuggestion[] {
  const trimmed = output.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed)?.[1]?.trim() ?? trimmed;
  const parsed: unknown = JSON.parse(fenced);
  const rawList = parsed && typeof parsed === 'object' && 'suggestions' in parsed ? parsed.suggestions : parsed;
  if (!Array.isArray(rawList)) {
    throw new Error('Model output did not contain a suggestions array.');
  }

  const seen = new Set(avoid.map((text) => cleanText(text).toLowerCase()).filter(Boolean));
  const suggestions: FollowUpSuggestion[] = [];

  for (const item of rawList) {
    if (suggestions.length >= SUGGESTION_COUNT) break;
    const raw = typeof item === 'string'
      ? item
      : item && typeof item === 'object' && 'text' in item && typeof item.text === 'string'
        ? item.text
        : '';
    const text = cleanText(raw);
    const key = text.toLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key);
    suggestions.push({ id: `followup-${suggestions.length + 1}`, text });
  }

  if (suggestions.length < SUGGESTION_COUNT) {
    throw new Error(`Expected ${SUGGESTION_COUNT} follow-up suggestions, received ${suggestions.length}.`);
  }
  return suggestions;
}
