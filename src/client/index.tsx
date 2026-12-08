import type { ComponentType } from 'react';
import de from '../../locale/de.json' with { type: 'json' };
import en from '../../locale/en.json' with { type: 'json' };
import es from '../../locale/es.json' with { type: 'json' };
import fr from '../../locale/fr.json' with { type: 'json' };
import ja from '../../locale/ja.json' with { type: 'json' };
import pt from '../../locale/pt.json' with { type: 'json' };
import ru from '../../locale/ru.json' with { type: 'json' };
import zh from '../../locale/zh.json' with { type: 'json' };
import { FollowUpBar } from './FollowUpBar.js';
import { COMMAND_NAME, FollowUpsIcon, refreshedTurn, registerCommandFace, type CommandScope } from './command.js';
import { flattenDictionary, type LocaleRuntime } from './locale.js';
import type { RpcContext } from './rpc.js';
import { FollowUpsSettingsSection } from './settings.js';
import { FollowUpsStore } from './store.js';
import { FOLLOWUPS_CSS } from './styles.js';

const NS = 'dsh-followups';
type Dispose = () => void;

interface ClientContext extends RpcContext {
  locale: LocaleRuntime;
  slots: {
    inject(name: string, register: () => Dispose): Dispose;
    register<Props>(definition: {
      name: string;
      id: string;
      locale: string;
      order?: number;
      label?: () => string;
      inject?: (sessionId: string) => Partial<Props>;
    }, component: ComponentType<Props>): Dispose;
  };
  effect(register: () => Dispose): void;
  inject?(ids: string[], apply: (scope: CommandScope) => void): void;
  on?(event: 'command/executed', handler: (sessionId: string, name: string, result?: { kind: string; text?: string }) => void): void;
}

export const inject = ['connection', 'locale', 'slots'];

export function apply(ctx: ClientContext) {
  ctx.effect(() => ctx.locale.register(NS, Object.fromEntries(
    Object.entries({ zh, en, ja, de, es, fr, pt, ru }).map(([language, dictionary]) => [language, flattenDictionary(dictionary)]),
  )));
  const t = ctx.locale.bind(NS);
  const store = new FollowUpsStore(ctx);

  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = NS;
    style.textContent = FOLLOWUPS_CSS;
    document.head.append(style);
    return () => style.remove();
  });

  ctx.effect(() => ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section', id: NS, order: 27, label: () => t('settings.nav'), locale: NS,
    inject: () => ({ ctx, t, store }),
  }, FollowUpsSettingsSection)));
  ctx.effect(() => ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
    name: 'settings.section.icon', id: NS, locale: NS,
  }, ({ size }: { size?: number }) => <FollowUpsIcon size={size ?? 16} />)));
  ctx.effect(() => ctx.slots.inject('conversation.chat.turnTail', () => ctx.slots.register({
    name: 'conversation.chat.turnTail', id: NS, order: 20, locale: NS,
    inject: (sessionId) => ({ sessionId, ctx, t, store }),
  }, FollowUpBar)));

  registerCommandFace(ctx, t);
  ctx.on?.('command/executed', (sessionId, name, result) => {
    if (name !== COMMAND_NAME || result?.kind !== 'success') return;
    const turn = refreshedTurn(name, result);
    if (turn !== undefined && sessionId) store.reloadTurn(sessionId, turn);
    else {
      void store.loadSettings(true).catch(() => undefined);
      store.cacheChanged();
    }
  });
}
