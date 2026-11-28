import type { ApplicationIssue, LocalizedText } from '@msc-web/content';
import type { PageContext } from '../context';
import type { PageMeta } from '../layout/Document';
import { Icon } from '../components/Icon';
import { Bi, BiText, PageHero } from '../components/common';
import { t } from '../i18n/strings';
import { ABOUT_DEPARTMENTS_PATH, APPLY_PATH, sitePath } from '../routing/paths';
import { ApplicationForm } from './ApplicationForm';
import type { ApplicationFormValues } from './form';
import { APPLY } from './strings';

/**
 * What /apply shows below its hero: the form (empty, or sent back with what needs fixing or with the rate limit
 * message), the notice that applications are closed, or the notice for a submission the server refused to read.
 * /apply 在页首下方显示的内容：申请表（空白的，或带着需要修改的内容或提交上限提示退回的），暂不接受申请的提示，或服务器拒绝读取的提交所对应的提示。
 */
export type ApplyView =
  | { kind: 'form'; values: ApplicationFormValues; issues: readonly ApplicationIssue[]; rateLimited?: boolean }
  | { kind: 'closed' }
  | { kind: 'refused'; reason: 'origin' | 'too_large' };

export function applyMeta(ctx: PageContext): PageMeta {
  return { title: t(APPLY, 'heroTitle', ctx.locale), description: t(APPLY, 'heroLead', ctx.locale) };
}

/** The hero of every /apply page, with the quiet link to what each Department does on the About page. */
/** 每个 /apply 页面的页首，附有一个指向关于页面中各部门职能的低调链接。 */
function ApplyHero({ ctx }: { ctx: PageContext }) {
  return (
    <PageHero eyebrow={t(APPLY, 'heroEyebrow', ctx.locale)} title={APPLY.heroTitle} lead={APPLY.heroLead}>
      <a class="doc-link page-hero__more" href={sitePath(ABOUT_DEPARTMENTS_PATH)}>
        <Icon name="arrow" />
        <span>
          <Bi text={APPLY.departmentsLink} />
        </span>
      </a>
    </PageHero>
  );
}

function ClosedNotice() {
  return (
    <div class="notice" role="note">
      <Icon name="calendar" />
      <div>
        <strong>
          <Bi text={APPLY.closedTitle} />
        </strong>
        <BiText text={APPLY.closedText} />
      </div>
    </div>
  );
}

const REFUSALS: Record<'origin' | 'too_large', { title: LocalizedText; text: LocalizedText }> = {
  origin: { title: APPLY.originTitle, text: APPLY.originText },
  too_large: { title: APPLY.tooLargeTitle, text: APPLY.tooLargeText },
};

/** A submission the server would not read: what happened, and the way back to the form. */
/** 服务器拒绝读取的提交：说明发生了什么，并提供返回申请表的链接。 */
function RefusedNotice({ reason }: { reason: 'origin' | 'too_large' }) {
  const refusal = REFUSALS[reason];
  return (
    <div class="notice notice--error" role="alert">
      <Icon name="alert" />
      <div>
        <strong>
          <Bi text={refusal.title} />
        </strong>
        <BiText text={refusal.text} />
        <a class="doc-link" href={sitePath(APPLY_PATH)}>
          <Icon name="arrow" />
          <span>
            <Bi text={APPLY.backToForm} />
          </span>
        </a>
      </div>
    </div>
  );
}

/**
 * /apply: the hero, then the form at most 640px wide on a white page, or the notice that takes its place.
 * /apply：页首，然后是白色页面上最宽 640px 的申请表，或代替申请表显示的提示。
 */
export function ApplyPage({ ctx, view }: { ctx: PageContext; view: ApplyView }) {
  return (
    <>
      <ApplyHero ctx={ctx} />
      <div class="section">
        <div class="container">
          {view.kind === 'form' && <ApplicationForm ctx={ctx} values={view.values} issues={view.issues} rateLimited={view.rateLimited ?? false} />}
          {view.kind === 'closed' && (
            <div class="form">
              <ClosedNotice />
            </div>
          )}
          {view.kind === 'refused' && (
            <div class="form">
              <RefusedNotice reason={view.reason} />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
