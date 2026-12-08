import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import type { FollowUpSettings } from '../src/core/types.js';
import { matchesCommandLabel, refreshedTurn } from '../src/client/command.js';
import { applySuggestionToComposer, focusComposer } from '../src/client/composer.js';
import { FollowUpBar, SuggestionChips } from '../src/client/FollowUpBar.js';
import { flattenDictionary } from '../src/client/locale.js';
import { rpc, type RpcContext } from '../src/client/rpc.js';
import { FollowUpsStore } from '../src/client/store.js';
import { FOLLOWUPS_CSS } from '../src/client/styles.js';
import { completedTurn, userTextForTurn, visibleReply, type ChatSnapshot } from '../src/client/turn.js';

vi.mock('@deepseek-ai/dsh-client-ui-primitives', () => ({
  Button: ({ icon, ...props }: { icon?: React.ReactNode }) => createElement('button', props, icon),
  IconCheckOutlineRegular: () => createElement('svg'),
  IconChevronRightOutlineRegular: () => createElement('svg'),
  IconCloseOutlineRegular: () => createElement('svg'),
  IconRefreshOutlineRegular: () => createElement('svg'),
}));

const settings: FollowUpSettings = {
  enabled: true, mode: 'llm', count: 3, displayScope: 'latest-only', clickBehavior: 'replace',
  languageMode: 'auto', customProvider: '', customModel: '', customGuidance: '', timeoutMs: 12000,
};
const text = 'How can I test the configuration?';

describe('draft insertion', () => {
  test.each([
    { clickBehavior: 'replace', appendOverride: false, currentDraft: 'Old draft', expected: text },
    { clickBehavior: 'append', appendOverride: false, currentDraft: 'Old draft', expected: `Old draft\n${text}` },
    { clickBehavior: 'replace', appendOverride: true, currentDraft: 'Old draft\n', expected: `Old draft\n${text}` },
    { clickBehavior: 'append', appendOverride: false, currentDraft: '   ', expected: text },
  ] as const)('$clickBehavior with Shift=$appendOverride and existing draft "$currentDraft"', ({ expected, ...options }) => {
    const inputActions = { setDraft: vi.fn(), persistDraft: vi.fn(), submit: vi.fn() };
    expect(applySuggestionToComposer({ text, inputActions, ...options })).toBe(true);
    expect(inputActions.setDraft).toHaveBeenCalledExactlyOnceWith(expected);
    expect(inputActions.persistDraft).toHaveBeenCalledOnce();
    expect(inputActions.setDraft.mock.invocationCallOrder[0]).toBeLessThan(inputActions.persistDraft.mock.invocationCallOrder[0]);
    expect(inputActions.submit).not.toHaveBeenCalled();
  });

  test('focuses the conversation’s own editable composer and moves the caret to its end', () => {
    const range = { selectNodeContents: vi.fn(), collapse: vi.fn() };
    const selection = { removeAllRanges: vi.fn(), addRange: vi.fn() };
    const conversation = {};
    const lastParagraph = {};
    const editor = {
      lastElementChild: lastParagraph,
      focus: vi.fn(),
      closest: vi.fn((selector: string) => selector === '[data-conversation-session]' ? conversation : null),
      ownerDocument: { getSelection: () => selection, createRange: () => range },
    };
    const scroll = { querySelector: vi.fn(() => editor) };
    const root = { closest: (selector: string) => selector === '[data-conversation-scroll]' ? scroll : conversation };
    const rootEl = root as unknown as Element;
    const inputActions = { setDraft: vi.fn() };
    expect(applySuggestionToComposer({ text, clickBehavior: 'replace', currentDraft: '', inputActions, rootEl })).toBe(true);
    expect(scroll.querySelector).toHaveBeenCalledWith(':scope > [data-composer-seat] [data-composer-input][contenteditable="true"]');
    expect(editor.focus).toHaveBeenCalledOnce();
    expect(range.selectNodeContents).toHaveBeenCalledExactlyOnceWith(lastParagraph);
    expect(range.collapse).toHaveBeenCalledExactlyOnceWith(false);
    expect(selection.removeAllRanges).toHaveBeenCalledOnce();
    expect(selection.addRange).toHaveBeenCalledExactlyOnceWith(range);
    editor.closest.mockImplementation(() => ({}));
    focusComposer(rootEl);
    expect(editor.focus).toHaveBeenCalledOnce();
  });

  test('handles a surface without input actions', () => {
    expect(applySuggestionToComposer({ text, clickBehavior: 'replace', currentDraft: '' })).toBe(false);
    expect(() => focusComposer()).not.toThrow();
  });
});

function snapshot(latest = 1, reason = 'completed', answer = 'Validate config.json before loading it.'): ChatSnapshot {
  const closing = { finalNode: { seq: 8 }, blocks: [{ kind: 'text', text: answer }] };
  return {
    timeline: {
      turnOrder: latest === 1 ? [1] : [1, latest],
      turns: new Map([[1, { end: { seq: 9, data: { reason: { kind: reason } } }, data: new Map([['turn-tail', { closing }]]) }]]),
    },
    locations: { getTurn: (turn) => turn === 1 ? ['user'] : [] },
    nodes: new Map([['user', { kind: 'user', data: { content: [{ type: 'text', text: 'How do I load config.json?' }] } }]]),
  };
}

const suggestions = Array.from({ length: 5 }, (_, index) => ({ id: String(index), text: `Follow-up question ${index + 1}?` }));

describe('follow-up bar', () => {
  test('targets the native action row order and uses only completed replies with text', () => {
    expect(FOLLOWUPS_CSS).toMatch(/\.dfu-bar\s*\{[^}]*\border:\s*20;/u);
    expect(FOLLOWUPS_CSS).toMatch(/\.dfu-bar\s*\{[^}]*\bmargin-top:\s*-6px;/u);
    const chat = snapshot();
    expect(visibleReply(completedTurn(chat, settings, 1), 8)).toEqual({ seq: 9, assistantText: 'Validate config.json before loading it.' });
    expect(userTextForTurn(chat, 1)).toBe('How do I load config.json?');
    expect(visibleReply(completedTurn(chat, settings, 1), 9)).toBeUndefined();
    expect(visibleReply(completedTurn(snapshot(1, 'completed', '   '), settings, 1), 8)).toBeUndefined();
    expect(completedTurn(snapshot(1, 'error'), settings, 1)).toBeUndefined();
    expect(completedTurn(chat, { ...settings, mode: 'off' }, 1)).toBeUndefined();
    expect(completedTurn(chat, { ...settings, enabled: false }, 1)).toBeUndefined();
  });

  test('hides the previous reply in latest-only mode as soon as a newer turn starts', () => {
    const chat = snapshot(2);
    expect(completedTurn(chat, settings, 1)).toBeUndefined();
    expect(completedTurn(chat, settings, 2)).toBeUndefined();
    expect(visibleReply(completedTurn(chat, { ...settings, displayScope: 'all-turns' }, 1), 8)).toBeDefined();
  });

  test('renders actionable buttons for 3, 4, and 5 suggestions and three loading skeletons', () => {
    const props = { loadingLabel: 'Generating…', suggestions, canInsert: true, onInsert: vi.fn() };
    for (const count of [3, 4, 5]) {
      const markup = renderToStaticMarkup(createElement(SuggestionChips, { ...props, busy: false, count }));
      expect(markup.match(/type="button"/g)).toHaveLength(count);
      expect(markup).toContain('Follow-up question 3?');
    }
    const loading = renderToStaticMarkup(createElement(SuggestionChips, { ...props, busy: true, count: 5 }));
    expect(loading).toContain('aria-busy="true"');
    expect(loading.match(/class="dfu-chip dfu-skeleton"/g)).toHaveLength(3);
    expect(loading.match(/class="dfu-chip dfu-skeleton-space"/g)).toHaveLength(2);
  });

  test('renders the scoped bar and removes it after a dismissal', async () => {
    const ctx = { connection: { rpc: { call: vi.fn().mockResolvedValue(settings) } } };
    const store = new FollowUpsStore(ctx);
    await store.loadSettings();
    const chat = snapshot();
    const props = { sessionId: 'a', turn: 1, seq: 8, ctx, t: (key: string) => key, store, useChat: <T>(select: (s: ChatSnapshot) => T) => select(chat) };
    expect(renderToStaticMarkup(createElement(FollowUpBar, props))).toContain('class="dfu-bar"');
    store.dismiss('a', 1, 9);
    expect(renderToStaticMarkup(createElement(FollowUpBar, props))).toBe('');
    store.reloadTurn('a', 1);
    expect(renderToStaticMarkup(createElement(FollowUpBar, props))).toContain('class="dfu-bar"');
  });
});

describe('client plumbing', () => {
  test('flattens all eight dictionaries and preserves interpolation tokens', () => {
    const dictionary = (locale: string) => flattenDictionary(JSON.parse(
      readFileSync(new URL(`../locale/${locale}.json`, import.meta.url), 'utf8'),
    ));
    const baseline = dictionary('en');
    const keys = Object.keys(baseline).sort();
    for (const locale of ['zh', 'en', 'ja', 'de', 'es', 'fr', 'pt', 'ru']) {
      const entries = dictionary(locale);
      expect(Object.keys(entries).sort()).toEqual(keys);
      for (const key of keys) {
        expect(entries[key].trim()).not.toBe('');
        expect(entries[key].match(/\{\w+\}/g)?.sort()).toEqual(baseline[key].match(/\{\w+\}/g)?.sort());
      }
    }
    expect(dictionary('zh')['command.label']).toBe('后续建议');
    expect(dictionary('zh')['settings.nav']).toBe('后续建议');
  });

  test('matches localized palette queries and recognizes only successful followups refresh results', () => {
    expect(matchesCommandLabel('后续建议', '后建')).toBe(true);
    expect(matchesCommandLabel('Follow-up Suggestions', '  FUS  ')).toBe(true);
    expect(matchesCommandLabel('Follow-up Suggestions', '')).toBe(false);
    expect(matchesCommandLabel('Follow-up Suggestions', 'status')).toBe(false);
    const result = { kind: 'success', text: 'Refreshed 3 follow-up suggestions for turn 12.' };
    expect(refreshedTurn('followups', result)).toBe(12);
    expect(refreshedTurn('other', result)).toBeUndefined();
    expect(refreshedTurn('followups', { ...result, kind: 'error' })).toBeUndefined();
    expect(refreshedTurn('followups', { kind: 'success', text: 'Follow-ups enabled.' })).toBeUndefined();
  });

  test('shares loaded settings and refreshes only the requested session turn', async () => {
    const call = vi.fn().mockResolvedValueOnce(settings).mockResolvedValueOnce({ ...settings, count: 4 });
    const store = new FollowUpsStore({ connection: { rpc: { call } } });
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    const pending = store.loadSettings();
    expect(store.loadSettings()).toBe(pending);
    await pending;
    await store.updateSettings({ count: 4 });
    expect(store.getSnapshot()).toMatchObject({ settings: { count: 4 }, generation: 1 });
    const before = store.getSnapshot();
    store.dismiss('a', 1, 8);
    store.dismiss('b', 1, 8);
    expect(store.getSnapshot()).not.toBe(before);
    expect(store.getTurn('a', 1).dismissedSeqs?.has(8)).toBe(true);
    store.reloadTurn('a', 1);
    expect(store.getTurn('a', 1)).toEqual({ revision: 1 });
    expect(store.getTurn('b', 1).dismissedSeqs?.has(8)).toBe(true);
    expect(listener).toHaveBeenCalledTimes(5);
    unsubscribe();
  });

  test('prefers the remote namespace and provides the exact connection fallback', async () => {
    const method = vi.fn().mockResolvedValue({ ok: true, value: settings });
    const call = vi.fn().mockResolvedValue({ ok: true, value: { cleared: 3 } });
    const ctx: RpcContext = { remote: { dshFollowups: { settings: method } }, connection: { rpc: { call } } };
    const signal = new AbortController().signal;
    await expect(rpc(ctx, 'settings', {}, signal)).resolves.toEqual(settings);
    expect(method).toHaveBeenCalledExactlyOnceWith({}, signal);
    expect(call).not.toHaveBeenCalled();
    await expect(rpc(ctx, 'clearCache', {}, signal)).resolves.toEqual({ cleared: 3 });
    expect(call).toHaveBeenCalledExactlyOnceWith('/api', 'dshFollowups/call', { args: { endpoint: 'clearCache', payload: {} } }, signal);
  });
});
