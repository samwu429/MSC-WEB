import type { PageContext } from '../../context';
import { Bi, BiRichText, MobileOnlyNote } from '../../components/common';
import { COMMON, t } from '../../i18n/strings';
import { APPLY_PATH, sitePath } from '../../routing/paths';
import { HOME } from '../strings';

/**
 * The closing band: how to join, the way into the member network, and, while Department applications are open, the
 * application form beside it as the band's second button.
 * 页面末尾的色带：如何加入、成员网络入口；开放部门申请期间，旁边还有通往申请表的第二个按钮。
 */
export function JoinBandSection({ ctx }: { ctx: PageContext }) {
  const { locale, settings } = ctx;
  return (
    <section class="cta-band" aria-labelledby="home-join">
      <div class="container cta-band__inner">
        <div>
          <h2 id="home-join">
            <Bi text={HOME.joinTitle} />
          </h2>
          <BiRichText text={settings.join.text} class="section-lead" />
        </div>
        <div class="cta-band__action">
          <div class="btn-row">
            <a class="btn btn--primary" href={ctx.links.memberApp}>
              {t(COMMON, 'memberNetwork', locale)}
            </a>
            {settings.applications.open && (
              <a class="btn btn--ghost" href={sitePath(APPLY_PATH)}>
                {t(COMMON, 'navApply', locale)}
              </a>
            )}
          </div>
          <MobileOnlyNote />
        </div>
      </div>
    </section>
  );
}
