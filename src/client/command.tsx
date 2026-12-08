import { IconChevronRightOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives';
import type { Translator } from './locale.js';

export const COMMAND_NAME = 'followups';

interface CommandResult {
  kind: string;
  text?: string;
}

// DSH forwards the command name and host result, without the submitted arguments.
export function refreshedTurn(name: string, result: CommandResult): number | undefined {
  if (name !== COMMAND_NAME || result.kind !== 'success') return undefined;
  const match = /^Refreshed [3-5] follow-up suggestions for turn (\d+)\.$/u.exec(result.text ?? '');
  return match ? Number(match[1]) : undefined;
}

export function matchesCommandLabel(label: string, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return false;
  const haystack = label.toLowerCase();
  let offset = 0;
  for (const char of needle) {
    const index = haystack.indexOf(char, offset);
    if (index < 0) return false;
    offset = index + 1;
  }
  return true;
}

export function FollowUpsIcon({ size = 14 }: { size?: number }) {
  return <IconChevronRightOutlineRegular size={size} aria-hidden />;
}

interface CommandRow {
  name: string;
  description?: string;
  label?: string;
  hint?: string;
  icon?: typeof FollowUpsIcon;
}

interface CommandUI {
  candidates(session: { sessionId: string }, request: { query?: string; position?: string }): Promise<CommandRow[]>;
  directory?: { resolve(sessionId: string, name: string): { name: string; description?: string; input?: { hint?: string } } | undefined };
}

export interface CommandScope {
  commandUi?: CommandUI;
  get?(name: 'commandUi'): CommandUI | undefined;
  effect(register: () => () => void): void;
}

export function registerCommandFace(ctx: { inject?(ids: string[], apply: (scope: CommandScope) => void): void }, t: Translator) {
  ctx.inject?.(['commandUi'], (scope) => {
    const commandUi = scope.commandUi ?? scope.get?.('commandUi');
    if (!commandUi || typeof commandUi.candidates !== 'function') return;
    const own = Object.getOwnPropertyDescriptor(commandUi, 'candidates');
    const original = commandUi.candidates;
    let disposed = false;
    const decorate = (row: CommandRow): CommandRow => ({
      ...row,
      label: t('command.label'),
      description: t('command.description'),
      icon: FollowUpsIcon,
    });

    const wrapped: CommandUI['candidates'] = async function (this: CommandUI, session, request) {
      const rows = await original.call(this, session, request);
      if (disposed || !Array.isArray(rows)) return rows;
      if (rows.some((row) => row.name === COMMAND_NAME)) {
        return rows.map((row) => row.name === COMMAND_NAME ? decorate(row) : row);
      }
      if (!matchesCommandLabel(t('command.label'), request.query ?? '')) return rows;
      const descriptor = this.directory?.resolve(session.sessionId, COMMAND_NAME);
      if (!descriptor || (request.position !== 'leading' && descriptor.input !== undefined)) return rows;
      return [...rows, decorate({ name: descriptor.name, hint: descriptor.input?.hint })];
    };

    scope.effect(() => {
      commandUi.candidates = wrapped;
      return () => {
        disposed = true;
        if (Object.getOwnPropertyDescriptor(commandUi, 'candidates')?.value !== wrapped) return;
        if (own) Object.defineProperty(commandUi, 'candidates', own);
        else Reflect.deleteProperty(commandUi, 'candidates');
      };
    });
  });
}
