import type { Context } from '@deepseek-ai/cordis';
import { MAX_SUGGESTIONS, MIN_SUGGESTIONS } from '../core/types.js';
import type { FollowUpsService } from './service.js';
import type { FollowUpsSession } from './session.js';
import { DEFAULT_FOLLOWUP_SETTINGS, normalizeMode, normalizeScope } from './settings.js';

interface CommandInput {
  agent?: { session?: FollowUpsSession };
  rawInput?: string;
}

interface CommandResult {
  kind: 'success' | 'error';
  text: string;
}

interface Commands {
  register(definition: {
    name: string;
    description: string;
    input: { hint: string };
    handler(input: CommandInput): Promise<CommandResult>;
  }): () => void;
}

const USAGE = '/followups [status | refresh | on | off | mode <llm|heuristic|off> | count <3-5> | scope <latest-only|all-turns> | clear]';

function success(text: string): CommandResult {
  return { kind: 'success', text };
}

function error(text: string): CommandResult {
  return { kind: 'error', text };
}

export function registerFollowUpsCommand(ctx: Pick<Context, 'get'>, service: FollowUpsService): () => void {
  const commands = ctx.get('commands') as Commands | undefined;
  if (typeof commands?.register !== 'function') return () => undefined;

  return commands.register({
    name: 'followups',
    description: 'Inspect, refresh, or configure contextual follow-up suggestions.',
    input: { hint: USAGE.slice('/followups '.length) },
    async handler({ agent, rawInput }) {
      const [sub = 'status', arg, ...extra] = (rawInput?.trim().toLowerCase() ?? '').match(/\S+/g) ?? [];
      if (extra.length || (arg && !['mode', 'count', 'scope'].includes(sub))) return error(`Usage: ${USAGE}`);
      try {
        switch (sub) {
          case 'status': {
            const { enabled, settings, cacheEntries, cacheLimit, inFlight } = service.status();
            return success([
              `Follow-ups ${enabled ? 'enabled' : 'disabled'} · mode=${settings.mode} · count=${settings.count} · scope=${settings.displayScope}`,
              `Cache ${cacheEntries}/${cacheLimit} · generating ${inFlight}`,
            ].join('\n'));
          }
          case 'refresh': {
            if (!agent?.session) return error('Open a conversation to refresh its follow-ups.');
            const result = await service.refreshLatest(agent.session);
            if (!result.enabled) return error('Follow-ups are disabled. Use /followups on to enable them.');
            if (!result.record) return error('This conversation has no completed reply to refresh.');
            return success(`Refreshed ${result.record.suggestions.length} follow-up suggestions for turn ${result.record.turn}.`);
          }
          case 'on': {
            const { mode } = service.getSettings();
            await service.updateSettings({ enabled: true, mode: mode === 'off' ? DEFAULT_FOLLOWUP_SETTINGS.mode : mode });
            return success('Follow-ups enabled.');
          }
          case 'off':
            await service.updateSettings({ enabled: false });
            return success('Follow-ups disabled.');
          case 'mode': {
            const mode = normalizeMode(arg);
            if (!mode) return error('Usage: /followups mode <llm|heuristic|off>');
            await service.updateSettings({ mode, enabled: mode !== 'off' });
            return success(`Follow-up mode set to ${mode}.`);
          }
          case 'count': {
            const count = Number(arg);
            if (!arg || !/^[0-9]+$/.test(arg) || count < MIN_SUGGESTIONS || count > MAX_SUGGESTIONS) {
              return error('Usage: /followups count <3-5>');
            }
            await service.updateSettings({ count });
            return success(`Showing ${count} suggestions per reply.`);
          }
          case 'scope': {
            const displayScope = normalizeScope(arg);
            if (!displayScope) return error('Usage: /followups scope <latest-only|all-turns>');
            await service.updateSettings({ displayScope });
            return success(`Follow-up display scope set to ${displayScope}.`);
          }
          case 'clear': {
            const { cleared } = await service.clearCache();
            return success(`Cleared ${cleared} cached turn${cleared === 1 ? '' : 's'}.`);
          }
          default:
            return error(`Usage: ${USAGE}`);
        }
      } catch {
        return error('The follow-ups command could not be completed.');
      }
    },
  });
}
