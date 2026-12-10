import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import { applySuggestionToComposer, focusComposer, hasVisibleComposer } from '../src/client/composer.js';
import { FollowUpBar, SuggestionChips } from '../src/client/FollowUpBar.js';
import { flattenDictionary } from '../src/client/locale.js';
import { rpc, type RpcContext } from '../src/client/rpc.js';
import { FOLLOWUPS_CSS } from '../src/client/styles.js';
import { completedTurn, userTextForTurn, visibleReply, type ChatSnapshot } from '../src/client/turn.js';

vi.mock('@deepseek-ai/dsh-client-ui-primitives', () => ({
  IconCheckOutlineRegular: () => createElement('svg'),
}));

const text = 'How can I test the configuration?';

describe('draft insertion', () => {
  test.each([
    { append: false, currentDraft: 'Old draft', expected: text },
    { append: true, currentDraft: 'Old draft', expected: `Old draft\n${text}` },
    { append: true, currentDraft: 'Old draft\n', expected: `Old draft\n${text}` },
    { append: true, currentDraft: '   ', expected: text },
  ] as const)('append=$append with existing draft "$currentDraft"', ({ expected, ...options }) => {
    const inputActions = { setDraft: vi.fn(), persistDraft: vi.fn(), submit: vi.fn() };
    expect(applySuggestionToComposer({ text, inputActions, ...options })).toBe(true);
    expect(inputActions.setDraft).toHaveBeenCalledExactlyOnceWith(expected);
    expect(inputActions.persistDraft).toHaveBeenCalledOnce();
    expect(inputActions.setDraft.mock.invocationCallOrder[0]).toBeLessThan(inputActions.persistDraft.mock.invocationCallOrder[0]);
    expect(inputActions.submit).not.toHaveBeenCalled();
  });

  test('focuses the editable composer and moves the caret to its end', () => {
    const range = { selectNodeContents: vi.fn(), collapse: vi.fn() };
    const selection = { removeAllRanges: vi.fn(), addRange: vi.fn() };
    const lastParagraph = {};
    const editor = {
      lastElementChild: lastParagraph,
      focus: vi.fn(),
      ownerDocument: { getSelection: () => selection, createRange: () => range },
    };
    const scroll = { querySelector: vi.fn(() => editor) };
    const root = { closest: (selector: string) => selector === '[data-conversation-scroll]' ? scroll : null };
    const rootEl = root as unknown as Element;
    const inputActions = { setDraft: vi.fn() };
    expect(applySuggestionToComposer({ text, currentDraft: '', inputActions, rootEl })).toBe(true);
    expect(scroll.querySelector).toHaveBeenCalledWith(':scope > [data-composer-seat] [data-composer-input][contenteditable="true"]');
    expect(editor.focus).toHaveBeenCalledOnce();
    expect(range.selectNodeContents).toHaveBeenCalledExactlyOnceWith(lastParagraph);
    expect(range.collapse).toHaveBeenCalledExactlyOnceWith(false);
    expect(selection.removeAllRanges).toHaveBeenCalledOnce();
    expect(selection.addRange).toHaveBeenCalledExactlyOnceWith(range);
  });

  test('handles a surface without input actions', () => {
    expect(applySuggestionToComposer({ text, currentDraft: '' })).toBe(false);
    expect(() => focusComposer()).not.toThrow();
  });

  test('detects visible composer vs read-only or hidden composer surfaces', () => {
    const makeSurface = ({ readonly = false, seatDisplay = 'flex', hasInput = true, inputDisplay = 'block' } = {}) => {
      const input = hasInput ? { display: inputDisplay } : null;
      const seat = {
        display: seatDisplay,
        querySelector: (selector: string) => selector === '[data-composer-input]' ? input : null,
        ownerDocument: {
          defaultView: {
            getComputedStyle: (el: { display: string }) => ({ display: el.display }),
          },
        },
      };
      const scroll = { querySelector: (selector: string) => selector === ':scope > [data-composer-seat]' ? seat : null };
      return {
        closest: (selector: string) => {
          if (selector === '[data-sidebar-chat="readonly"], .dsc-readonly') return readonly ? {} : null;
          if (selector === '[data-conversation-scroll]') return scroll;
          return null;
        },
      } as unknown as Element;
    };

    expect(hasVisibleComposer(makeSurface())).toBe(true);
    expect(hasVisibleComposer(makeSurface({ readonly: true }))).toBe(false);
    expect(hasVisibleComposer(makeSurface({ seatDisplay: 'none' }))).toBe(false);
    expect(hasVisibleComposer(makeSurface({ hasInput: false }))).toBe(false);
    expect(hasVisibleComposer(makeSurface({ inputDisplay: 'none' }))).toBe(false);
    expect(hasVisibleComposer(null)).toBe(false);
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

const suggestions = Array.from({ length: 3 }, (_, index) => ({ id: `followup-${index + 1}`, text: `Follow-up question ${index + 1}?` }));

describe('follow-up bar', () => {
  test('mounts below native actions in a vertical column and renders only for the latest completed reply', () => {
    expect(FOLLOWUPS_CSS).toMatch(/\.dfu-bar\s*\{[^}]*\border:\s*20;/u);
    expect(FOLLOWUPS_CSS).toMatch(/\.dfu-bar\s*\{[^}]*\bmargin-top:\s*-6px;/u);
    expect(FOLLOWUPS_CSS).toMatch(/\.dfu-chips\s*\{[^}]*\bflex-direction:\s*column;/u);
    expect(FOLLOWUPS_CSS).toMatch(/\.dfu-chip\s*\{[^}]*\bborder:\s*0;/u);
    expect(FOLLOWUPS_CSS).toMatch(/\.dfu-chip\s*\{[^}]*\bcolor:\s*var\(--dsw-alias-label-secondary\);/u);
    expect(FOLLOWUPS_CSS).toMatch(/\.dfu-chip\s*\{[^}]*\bfont-size:\s*12px;/u);
    expect(FOLLOWUPS_CSS).not.toContain('.dfu-bar-heading');
    expect(FOLLOWUPS_CSS).not.toContain('.dfu-settings');

    const chat = snapshot();
    expect(visibleReply(completedTurn(chat, 1), 8)).toEqual({ seq: 9, assistantText: 'Validate config.json before loading it.' });
    expect(userTextForTurn(chat, 1)).toBe('How do I load config.json?');
    expect(visibleReply(completedTurn(chat, 1), 9)).toBeUndefined();
    expect(visibleReply(completedTurn(snapshot(1, 'completed', '   '), 1), 8)).toBeUndefined();
    expect(completedTurn(snapshot(1, 'error'), 1)).toBeUndefined();
    expect(completedTurn(snapshot(2), 1)).toBeUndefined();
  });

  test('renders 3 actionable buttons and 3 vertical loading skeletons', () => {
    const props = { loadingLabel: 'Generating…', suggestions, canInsert: true, onInsert: vi.fn() };
    const markup = renderToStaticMarkup(createElement(SuggestionChips, { ...props, busy: false }));
    expect(markup.match(/type="button"/g)).toHaveLength(3);
    expect(markup).toContain('M3.5 2.5V8.5A1.5 1.5 0 0 0 5 10H12.5');
    expect(markup).toContain('Follow-up question 3?');

    const loading = renderToStaticMarkup(createElement(SuggestionChips, { ...props, busy: true }));
    expect(loading).toContain('aria-busy="true"');
    expect(loading.match(/class="dfu-chip dfu-skeleton"/g)).toHaveLength(3);
  });

  test('renders the bar without heading controls and skips incomplete or read-only subagent turns', () => {
    const ctx = { connection: { rpc: { call: vi.fn() } } };
    const chat = snapshot();
    const props = { sessionId: 'a', turn: 1, seq: 8, ctx, t: (key: string) => key, useChat: <T>(select: (s: ChatSnapshot) => T) => select(chat) };
    const markup = renderToStaticMarkup(createElement(FollowUpBar, props));
    expect(markup).toContain('class="dfu-bar"');
    expect(markup).not.toContain('dfu-bar-heading');
    expect(renderToStaticMarkup(createElement(FollowUpBar, { ...props, seq: 9 }))).toBe('');

    const withSession = (session: { removed?: boolean; subagent?: { address?: { mode?: string } } | null }) =>
      renderToStaticMarkup(createElement(FollowUpBar, { ...props, useSession: (select) => select(session) }));
    expect(withSession({ removed: false, subagent: null })).toContain('class="dfu-bar"');
    expect(withSession({ removed: false, subagent: { address: { mode: 'continuable' } } })).toContain('class="dfu-bar"');
    expect(withSession({ removed: false, subagent: { address: { mode: 'one-shot' } } })).toBe('');
    expect(withSession({ removed: false, subagent: { address: { mode: 'unknown' } } })).toBe('');
    expect(withSession({ removed: true, subagent: null })).toBe('');
    expect(renderToStaticMarkup(createElement(FollowUpBar, {
      ...props,
      useProjection: (_key, select) => select({ mode: 'one-shot' }),
    }))).toBe('');
  });
});

describe('client plumbing', () => {
  test('flattens all eight locale dictionaries with meta and bar keys only', () => {
    const dictionary = (locale: string) => flattenDictionary(JSON.parse(
      readFileSync(new URL(`../locale/${locale}.json`, import.meta.url), 'utf8'),
    ));
    const baseline = dictionary('en');
    const keys = Object.keys(baseline).sort();
    for (const locale of ['zh', 'en', 'ja', 'de', 'es', 'fr', 'pt', 'ru']) {
      const entries = dictionary(locale);
      expect(Object.keys(entries).sort()).toEqual(keys);
      for (const key of keys) expect(entries[key].trim()).not.toBe('');
    }
    expect(dictionary('zh')['meta.title']).toBe('后续建议');
    expect(dictionary('zh')['meta.detail']).toBe('docs/DETAIL.zh.md');
    expect(dictionary('en')['meta.detail']).toBe('docs/DETAIL.md');
    expect(keys.some((key) => key.startsWith('settings.') || key.startsWith('command.'))).toBe(false);
  });

  test('prefers the remote namespace and falls back to connection rpc.call', async () => {
    const record = { sessionId: 's', turn: 1, seq: 2, suggestions, generatedAt: 1, model: 'm' };
    const method = vi.fn().mockResolvedValue({ ok: true, value: record });
    const call = vi.fn().mockResolvedValue({ ok: true, value: record });
    const ctx: RpcContext = { remote: { dshFollowups: { getForTurn: method } }, connection: { rpc: { call } } };
    const signal = new AbortController().signal;
    const payload = { sessionId: 's', turn: 1, seq: 2 };
    await expect(rpc(ctx, 'getForTurn', payload, signal)).resolves.toEqual(record);
    expect(method).toHaveBeenCalledExactlyOnceWith(payload, signal);
    expect(call).not.toHaveBeenCalled();
    await expect(rpc(ctx, 'regenerate', payload, signal)).resolves.toEqual(record);
    expect(call).toHaveBeenCalledExactlyOnceWith('/api', 'dshFollowups/call', { args: { endpoint: 'regenerate', payload } }, signal);
  });
});
