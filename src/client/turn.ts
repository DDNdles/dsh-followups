import { excerpt } from '../core/prompt.js';
import { clampSuggestionCount, MIN_SUGGESTIONS, type FollowUpSettings, type FollowUpSuggestion } from '../core/types.js';

interface ChatBlock {
  type?: string;
  kind?: string;
  text?: string;
}

interface ChatTurn {
  end?: { seq: number; data: { reason: { kind: string } } };
  data: ReadonlyMap<string, unknown>;
}

export interface ChatSnapshot {
  timeline: { turnOrder: readonly number[]; turns: ReadonlyMap<number, ChatTurn> };
  locations: { getTurn(turn: number): readonly string[] };
  nodes: ReadonlyMap<string, { kind: string; data: unknown }>;
}

interface ClosingReply {
  finalNode: { seq: number };
  blocks: readonly ChatBlock[];
}

export function completedTurn(snapshot: ChatSnapshot | undefined, settings: FollowUpSettings | null, turn: number) {
  if (!snapshot || !settings?.enabled || settings.mode === 'off') return undefined;
  if (settings.displayScope === 'latest-only' && snapshot.timeline.turnOrder.at(-1) !== turn) return undefined;
  const entry = snapshot.timeline.turns.get(turn);
  if (entry?.end?.data.reason.kind !== 'completed') return undefined;
  return entry;
}

export function visibleReply(entry: ChatTurn | undefined, seq: number) {
  const tail = entry?.data.get('turn-tail') as { closing?: ClosingReply | null } | undefined;
  const closing = tail?.closing;
  if (!entry?.end || !closing || closing.finalNode.seq !== seq) return undefined;
  const assistantText = excerpt(closing.blocks.flatMap((block) => block.kind === 'text' ? [block.text ?? ''] : []).join(''), 6000);
  if (!assistantText) return undefined;
  return { seq: entry.end.seq, assistantText };
}

export function userTextForTurn(snapshot: ChatSnapshot | undefined, turn: number): string {
  if (!snapshot) return '';
  const user = snapshot.locations.getTurn(turn)
    .map((key) => snapshot.nodes.get(key)).find((node) => node?.kind === 'user');
  const content = (user?.data as { content?: readonly ChatBlock[] } | undefined)?.content ?? [];
  return excerpt(content.flatMap((block) => block.type === 'text' ? [block.text ?? ''] : []).join('\n'), 1800);
}

export function displaySuggestions(suggestions: readonly FollowUpSuggestion[] | undefined, count: number) {
  if (!suggestions || suggestions.length < MIN_SUGGESTIONS) return [];
  return suggestions.slice(0, clampSuggestionCount(count));
}
