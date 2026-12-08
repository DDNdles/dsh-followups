import type { ClickBehavior } from '../core/types.js';

export interface InputActions {
  setDraft(text: string): void;
  persistDraft?(): void;
}

const CONVERSATION = '[data-conversation-session]';
const COMPOSER = ':scope > [data-composer-seat] [data-composer-input][contenteditable="true"]';

export function focusComposer(rootEl?: Element | null): void {
  const conversation = rootEl?.closest(CONVERSATION);
  const scroll = rootEl?.closest('[data-conversation-scroll]') ?? conversation?.querySelector('[data-conversation-scroll]');
  const editor = scroll?.querySelector<HTMLElement>(COMPOSER);
  if (!editor || (conversation && editor.closest(CONVERSATION) !== conversation) || editor.closest('[inert]')) return;

  editor.focus();
  const selection = editor.ownerDocument.getSelection();
  if (!selection) return;
  const range = editor.ownerDocument.createRange();
  range.selectNodeContents(editor.lastElementChild ?? editor);
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
}

export function applySuggestionToComposer({
  text, inputActions, currentDraft, clickBehavior, appendOverride, rootEl,
}: {
  text: string;
  inputActions?: InputActions;
  currentDraft: string;
  clickBehavior: ClickBehavior;
  appendOverride?: boolean;
  rootEl?: Element | null;
}): boolean {
  if (typeof inputActions?.setDraft !== 'function' || !text.trim()) return false;
  const append = appendOverride || clickBehavior === 'append';
  const nextText = append && currentDraft.trim()
    ? `${currentDraft}${currentDraft.endsWith('\n') ? '' : '\n'}${text}`
    : text;
  inputActions.setDraft(nextText);
  inputActions.persistDraft?.();
  focusComposer(rootEl);
  return true;
}
