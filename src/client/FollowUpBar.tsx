import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, IconCheckOutlineRegular, IconCloseOutlineRegular, IconRefreshOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives';
import { SUGGESTION_COUNT, type FollowUpSuggestion, type FollowUpTurnRecord } from '../core/types.js';
import type { TurnRequest } from '../host/service.js';
import { applySuggestionToComposer, type InputActions } from './composer.js';
import type { Translator } from './locale.js';
import { rpc, type RpcContext } from './rpc.js';
import { useFollowUpsStore, type FollowUpsStore } from './store.js';
import { completedTurn, userTextForTurn, visibleReply, type ChatSnapshot } from './turn.js';

type SelectorHook<T> = <R>(select: (state: T) => R) => R;
const noChat: SelectorHook<ChatSnapshot | undefined> = (select) => select(undefined);
const noInput: SelectorHook<{ draft: string }> = (select) => select({ draft: '' });

interface FollowUpBarProps {
  sessionId: string;
  turn: number | { turn: number };
  seq: number;
  ctx: RpcContext;
  t: Translator;
  store: FollowUpsStore;
  useChat?: SelectorHook<ChatSnapshot | undefined>;
  useInput?: SelectorHook<{ draft: string }>;
  inputActions?: InputActions;
}

interface LoadedTurn {
  request: TurnRequest;
  revision: number;
  record?: FollowUpTurnRecord;
}

function CornerArrow() {
  return (
    <svg width={13} height={13} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3.5 2.5V8.5A1.5 1.5 0 0 0 5 10H12.5" />
      <path d="M9.5 7L12.5 10L9.5 13" />
    </svg>
  );
}

export function SuggestionChips({ busy, loadingLabel, suggestions, canInsert, inserted, onInsert }: {
  busy: boolean;
  loadingLabel: string;
  suggestions: readonly FollowUpSuggestion[];
  canInsert: boolean;
  inserted?: string;
  onInsert(text: string, id: string, shiftKey: boolean): void;
}) {
  return (
    <div className="dfu-chips" aria-busy={busy} aria-label={busy ? loadingLabel : undefined}>
      {busy ? Array.from({ length: SUGGESTION_COUNT }, (_, index) => (
        <span key={index} className="dfu-chip dfu-skeleton" aria-hidden="true" />
      )) : suggestions.slice(0, SUGGESTION_COUNT).map(({ id, text }) => (
        <button type="button" key={id} className="dfu-chip" disabled={!canInsert} onClick={(event) => onInsert(text, id, event.shiftKey)}>
          {inserted === id ? <IconCheckOutlineRegular size={13} aria-hidden /> : <CornerArrow />}
          <span>{text}</span>
        </button>
      ))}
    </div>
  );
}

export function FollowUpBar({ sessionId, turn, seq, ctx, t, store, useChat = noChat, useInput = noInput, inputActions }: FollowUpBarProps) {
  useFollowUpsStore(store);
  const turnNumber = typeof turn === 'number' ? turn : turn.turn;
  const entry = useChat((snapshot) => completedTurn(snapshot, turnNumber));
  const closing = useMemo(() => visibleReply(entry, seq), [entry, seq]);
  const userText = useChat((snapshot) => closing ? userTextForTurn(snapshot, turnNumber) : '');
  const currentDraft = useInput((state) => state.draft);
  const turnState = store.getTurn(sessionId, turnNumber);
  const keySeq = closing?.seq;
  const assistantText = closing?.assistantText;
  const dismissed = keySeq !== undefined && Boolean(turnState.dismissedSeqs?.has(keySeq));
  const request = useMemo<TurnRequest | undefined>(() => keySeq !== undefined && !dismissed ? {
    sessionId, turn: turnNumber, seq: keySeq, userText, assistantText,
  } : undefined, [sessionId, turnNumber, keySeq, dismissed, userText, assistantText]);
  const revision = turnState.revision;

  const [loaded, setLoaded] = useState<LoadedTurn>();
  const [refreshing, setRefreshing] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [inserted, setInserted] = useState<string>();
  const root = useRef<HTMLDivElement>(null);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout>>();
  const refreshRequest = useRef<AbortController>();

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    void rpc(ctx, 'getForTurn', request, controller.signal).then((record) => {
      if (!controller.signal.aborted) setLoaded({ request, revision, record });
    }, () => {
      if (!controller.signal.aborted) setLoaded({ request, revision });
    });
    return () => controller.abort();
  }, [ctx, request, revision]);

  useEffect(() => () => {
    refreshRequest.current?.abort();
    clearTimeout(feedbackTimer.current);
  }, []);

  if (!request) return null;

  const current = loaded?.request === request && loaded.revision === revision ? loaded : undefined;
  const busy = refreshing || !current;
  const suggestions = current?.record?.suggestions ?? [];
  const canInsert = typeof inputActions?.setDraft === 'function';

  const refresh = async () => {
    if (refreshRequest.current) return;
    const controller = new AbortController();
    refreshRequest.current = controller;
    setRefreshing(true);
    setRefreshFailed(false);
    try {
      await rpc(ctx, 'regenerate', request, controller.signal);
      if (!controller.signal.aborted) store.reloadTurn(sessionId, turnNumber);
    } catch {
      if (!controller.signal.aborted) setRefreshFailed(true);
    } finally {
      if (refreshRequest.current === controller) refreshRequest.current = undefined;
      if (!controller.signal.aborted) setRefreshing(false);
    }
  };

  function insert(text: string, id: string, shiftKey: boolean) {
    if (!applySuggestionToComposer({
      text, inputActions, currentDraft, append: shiftKey, rootEl: root.current,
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
            icon={<IconRefreshOutlineRegular size={13} aria-hidden />} />
          <Button type="button" variant="ghost" size="sm" className="dfu-icon-button" title={t('bar.dismiss')}
            aria-label={t('bar.dismiss')} onClick={() => store.dismiss(sessionId, turnNumber, request.seq)}
            icon={<IconCloseOutlineRegular size={13} aria-hidden />} />
        </div>
      </div>
      <SuggestionChips busy={busy} loadingLabel={t('bar.loading')} suggestions={suggestions}
        canInsert={canInsert} inserted={inserted} onInsert={insert} />
      {!busy && (refreshFailed || suggestions.length < SUGGESTION_COUNT) && <div className="dfu-bar-error" role="status">{t('bar.error')}</div>}
    </div>
  );
}
