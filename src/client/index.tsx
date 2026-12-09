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
import { flattenDictionary, type LocaleRuntime } from './locale.js';
import type { RpcContext } from './rpc.js';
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
      inject?: (sessionId: string) => Partial<Props>;
    }, component: ComponentType<Props>): Dispose;
  };
  effect(register: () => Dispose): void;
}

export const inject = ['connection', 'locale', 'slots'];

export function apply(ctx: ClientContext) {
  ctx.effect(() => ctx.locale.register(NS, Object.fromEntries(
    Object.entries({ zh, en, ja, de, es, fr, pt, ru }).map(([language, dictionary]) => [language, flattenDictionary(dictionary)]),
  )));
  const t = ctx.locale.bind(NS);
  const store = new FollowUpsStore();

  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = NS;
    style.textContent = FOLLOWUPS_CSS;
    document.head.append(style);
    return () => style.remove();
  });

  ctx.effect(() => ctx.slots.inject('conversation.chat.turnTail', () => ctx.slots.register({
    name: 'conversation.chat.turnTail',
    id: NS,
    order: 20,
    locale: NS,
    inject: (sessionId) => ({ sessionId, ctx, t, store }),
  }, FollowUpBar)));
}
