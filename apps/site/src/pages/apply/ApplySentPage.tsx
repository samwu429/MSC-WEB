import type { PageContext } from '../context';
import type { PageMeta } from '../layout/Document';
import { PageHero } from '../components/common';
import { COMMON, t } from '../i18n/strings';
import { sitePath } from '../routing/paths';
import { APPLY } from './strings';

/** The page is only reached after sending an application, so search engines leave it out. */
/** 只有提交申请之后才会到达这个页面，因此不让搜索引擎收录。 */
export function applySentMeta(ctx: PageContext): PageMeta {
  return { title: t(APPLY, 'sentTitle', ctx.locale), description: t(APPLY, 'sentText', ctx.locale), noindex: true };
}

/**
 * /apply/sent, where the form sends a student once their application is stored: what happens next, and the way home.
 * /apply/sent：申请保存后表单跳转到这里，说明接下来会发生什么，并提供回到首页的链接。
 */
export function ApplySentPage({ ctx }: { ctx: PageContext }) {
  return (
    <PageHero eyebrow={t(APPLY, 'heroEyebrow', ctx.locale)} title={APPLY.sentTitle} lead={APPLY.sentText}>
      <div class="btn-row page-hero__actions">
        <a class="btn btn--gold" href={sitePath('/')}>
          {t(COMMON, 'backHome', ctx.locale)}
        </a>
      </div>
    </PageHero>
  );
}
