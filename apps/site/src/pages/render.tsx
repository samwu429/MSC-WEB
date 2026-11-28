import type { Context } from 'hono';
import type { AppEnv } from '../http/context';
import type { PageContext } from './context';
import { Document, type PageMeta } from './layout/Document';

/** Public pages change only when an officer saves; a minute of browser caching keeps them fast and fresh enough. */
/** 公开页面只在干部保存时才会变化；浏览器缓存一分钟，既快又足够新。 */
export const PAGE_CACHE_CONTROL = 'public, max-age=60, stale-while-revalidate=300';

/**
 * The statuses a page is rendered with: 200 for a page, and the answers the application form gives (400 for answers to
 * fix, 403 for a refused submission, 413 for one too large to read, 429 for too many from one connection) besides 404
 * and 500. Only 200 is cached.
 * 渲染页面时使用的状态码：页面为 200；除 404 与 500 外，还有申请表的各种答复（400 需要修改，403 拒绝提交，413 内容过大无法读取，
 * 429 同一网络提交过多）。只有 200 会被缓存。
 */
export type PageStatus = 200 | 400 | 403 | 404 | 413 | 429 | 500;

/**
 * Renders a page inside the site shell. `body` is the page's own content between header and footer.
 * 在网站外壳中渲染一个页面。`body` 是页眉与页脚之间的页面内容。
 */
export async function renderPage(c: Context<AppEnv>, ctx: PageContext, meta: PageMeta, body: unknown, status: PageStatus = 200): Promise<Response> {
  const html = await (
    <Document ctx={ctx} meta={meta}>
      {body}
    </Document>
  ).toString();
  return c.html(`<!doctype html>${html}`, status, {
    'cache-control': status === 200 ? PAGE_CACHE_CONTROL : 'no-store',
  });
}
