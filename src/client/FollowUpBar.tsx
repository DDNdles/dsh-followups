import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { IconCheckOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives';
import { SUGGESTION_COUNT, type FollowUpSuggestion, type FollowUpTurnRecord } from '../core/types.js';
import type { TurnRequest } from '../host/service.js';
import { applySuggestionToComposer, hasVisibleComposer, type InputActions } from './composer.js';
import type { Translator } from './locale.js';
import { rpc, type RpcContext } from './rpc.js';
import { completedTurn, userTextForTurn, visibleReply, type ChatSnapshot } from './turn.js';

interface SessionSnapshot {
  removed?: boolean;
  subagent?: { address?: { mode?: string } } | null;
}

type SelectorHook<T> = <R>(select: (state: T) => R) => R;
type ProjectionHook = <R>(key: string, select: (value: unknown) => R) => R;
const noChat: SelectorHook<ChatSnapshot | undefined> = (select) => select(undefined);
const noInput: SelectorHook<{ draft: string }> = (select) => select({ draft: '' });
const noSession: SelectorHook<SessionSnapshot | undefined> = (select) => select(undefined);
const noProjection: ProjectionHook = (_key, select) => select(undefined);
const useBrowserLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect;

interface FollowUpBarProps {
  sessionId: string;
  turn: number | { turn: number };
  seq: number;
  ctx: RpcContext;
  t: Translator;
  useChat?: SelectorHook<ChatSnapshot | undefined>;
  useInput?: SelectorHook<{ draft: string }>;
  useSession?: SelectorHook<SessionSnapshot | undefined>;
  useProjection?: ProjectionHook;
  inputActions?: InputActions;
}

interface LoadedTurn {
  request: TurnRequest;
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

export function FollowUpBar({
  sessionId,
  turn,
  seq,
  ctx,
  t,
  useChat = noChat,
  useInput = noInput,
  useSession = noSession,
  useProjection = noProjection,
  inputActions,
}: FollowUpBarProps) {
  const turnNumber = typeof turn === 'number' ? turn : turn.turn;
  const sessionAllowsInput = useSession((session) => !session
    || (!session.removed && (!session.subagent || session.subagent.address?.mode === 'continuable')));
  const projectionMode = useProjection('subagent', (value) => (value as { mode?: string } | null | undefined)?.mode);
  const canHaveComposer = sessionAllowsInput && projectionMode !== 'one-shot';
  const entry = useChat((snapshot) => completedTurn(snapshot, turnNumber));
  const closing = useMemo(() => visibleReply(entry, seq), [entry, seq]);
  const userText = useChat((snapshot) => closing ? userTextForTurn(snapshot, turnNumber) : '');
  const currentDraft = useInput((state) => state.draft);
  const keySeq = closing?.seq;
  const assistantText = closing?.assistantText;

  const [composerFor, setComposerFor] = useState<{ sessionId: string; visible: boolean }>();
  const composerVisible = typeof document === 'undefined'
    ? true
    : composerFor?.sessionId === sessionId ? composerFor.visible : undefined;

  const request = useMemo<TurnRequest | undefined>(() => canHaveComposer && composerVisible === true && keySeq !== undefined ? {
    sessionId, turn: turnNumber, seq: keySeq, userText, assistantText,
  } : undefined, [canHaveComposer, composerVisible, sessionId, turnNumber, keySeq, userText, assistantText]);

  const [loaded, setLoaded] = useState<LoadedTurn>();
  const [inserted, setInserted] = useState<string>();
  const probe = useRef<HTMLSpanElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout>>();

  useBrowserLayoutEffect(() => {
    if (!canHaveComposer || keySeq === undefined) return;
    const el = root.current ?? probe.current;
    if (!el) return;
    const visible = hasVisibleComposer(el);
    setComposerFor((prev) => (prev?.sessionId === sessionId && prev.visible === visible ? prev : { sessionId, visible }));
  }, [canHaveComposer, keySeq, sessionId]);

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    void rpc(ctx, 'getForTurn', request, controller.signal).then((record) => {
      if (!controller.signal.aborted) setLoaded({ request, record });
    }, () => {
      if (!controller.signal.aborted) setLoaded({ request });
    });
    return () => controller.abort();
  }, [ctx, request]);

  useEffect(() => () => {
    clearTimeout(feedbackTimer.current);
  }, []);

  if (!canHaveComposer || keySeq === undefined || composerVisible === false) return null;
  if (composerVisible === undefined) return <span ref={probe} hidden aria-hidden="true" />;
  if (!request) return null;

  const current = loaded?.request === request ? loaded : undefined;
  const busy = !current;
  const suggestions = current?.record?.suggestions ?? [];
  if (!busy && suggestions.length < SUGGESTION_COUNT) return null;
  const canInsert = typeof inputActions?.setDraft === 'function';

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
      <SuggestionChips busy={busy} loadingLabel={t('bar.loading')} suggestions={suggestions}
        canInsert={canInsert} inserted={inserted} onInsert={insert} />
    </div>
  );
}
