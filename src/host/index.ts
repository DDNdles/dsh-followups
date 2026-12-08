import type { Context } from '@deepseek-ai/cordis';
import Schema from '@deepseek-ai/schemastery';
import { registerFollowUpsCommand } from './command.js';
import { FollowUpsRpcService } from './rpc.js';
import { FollowUpsService } from './service.js';

export const name = 'dsh-followups';
export const inject = ['llm', 'typertGateway'];
export const Config = Schema.object({
  dataDir: Schema.string().default(''),
});

export function apply(ctx: Context, config: { dataDir?: string } = {}): void {
  const service = new FollowUpsService(ctx, config.dataDir);

  ctx.effect(() => () => service.dispose(), 'dsh-followups: cancel background generation');
  ctx.on('session/event', (session, event) => service.onSessionEvent(session, event));
  ctx.on('session/disposed', (session) => service.onSessionDisposed(session));
  ctx.inject(['commands'], (child) => {
    child.effect(() => registerFollowUpsCommand(child, service), 'dsh-followups: /followups command');
  });

  new FollowUpsRpcService(ctx, service);
}
