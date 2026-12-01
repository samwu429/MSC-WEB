import {
  DELIVERY_MODE_LABELS,
  formatTimeRange,
  sessionHeading,
  timeStatus,
  type ExamKind,
  type Locale,
  type ReviewSession,
  type ReviewSessionDetail,
} from '@msc-web/content';
import type { PageContext } from '../../context';
import { StatusChip, fallbackLang, txt } from '../../components/common';
import { Icon } from '../../components/Icon';
import { COMMON, t } from '../../i18n/strings';
import { EXAM_CHIP_LABELS, REVIEWS, materialsCount } from '../strings';

/**
 * Pieces of a review session shared by course cards and the course page, so a session reads the same wherever it
 * appears.
 * 课程卡片与课程页面共用的复习场次组件，使同一场复习在各处的呈现保持一致。
 */

/** The fragment id of a session on its course page, which course cards link to. */
/** 场次在课程页面上的锚点 id，课程卡片会链接到这里。 */
export function sessionAnchor(session: Pick<ReviewSession, 'id'>): string {
  return `session-${session.id}`;
}

export function ExamChip({ exam, locale }: { exam: ExamKind; locale: Locale }) {
  return <span class={`chip chip--${exam}`}>{txt(EXAM_CHIP_LABELS[exam], locale)}</span>;
}

/** Joins the parts of a session's line; the no-break space keeps each dot with the part before it. */
/** 连接场次信息行的各部分；不换行空格让每个圆点紧跟前一部分。 */
const SEPARATOR = '\u00a0· ';

/**
 * Joins a building code or a short word to the room number after it with a no-break space, so a room never splits
 * from its building: "IB 110", "Rm. 2072", "Room #2072", "(DH) 2080", "Level 2". The word has up to four letters, or
 * is Rooms, Level, Floor, Suite or Studio, and may end in a period or a closing bracket; the number has up to six
 * digits and may follow a #. Every other space is still a place to wrap. These limits keep each joined piece narrower
 * than the narrowest session line at the largest browser text size, where a wider piece would be broken inside a word;
 * so a longer number, such as a Zoom meeting ID, stays free to move to the next line, and a word inside an email or a
 * web address ("utmmsc.ca 2072") is never joined. A run of spaces becomes one no-break space, as the browser would
 * collapse it.
 * 用不换行空格把楼号或较短的词与其后的房间号连在一起，房间号因此不会与楼号分开："IB 110"、"Rm. 2072"、"Room #2072"、
 * "(DH) 2080"、"Level 2"。这个词不超过四个字母，或是 Rooms、Level、Floor、Suite、Studio，末尾可带句点或右括号；房间号不超过
 * 六位数字，前面可带 #。其余空格仍可换行。这些限制让连起来的部分在最大的浏览器字号下也比最窄的场次信息行窄，否则它会在词中间被断开；
 * 因此更长的数字（例如 Zoom 会议号）仍可移到下一行，电子邮件地址或网址中的词（"utmmsc.ca 2072"）也不会被连接。
 * 连续的几个空格只换成一个不换行空格，与浏览器合并空格的效果相同。
 */
function keepRoomTogether(place: string): string {
  return place.replace(/(?<![\p{L}\p{N}.@/])((?:\p{L}{1,4}|rooms|level|floor|suite|studio)\.?\)?) +(?=#?\d{1,6}(?!\d))/giu, '$1\u00a0');
}

/**
 * "10月25日 周日 18:30–20:30 · 线下 · IB 110", or the TBA text in place of the time while none is set. The stylesheet
 * keeps the mode on one line and keepRoomTogether keeps a room number with its building, so neither "In person" nor
 * "IB 110" splits, while the rest of the location flows on after its dot. Both are inline text rather than inline
 * blocks: a line may always break after an inline block, even before a no-break space, which would start the next line
 * with a dot, and a browser's find cannot match a phrase that runs into one. The location is editor text, so it
 * carries its own lang when it is shown in the other language.
 * "10月25日 周日 18:30–20:30 · 线下 · IB 110"；尚未设定时间时以 "时间待定" 代替时间。样式表让方式始终排在一行，
 * keepRoomTogether 让房间号紧跟楼号，因此 "In person" 与 "IB 110" 都不会被拆开，地点的其余部分则紧接在圆点之后继续排。
 * 两者都是行内文字而不是行内块：行内块之后总可以换行，即使后面是不换行空格也一样，那样下一行就会以圆点开头；浏览器的查找
 * 也无法匹配跨入行内块的词句。地点是编辑者的文字，以另一种语言显示时带有自己的 lang 属性。
 */
export function SessionWhen({ session, ctx }: { session: ReviewSession; ctx: PageContext }) {
  const { locale } = ctx;
  const time = session.startsAt ? formatTimeRange(session.startsAt, session.endsAt, locale, ctx.currentYear) : t(COMMON, 'timeTba', locale);
  const location = txt(session.location, locale);
  return (
    <p class="session-row__when">
      {time}
      {SEPARATOR}
      <span class="session-row__mode">{txt(DELIVERY_MODE_LABELS[session.mode], locale)}</span>
      {location && (
        <>
          {SEPARATOR}
          <span lang={fallbackLang(session.location, locale)}>{keepRoomTogether(location)}</span>
        </>
      )}
    </p>
  );
}

/**
 * Exam chip, heading and status. The status chip is left out while the time is still to be announced, because the
 * line below already says so. With `headingId` the heading is an h3 that its block can be labelled by.
 * 复习类型标签、标题与状态。时间待定时不显示状态标签，因为下一行已经写明。提供 `headingId` 时标题为 h3，可供所在区块引用为标签。
 */
export function SessionLabel({ session, ctx, headingId }: { session: ReviewSession; ctx: PageContext; headingId?: string }) {
  const { locale } = ctx;
  const status = timeStatus(session.startsAt, session.endsAt, ctx.now);
  const heading = txt(sessionHeading(session), locale);
  return (
    <div class="session-row__label">
      <ExamChip exam={session.exam} locale={locale} />
      {headingId ? <h3 id={headingId}>{heading}</h3> : <span>{heading}</span>}
      {status !== 'tba' && <StatusChip status={status} locale={locale} />}
    </div>
  );
}

/**
 * Register until the session ends (and never once its course is marked `ended`), a materials link when
 * `materialsHref` is given and there are materials, and the recording when one is published.
 * 场次结束前显示报名（课程被标记为 `ended` 后不再显示）；提供 `materialsHref` 且有资料时显示资料链接；发布了回放时显示回放链接。
 */
export function SessionActions(props: { session: ReviewSessionDetail; ctx: PageContext; materialsHref?: string; ended?: boolean }) {
  const { session, ctx, materialsHref } = props;
  const { locale } = ctx;
  const registrationUrl = props.ended || timeStatus(session.startsAt, session.endsAt, ctx.now) === 'past' ? null : session.registrationUrl;
  const showMaterials = materialsHref !== undefined && session.materials.length > 0;
  if (!registrationUrl && !showMaterials && !session.recordingUrl) return null;
  return (
    <div class="session-row__actions">
      {registrationUrl && (
        <a class="btn btn--primary btn--small" href={registrationUrl} target="_blank" rel="noopener noreferrer">
          {t(COMMON, 'register', locale)}
        </a>
      )}
      {showMaterials && (
        <a class="btn btn--ghost btn--small" href={materialsHref}>
          <Icon name="file" />
          {materialsCount(session.materials.length, locale)}
        </a>
      )}
      {session.recordingUrl && (
        <a class="btn btn--ghost btn--small" href={session.recordingUrl} target="_blank" rel="noopener noreferrer">
          <Icon name="video" />
          {t(REVIEWS, 'recording', locale)}
        </a>
      )}
    </div>
  );
}
