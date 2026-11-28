import type { Env } from '../env';
import { pruneApplications } from '../infrastructure/d1/applications';

const DAY_MS = 24 * 60 * 60 * 1000;

/** The application form promises to delete an application six months after it was sent. */
/** 申请表承诺在申请提交六个月后将其删除。 */
export const APPLICATION_RETENTION_DAYS = 180;

/** The rate-limit key is needed for an hour; it is cleared after a day. */
/** 提交限制键只需保留一小时；一天之后即被清除。 */
const CLIENT_KEY_RETENTION_MS = DAY_MS;

/**
 * Daily retention of Department applications, run by the same cron as the media cleanup: applications sent more than
 * 180 days ago are deleted, and the rate-limit key of those sent more than 24 hours ago is cleared. It costs one batch
 * of two statements.
 * 部门申请的每日保留期限处理，与媒体清理由同一个定时任务运行：删除提交超过 180 天的申请，并清除提交超过 24 小时的申请上的提交限制键。
 * 只需一个包含两条语句的批处理。
 */
export async function pruneOldApplications(env: Env, now: Date = new Date()): Promise<void> {
  const sentBefore = new Date(now.getTime() - APPLICATION_RETENTION_DAYS * DAY_MS).toISOString();
  const keysBefore = new Date(now.getTime() - CLIENT_KEY_RETENTION_MS).toISOString();
  const { deleted, keysCleared } = await pruneApplications(env.DB, { sentBefore, keysBefore });
  console.log('[application-retention]', `deleted ${deleted} applications sent before ${sentBefore}; cleared ${keysCleared} rate-limit keys`);
}
