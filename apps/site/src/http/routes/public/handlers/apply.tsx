import type { Context } from 'hono';
import { validateApplication, type Locale } from '@msc-web/content';
import { applicationRateLimit } from '../../../../domain/applications/rate-limit';
import { storeApplication } from '../../../../infrastructure/d1/applications';
import { ApplyPage, applyMeta, type ApplyView } from '../../../../pages/apply/ApplyPage';
import { ApplySentPage, applySentMeta } from '../../../../pages/apply/ApplySentPage';
import { EMPTY_APPLICATION_FORM, honeypotFilled, readApplicationForm } from '../../../../pages/apply/form';
import { loadPageContext, type PageContext } from '../../../../pages/context';
import { renderPage, type PageStatus } from '../../../../pages/render';
import { APPLY_SENT_PATH } from '../../../../pages/routing/paths';
import type { AppEnv } from '../../../context';
import { HttpError, payloadTooLarge } from '../../../errors';
import { readBoundedBytes } from '../../../request/body';
import type { PageHandler } from '../page-handler';

/**
 * The largest form body read: well above the longest real application (a 1,000-character introduction of emoji,
 * percent-encoded, with every other field at its limit, stays under 15 KB), and small enough that reading it is cheap.
 * 读取的表单请求体上限：远高于最长的真实申请（自我介绍为 1000 个表情符号并经百分号编码、其他字段都达到上限时，仍不到 15 KB），
 * 同时又足够小，读取的代价很低。
 */
export const MAX_APPLICATION_BYTES = 16 * 1024;

function renderApply(c: Context<AppEnv>, ctx: PageContext, view: ApplyView, status: PageStatus = 200): Promise<Response> {
  return renderPage(c, ctx, applyMeta(ctx), <ApplyPage ctx={ctx} view={view} />, status);
}

/** GET /apply: the empty form, or the notice that applications are closed. */
/** GET /apply：空白的申请表，或暂不接受申请的提示。 */
export const applyPage: PageHandler = async (c, locale) => {
  const ctx = await loadPageContext(c, locale);
  return renderApply(c, ctx, ctx.settings.applications.open ? { kind: 'form', values: EMPTY_APPLICATION_FORM, issues: [] } : { kind: 'closed' });
};

/** GET /apply/sent: the thank-you page after an application is stored. */
/** GET /apply/sent：申请保存后的致谢页面。 */
export const applySentPage: PageHandler = async (c, locale) => {
  const ctx = await loadPageContext(c, locale);
  return renderPage(c, ctx, applySentMeta(ctx), <ApplySentPage ctx={ctx} />);
};

/**
 * Whether a browser says the form was sent from another site. A request without Origin is not refused for that. A
 * browser that hides the origin, as some privacy settings make it do, sends Origin "null"; such a form is accepted
 * only when the browser's Sec-Fetch-Site says it was sent from this site's own page.
 * 浏览器是否表明表单来自其他网站。没有 Origin 的请求不会因此被拒绝。隐藏来源的浏览器（某些隐私设置会这样做）会发送 Origin "null"；
 * 只有当浏览器的 Sec-Fetch-Site 表明表单来自本站自己的页面时，这样的提交才会被接受。
 */
function fromAnotherSite(c: Context<AppEnv>): boolean {
  const origin = c.req.header('origin');
  if (origin === undefined || origin === new URL(c.req.url).origin) return false;
  return !(origin === 'null' && c.req.header('sec-fetch-site') === 'same-origin');
}

/** The body as text, or null when it is larger than MAX_APPLICATION_BYTES, by its declared length or by what arrives. */
/** 以文字形式返回请求体；若其声明的长度或实际到达的内容超过 MAX_APPLICATION_BYTES，则返回 null。 */
async function readFormText(c: Context<AppEnv>): Promise<string | null> {
  try {
    const bytes = await readBoundedBytes(c.req.raw, MAX_APPLICATION_BYTES, () => payloadTooLarge('申请内容过大'));
    return new TextDecoder().decode(bytes);
  } catch (error) {
    if (error instanceof HttpError && error.status === 413) return null;
    throw error;
  }
}

/**
 * POST /apply. In order: a form sent from another site is refused (403), a body over 16 KB is refused (413), a
 * closed form refuses every submission (403), a filled honeypot gets the success answer and stores nothing, answers
 * that need fixing come back with the form (400), and a connection that stored APPLICATIONS_PER_HOUR (20) applications
 * in the past hour is asked to wait (429). Otherwise the application is stored, with no change log row, and the browser is sent to
 * /apply/sent with 303, so a reload never sends it again.
 * POST /apply。依次处理：来自其他网站的表单被拒绝（403）；超过 16 KB 的请求体被拒绝（413）；申请关闭时拒绝所有提交（403）；
 * 填写了蜜罐字段的提交得到与成功相同的答复，但不保存任何内容；需要修改的回答连同表单一起退回（400）；过去一小时内已保存 APPLICATIONS_PER_HOUR（20）份申请的网络连接
 * 需要稍后再试（429）。否则保存申请（不写修改日志），并以 303 把浏览器转到 /apply/sent，刷新页面也不会重复提交。
 */
export async function submitApplication(c: Context<AppEnv>, locale: Locale): Promise<Response> {
  const now = new Date();
  if (fromAnotherSite(c)) return renderApply(c, await loadPageContext(c, locale, now), { kind: 'refused', reason: 'origin' }, 403);
  const text = await readFormText(c);
  if (text === null) return renderApply(c, await loadPageContext(c, locale, now), { kind: 'refused', reason: 'too_large' }, 413);

  const ctx = await loadPageContext(c, locale, now);
  if (!ctx.settings.applications.open) return renderApply(c, ctx, { kind: 'closed' }, 403);

  const form = new URLSearchParams(text);
  if (honeypotFilled(form)) return c.redirect(APPLY_SENT_PATH, 303);

  const values = readApplicationForm(form);
  const result = validateApplication(values);
  if (!result.ok) return renderApply(c, ctx, { kind: 'form', values, issues: result.issues }, 400);

  const limit = await applicationRateLimit(c.req.header('cf-connecting-ip'), now);
  const stored = await storeApplication(c.env.DB, result.value, limit, now);
  if (stored.outcome === 'limited') return renderApply(c, ctx, { kind: 'form', values, issues: [], rateLimited: true }, 429);
  return c.redirect(APPLY_SENT_PATH, 303);
}
