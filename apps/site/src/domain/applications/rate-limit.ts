/**
 * The hourly limit on Department applications from one connection. The site never stores a raw IP address: a client
 * is known by a SHA-256 of its CF-Connecting-IP, the UTC date and a fixed string, so the key changes every day. The
 * key is not a secret: the date is the row's own created_at and the fixed string is in this file, so anyone with the
 * database and this code could recover an IPv4 address by trying every one. That is why no reader ever selects it,
 * and the daily cron clears it at its first run after the application is a day old, so within two days.
 * 同一网络连接提交部门申请的每小时上限。网站从不保存原始 IP 地址：客户端以其 CF-Connecting-IP、UTC 日期与一个固定字符串的 SHA-256 来识别，
 * 因此这个键每天都会变化。这个键并不保密：日期就是该记录自身的 created_at，固定字符串就写在本文件中，因此同时拿到数据库与这份代码的人
 * 可以逐一尝试所有 IPv4 地址，还原出原来的地址。正因如此，任何读取都不会选出这个键，每日定时任务也会在申请满一天后的第一次运行时将其清除，即两天之内。
 */

/**
 * Applications one client may store within an hour. Students on campus Wi-Fi or at a recruitment table may share one
 * public address, so the limit leaves room for a crowd while still stopping a script on one connection.
 * 一个客户端在一小时内最多可以保存的申请数。使用校园 Wi-Fi 或在招新摊位前的学生可能共用同一个公网地址，因此上限为多人同时申请留出余地，
 * 同时仍能挡住在同一连接上运行的脚本。
 */
export const APPLICATIONS_PER_HOUR = 20;

const WINDOW_MS = 60 * 60 * 1000;

/** Mixed into every key, so a key made here never matches one another site makes from the same address and date. */
/** 混入每个键中，因此这里生成的键永远不会与其他网站用相同地址和日期生成的键相同。 */
const KEY_PURPOSE = 'msc-web:apply';

/** The client a request comes from when Cloudflare does not say, such as in a local test. */
/** Cloudflare 没有提供来源时（例如本地测试）所使用的客户端标识。 */
const UNKNOWN_CLIENT = 'unknown';

function utcDate(instant: Date): string {
  return instant.toISOString().slice(0, 10);
}

function hex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** The hex SHA-256 of "<CF-Connecting-IP or unknown>\n<YYYY-MM-DD>\nmsc-web:apply". */
/** "<CF-Connecting-IP 或 unknown>\n<YYYY-MM-DD>\nmsc-web:apply" 的十六进制 SHA-256。 */
export async function applicationClientKey(connectingIp: string | null | undefined, date: string): Promise<string> {
  const client = connectingIp?.trim() || UNKNOWN_CLIENT;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${client}\n${date}\n${KEY_PURPOSE}`));
  return hex(digest);
}

export interface RateLimitWindow {
  key: string;
  windowKeys: readonly [string, string];
  since: string;
  max: number;
}

/**
 * The limit for a request at `now`: the key a new application carries, and the keys it counts within the past hour.
 * An hour that began on the previous UTC day counts that day's key too, so the limit holds across midnight.
 * 在 `now` 时刻到达的请求所适用的上限：新申请携带的键，以及过去一小时内计入的键。若这一小时始于前一个 UTC 日期，
 * 也会计入前一天的键，因此上限在午夜前后同样有效。
 */
export async function applicationRateLimit(connectingIp: string | null | undefined, now: Date): Promise<RateLimitWindow> {
  const since = new Date(now.getTime() - WINDOW_MS);
  const key = await applicationClientKey(connectingIp, utcDate(now));
  const earlier = utcDate(since) === utcDate(now) ? key : await applicationClientKey(connectingIp, utcDate(since));
  return { key, windowKeys: [key, earlier], since: since.toISOString(), max: APPLICATIONS_PER_HOUR };
}
