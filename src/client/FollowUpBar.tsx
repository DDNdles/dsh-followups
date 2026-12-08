import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, IconCheckOutlineRegular, IconChevronRightOutlineRegular, IconCloseOutlineRegular, IconRefreshOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives';
import { MIN_SUGGESTIONS, type FollowUpSuggestion } from '../core/types.js';
import type { FollowUpsResult, TurnRequest } from '../host/service.js';
import { applySuggestionToComposer, type InputActions } from './composer.js';
import { useUiLocale, type LocaleRuntime, type Translator } from './locale.js';
import { rpc, type RpcContext } from './rpc.js';
import { useFollowUpsStore, type FollowUpsStore } from './store.js';
import { completedTurn, displaySuggestions, userTextForTurn, visibleReply, type ChatSnapshot } from './turn.js';

type SelectorHook<T> = <R>(select: (state: T) => R) => R;
const noChat: SelectorHook<ChatSnapshot | undefined> = (select) => select(undefined);
const noInput: SelectorHook<{ draft: string }> = (select) => select({ draft: '' });

interface FollowUpBarProps {
  sessionId: string;
  turn: number | { turn: number };
  seq: number;
  ctx: RpcContext & { locale?: LocaleRuntime };
  t: Translator;
  store: FollowUpsStore;
  useChat?: SelectorHook<ChatSnapshot | undefined>;
  useInput?: SelectorHook<{ draft: string }>;
  inputActions?: InputActions;
}

interface LoadedTurn {
  request: TurnRequest;
  revision: number;
  result?: FollowUpsResult;
}

export function SuggestionChips({ busy, count, loadingLabel, suggestions, canInsert, inserted, onInsert }: {
  busy: boolean;
  count: number;
  loadingLabel: string;
  suggestions: readonly FollowUpSuggestion[];
  canInsert: boolean;
  inserted?: string;
  onInsert(text: string, id: string, shiftKey: boolean): void;
}) {
  return (
    <div className="dfu-chips" aria-busy={busy} aria-label={busy ? loadingLabel : undefined}>
      {busy ? Array.from({ length: count }, (_, index) => (
        <span key={index} className={index < MIN_SUGGESTIONS ? 'dfu-chip dfu-skeleton' : 'dfu-chip dfu-skeleton-space'} aria-hidden="true" />
      )) : displaySuggestions(suggestions, count).map(({ id, text }) => (
        <button type="button" key={id} className="dfu-chip" disabled={!canInsert} onClick={(event) => onInsert(text, id, event.shiftKey)}>
          {inserted === id ? <IconCheckOutlineRegular size={14} aria-hidden /> : <IconChevronRightOutlineRegular size={14} aria-hidden />}
          <span>{text}</span>
        </button>
      ))}
    </div>
  );
}

export function FollowUpBar({ sessionId, turn, seq, ctx, t, store, useChat = noChat, useInput = noInput, inputActions }: FollowUpBarProps) {
  const uiLocale = useUiLocale(ctx.locale);
  const { settings, generation } = useFollowUpsStore(store);
  const turnNumber = typeof turn === 'number' ? turn : turn.turn;
  const entry = useChat((snapshot) => completedTurn(snapshot, settings, turnNumber));
  const closing = useMemo(() => visibleReply(entry, seq), [entry, seq]);
  const userText = useChat((snapshot) => closing ? userTextForTurn(snapshot, turnNumber) : '');
  const currentDraft = useInput((state) => state.draft);
  const turnState = store.getTurn(sessionId, turnNumber);
  const keySeq = closing?.seq;
  const assistantText = closing?.assistantText;
  const dismissed = keySeq !== undefined && Boolean(turnState.dismissedSeqs?.has(keySeq));
  const request = useMemo<TurnRequest | undefined>(() => keySeq !== undefined && !dismissed ? {
    sessionId, turn: turnNumber, seq: keySeq, userText, assistantText, uiLocale,
  } : undefined, [sessionId, turnNumber, keySeq, dismissed, userText, assistantText, uiLocale, generation]);
  const revision = turnState.revision;

  const [loaded, setLoaded] = useState<LoadedTurn>();
  const [refreshing, setRefreshing] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [inserted, setInserted] = useState<string>();
  const root = useRef<HTMLDivElement>(null);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout>>();
  const refreshRequest = useRef<AbortController>();

  useEffect(() => { void store.loadSettings().catch(() => undefined); }, [store]);
  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    void rpc(ctx, 'getForTurn', request, controller.signal).then((result) => {
      if (!controller.signal.aborted) setLoaded({ request, revision, result });
    }, () => {
      if (!controller.signal.aborted) setLoaded({ request, revision });
    });
    return () => controller.abort();
  }, [ctx, request, revision]);

  useEffect(() => () => {
    refreshRequest.current?.abort();
    clearTimeout(feedbackTimer.current);
  }, []);

  if (!request || !settings) return null;

  const current = loaded?.request === request && loaded.revision === revision ? loaded : undefined;
  const busy = refreshing || !current;
  if (!busy && current?.result?.enabled === false) return null;

  const suggestions = current?.result?.record?.suggestions ?? [];
  const canInsert = typeof inputActions?.setDraft === 'function';
  const refresh = async () => {
    if (refreshRequest.current) return;
    const controller = new AbortController();
    refreshRequest.current = controller;
    setRefreshing(true);
    setRefreshFailed(false);
    try {
      const result = await rpc(ctx, 'regenerate', request, controller.signal);
      if (controller.signal.aborted) return;
      if (result.record) store.reloadTurn(sessionId, turnNumber);
      else setRefreshFailed(true);
    } catch {
      if (!controller.signal.aborted) setRefreshFailed(true);
    } finally {
      if (refreshRequest.current === controller) refreshRequest.current = undefined;
      if (!controller.signal.aborted) setRefreshing(false);
    }
  };

  function insert(text: string, id: string, shiftKey: boolean) {
    if (!settings || !applySuggestionToComposer({
      text, inputActions, currentDraft, clickBehavior: settings.clickBehavior, appendOverride: shiftKey, rootEl: root.current,
    })) return;
    setInserted(id);
    clearTimeout(feedbackTimer.current);
    feedbackTimer.current = setTimeout(() => setInserted(undefined), 1600);
  }

  return (
    <div className="dfu-bar" role="group" aria-label={t('bar.ariaLabel')} ref={root}>
      <div className="dfu-bar-heading">
        <span>{t('bar.title')}</span>
        <span className="dfu-bar-status" role="status">{inserted ? t('bar.insertedHint') : ''}</span>
        <div className="dfu-bar-actions">
          <Button type="button" variant="ghost" size="sm" className="dfu-icon-button" title={t('bar.refresh')}
            aria-label={t('bar.refresh')} disabled={busy} onClick={() => void refresh()}
            icon={<IconRefreshOutlineRegular size={14} aria-hidden />} />
          <Button type="button" variant="ghost" size="sm" className="dfu-icon-button" title={t('bar.dismiss')}
            aria-label={t('bar.dismiss')} onClick={() => store.dismiss(sessionId, turnNumber, request.seq)}
            icon={<IconCloseOutlineRegular size={14} aria-hidden />} />
        </div>
      </div>
      <SuggestionChips busy={busy} count={settings.count} loadingLabel={t('bar.loading')} suggestions={suggestions}
        canInsert={canInsert} inserted={inserted} onInsert={insert} />
      {!busy && (refreshFailed || suggestions.length < MIN_SUGGESTIONS) && <div className="dfu-bar-error" role="status">{t('bar.error')}</div>}
    </div>
  );
}
