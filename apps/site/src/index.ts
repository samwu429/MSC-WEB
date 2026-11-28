import type { Env } from './env';
import { app } from './http/app';
import { pruneOldApplications } from './scheduled/application-retention';
import { cleanUpUnusedMedia } from './scheduled/media-cleanup';

export default {
  fetch: app.fetch,
  // The daily cron: two independent jobs, so one failing never stops the other.
  // 每日定时任务：两项相互独立的工作，其中一项失败不会影响另一项。
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(cleanUpUnusedMedia(env));
    ctx.waitUntil(pruneOldApplications(env));
  },
} satisfies ExportedHandler<Env>;
