import { MAX_SUGGESTION_LENGTH, type FollowUpSuggestion } from './types.js';

export type SuggestionDraft = Omit<FollowUpSuggestion, 'id'>;

export const LIST_MARKER = /^(?:[-*+•–—]\s+|(?:\(\d+\)|\d+[.)、])\s*)/u;

const QUOTES: Readonly<Record<string, string>> = { '"': '"', "'": "'", '`': '`', '“': '”', '‘': '’', '«': '»', '「': '」', '『': '』' };

function tidyText(text: string): string {
  let clean = text.replace(/\s+/gu, ' ').replace(/[\u0000-\u001f\u007f]/g, '').trim();
  while (clean) {
    const unlisted = clean.replace(LIST_MARKER, '').replace(/^\[\s?[xX]?\s?\]\s+/u, '').trim();
    if (unlisted !== clean) {
      clean = unlisted;
    } else if (clean.length > 1 && Object.hasOwn(QUOTES, clean[0]) && clean.endsWith(QUOTES[clean[0]])) {
      clean = clean.slice(1, -1).trim();
    } else {
      break;
    }
  }

  if ([...clean].length < 4 || !/[\p{L}\p{N}]/u.test(clean)) return '';
  if (clean.length <= MAX_SUGGESTION_LENGTH) return clean;
  const clipped = clean.slice(0, MAX_SUGGESTION_LENGTH - 1).replace(/[\uD800-\uDBFF]$/u, '');
  const boundary = clipped.lastIndexOf(' ');
  const excerpt = boundary >= clipped.length - 22 ? clipped.slice(0, boundary) : clipped;
  return `${excerpt.trimEnd()}…`;
}

function canonical(text: string): string {
  return text.normalize('NFKC').toLowerCase()
    .replace(/^(?:(?:can|could|would) you\s+)?please\s+|^(?:can|could|would) you\s+/u, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function trigrams(text: string): Set<string> {
  const grams = new Set<string>();
  for (let i = 0; i + 3 <= text.length; i++) grams.add(text.slice(i, i + 3));
  return grams;
}

function similar(left: string, right: string): boolean {
  if (left === right) return true;
  if (Math.min(left.length, right.length) < 12) return false;

  const leftGrams = trigrams(left);
  const rightGrams = trigrams(right);
  let shared = 0;
  for (const gram of leftGrams) if (rightGrams.has(gram)) shared++;
  if (2 * shared >= 0.82 * (leftGrams.size + rightGrams.size)) return true;

  const leftWords = new Set(left.split(' '));
  const rightWords = new Set(right.split(' '));
  return leftWords.size >= 4 && leftWords.size === rightWords.size && [...leftWords].every((word) => rightWords.has(word));
}

function suggestionId(text: string, index: number): string {
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ char.codePointAt(0)!, 16777619);
  return `followup-${(hash >>> 0).toString(36)}-${index + 1}`;
}

export function selectSuggestions(
  candidates: readonly SuggestionDraft[],
  limit: number,
  avoid: readonly string[] = [],
): FollowUpSuggestion[] {
  const seen = avoid.map((text) => canonical(tidyText(text))).filter(Boolean);
  const selected: FollowUpSuggestion[] = [];
  for (const candidate of candidates) {
    if (selected.length >= limit) break;
    const text = tidyText(candidate.text);
    if (!text) continue;
    const key = canonical(text);
    if (seen.some((other) => similar(key, other))) continue;
    seen.push(key);
    selected.push({ id: suggestionId(key, selected.length), text, ...(candidate.category ? { category: candidate.category } : {}) });
  }
  return selected;
}
