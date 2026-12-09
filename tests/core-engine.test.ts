import { describe, expect, test } from 'vitest';
import { parseFollowUpSuggestions } from '../src/core/parser.js';
import { buildFollowUpPrompt, CONTEXT_BUDGET } from '../src/core/prompt.js';
import { MAX_SUGGESTION_LENGTH } from '../src/core/types.js';

describe('follow-up prompt builder', () => {
  test('includes user prompt, assistant reply, brief history, avoid list, and stays within budget', () => {
    const prompt = buildFollowUpPrompt({
      userText: 'Explain `src/core/parser.ts` to me.',
      assistantText: 'Here is the implementation.',
      earlierContext: [{ role: 'user', text: 'I am using DSH.' }],
      avoid: ['Show me a test.'],
    });
    expect(prompt.system).toContain('exactly 3');
    expect(prompt.system).toContain('same language as the conversation');
    expect(prompt.system).toContain('Return only valid JSON');
    expect(prompt.system).toContain('Show me a test.');
    expect(prompt.messages[0].content[0].text).toContain('src/core/parser.ts');
    expect(prompt.messages[0].content[0].text).toContain('I am using DSH');
    expect(prompt.messages[0].content[0].text.length).toBeLessThanOrEqual(CONTEXT_BUDGET);
  });

  test('truncates long conversation context to stay within CONTEXT_BUDGET', () => {
    const prompt = buildFollowUpPrompt({
      userText: 'u'.repeat(6000),
      assistantText: 'a'.repeat(6000),
      earlierContext: [{ role: 'assistant', text: 'c'.repeat(4000) }],
    });
    expect(prompt.messages[0].content[0].text.length).toBeLessThanOrEqual(CONTEXT_BUDGET);
  });
});

describe('follow-up response parser', () => {
  test('parses JSON object, fenced JSON, and string arrays', () => {
    const objectResult = parseFollowUpSuggestions(JSON.stringify({
      suggestions: ['Explain the decision.', 'Show me a small test.', 'Give me a concrete example.'],
    }));
    expect(objectResult.map(({ text }) => text)).toEqual([
      'Explain the decision.',
      'Show me a small test.',
      'Give me a concrete example.',
    ]);

    const fenced = parseFollowUpSuggestions(
      '```json\n{"suggestions":[{"text":"First idea."},{"text":"Second idea."},{"text":"Third idea."}]}\n```',
    );
    expect(fenced).toHaveLength(3);

    const arrayResult = parseFollowUpSuggestions('["First step.", "Second step.", "Third step."]');
    expect(arrayResult).toHaveLength(3);
  });

  test('deduplicates, excludes avoided prompts, and clips overlong suggestions', () => {
    const longPrompt = `Can you explain why this matters ${'in detail '.repeat(20)}?`;
    const result = parseFollowUpSuggestions(JSON.stringify([
      'Already seen prompt.',
      'Explain this decision clearly.',
      'explain this decision clearly.',
      longPrompt,
      'Give me a concrete example.',
    ]), ['Already seen prompt.']);
    expect(result).toHaveLength(3);
    expect(result.every(({ text }) => text.length <= MAX_SUGGESTION_LENGTH)).toBe(true);
    expect(result.some(({ text }) => text.endsWith('…'))).toBe(true);
  });

  test('throws without falling back when JSON is invalid or fewer than three suggestions are returned', () => {
    expect(() => parseFollowUpSuggestions('not json')).toThrow();
    expect(() => parseFollowUpSuggestions('{"suggestions":["Only one."]}')).toThrow(/Expected 3/u);
  });
});
