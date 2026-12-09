import { excerpt } from '../core/prompt.js';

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

export function completedTurn(snapshot: ChatSnapshot | undefined, turn: number) {
  if (!snapshot || snapshot.timeline.turnOrder.at(-1) !== turn) return undefined;
  const entry = snapshot.timeline.turns.get(turn);
  return entry?.end?.data.reason.kind === 'completed' ? entry : undefined;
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
    .map((key) => snapshot.nodes.get(key))
    .find((node) => node?.kind === 'user');
  const content = (user?.data as { content?: readonly ChatBlock[] } | undefined)?.content ?? [];
  return excerpt(content.flatMap((block) => block.type === 'text' ? [block.text ?? ''] : []).join('\n'), 1800);
}
