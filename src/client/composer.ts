export interface InputActions {
  setDraft(text: string): void;
  persistDraft?(): void;
}

const COMPOSER_SEAT = ':scope > [data-composer-seat]';
const COMPOSER_INPUT = '[data-composer-input]';
const COMPOSER = `${COMPOSER_SEAT} ${COMPOSER_INPUT}[contenteditable="true"]`;

function conversationScroll(rootEl?: Element | null): Element | null {
  return rootEl?.closest('[data-conversation-scroll]')
    ?? rootEl?.closest('[data-conversation-session]')?.querySelector('[data-conversation-scroll]')
    ?? null;
}

export function hasVisibleComposer(rootEl?: Element | null): boolean {
  if (!rootEl) return false;
  if (rootEl.closest('[data-sidebar-chat="readonly"], .dsc-readonly')) return false;
  const seat = conversationScroll(rootEl)?.querySelector<HTMLElement>(COMPOSER_SEAT);
  if (!seat) return false;
  const view = seat.ownerDocument?.defaultView;
  if (view && view.getComputedStyle(seat).display === 'none') return false;
  const input = seat.querySelector<HTMLElement>(COMPOSER_INPUT);
  if (!input) return false;
  if (view && view.getComputedStyle(input).display === 'none') return false;
  return true;
}

export function focusComposer(rootEl?: Element | null): void {
  const editor = conversationScroll(rootEl)?.querySelector<HTMLElement>(COMPOSER);
  if (!editor) return;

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
  text, inputActions, currentDraft, append, rootEl,
}: {
  text: string;
  inputActions?: InputActions;
  currentDraft: string;
  append?: boolean;
  rootEl?: Element | null;
}): boolean {
  if (typeof inputActions?.setDraft !== 'function' || !text.trim()) return false;
  const nextText = append && currentDraft.trim()
    ? `${currentDraft}${currentDraft.endsWith('\n') ? '' : '\n'}${text}`
    : text;
  inputActions.setDraft(nextText);
  inputActions.persistDraft?.();
  focusComposer(rootEl);
  return true;
}
