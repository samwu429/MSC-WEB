import { dateBadge, localeTag, mediaUrl, pickText, type Locale, type LocalizedText, type TimeStatus } from '@msc-web/content';
import { COMMON, t } from '../i18n/strings';
import { Icon, type IconName } from './Icon';
import { RichText } from './RichText';

/**
 * Small building blocks shared by every page: bilingual text, section headings, empty states, chips, date badges,
 * meta lines and images from the media store.
 * 各页面共用的小组件：双语文字、板块标题、空状态、标签、日期徽章、信息行以及来自媒体库的图片。
 */

/**
 * Text a page shows. A plain string is shown as written, in English only (Our People, buttons, short labels); both
 * languages show the English with the Chinese beneath it in small light type.
 * 页面显示的文字。普通字符串按原样只显示英文（"我们的团队"、按钮、简短标签）；两种语言则显示英文，并在其下方以浅色小字附上中文。
 */
export type Copy = string | LocalizedText;

/** The English of a text, or the Chinese with its lang when no English was written, and the Chinese to show beneath. */
/** 文字的英文；未写英文时改用中文并带上 lang；以及要附在下方的中文。 */
function sides(text: LocalizedText): { main: string; mainLang?: string; zh: string } {
  const en = text.en.trim();
  const zh = text.zh.trim();
  if (!en) return { main: zh, mainLang: zh ? 'zh-CN' : undefined, zh: '' };
  return { main: en, zh: zh && zh !== en ? zh : '' };
}

/** A heading or label: the English, then the Chinese on its own line in small light type. */
/** 标题或标签：英文，下面另起一行以浅色小字显示中文。 */
export function Bi({ text }: { text: Copy }) {
  if (typeof text === 'string') return <>{text}</>;
  const { main, mainLang, zh } = sides(text);
  return (
    <>
      {mainLang ? <span lang={mainLang}>{main}</span> : main}
      {zh && (
        <span class="zh" lang="zh-CN">
          {zh}
        </span>
      )}
    </>
  );
}

/** A paragraph: the English, then the same paragraph in Chinese in small light type. */
/** 段落：英文，然后以浅色小字显示同一段的中文。 */
export function BiText({ text, class: className }: { text: Copy; class?: string }) {
  if (typeof text === 'string') return text ? <p class={className}>{text}</p> : null;
  const { main, mainLang, zh } = sides(text);
  if (!main) return null;
  return (
    <>
      <p class={className} lang={mainLang}>
        {main}
      </p>
      {zh && (
        <p class={className ? `${className} zh-text` : 'zh-text'} lang="zh-CN">
          {zh}
        </p>
      )}
    </>
  );
}

/** Editor text with paragraphs and links: the English, then the Chinese in small light type. */
/** 带段落与链接的编辑者文字：英文，然后以浅色小字显示中文。 */
export function BiRichText({ text, class: className = 'prose' }: { text: LocalizedText; class?: string }) {
  const { main, mainLang, zh } = sides(text);
  return (
    <>
      <RichText text={main} class={className} lang={mainLang} />
      {zh && <RichText text={zh} class={`${className} zh-text`} lang="zh-CN" />}
    </>
  );
}

/** The University of Toronto's Code of Behaviour on Academic Matters (effective July 1, 2025), served with the site. */
/** 多伦多大学《学术行为守则》（2025 年 7 月 1 日起生效），随网站一起提供。 */
export const CODE_OF_BEHAVIOUR_PDF = '/static/docs/code-of-behaviour-on-academic-matters.pdf';

/** The link to the Code, under every academic integrity note on the site. */
/** 指向守则的链接，位于网站上每一处学术诚信说明之下。 */
export function CodeOfBehaviourLink() {
  return (
    <a class="doc-link" href={CODE_OF_BEHAVIOUR_PDF} type="application/pdf" target="_blank" rel="noopener">
      <Icon name="file" />
      <span>
        <Bi text={COMMON.codeOfBehaviour} />
      </span>
    </a>
  );
}

/** UTMMSC's page on the University of Toronto's Student Organization Portal, which lists it as a Recognized Student Group. */
/** UTMMSC 在多伦多大学学生组织门户（SOP）上的页面，学校在那里将其列为认可的学生社团。 */
export const SOP_GROUP_URL = 'https://sop.utoronto.ca/group/mandarin-scholars-coalition-at-the-university-of-toronto-mississaugautmmsc/';

/** The link to the University's listing of UTMMSC, in the footer of every page and on the About page. */
/** 指向学校所列 UTMMSC 页面的链接，位于每个页面的页脚以及关于页面。 */
export function RecognitionLink() {
  return (
    <a class="doc-link" href={SOP_GROUP_URL} target="_blank" rel="noopener noreferrer">
      <Icon name="external" />
      <span>
        <Bi text={COMMON.recognitionLink} />
      </span>
    </a>
  );
}

/**
 * An email address that may wrap after its last @ sign, so a narrow column shows "name@" over the domain instead of
 * running past its edge. The break adds no character, so a copied address stays whole. It is hidden from screen
 * readers, because Chrome would otherwise name a link that holds it with a space after the @.
 * 一个电子邮件地址，可以在最后一个 @ 之后换行：较窄的栏中显示为 "name@" 在上、域名在下，而不会超出栏的边缘。换行不加入任何字符，
 * 因此复制出的地址仍然完整。换行点对读屏软件隐藏，否则 Chrome 会给包含它的链接起一个在 @ 之后多出空格的名称。
 */
export function EmailText({ email }: { email: string }) {
  const split = email.lastIndexOf('@') + 1;
  if (split === 0) return <>{email}</>;
  return (
    <>
      {email.slice(0, split)}
      <wbr aria-hidden="true" />
      {email.slice(split)}
    </>
  );
}

/** A mailto link that shows its address as EmailText. */
/** 以 EmailText 显示地址的 mailto 链接。 */
export function EmailLink({ email }: { email: string }) {
  return (
    <a href={`mailto:${email}`}>
      <EmailText email={email} />
    </a>
  );
}

/** The note shown beside links into the member network: it has been made for phone screens only. */
/** 成员网络链接旁的说明：成员网络只适配了手机屏幕。 */
export function MobileOnlyNote() {
  return (
    <p class="mobile-note">
      <Icon name="phone" />
      <span>
        <Bi text={COMMON.memberNetworkMobileOnly} />
      </span>
    </p>
  );
}

/**
 * A section's heading: eyebrow, h2 and lead, with an optional link at the side. Anything else that belongs under the
 * lead, such as a quiet link, comes as children.
 * 板块标题：眉标、h2 与导语，旁边可带一个链接。其他应位于导语之下的内容（例如一个低调的链接）以 children 传入。
 */
export function SectionHeading(props: { eyebrow?: string; title: Copy; lead?: Copy; link?: { href: string; label: string }; id?: string; children?: unknown }) {
  return (
    <div class="section-head">
      <div>
        {props.eyebrow && <div class="eyebrow">{props.eyebrow}</div>}
        <h2 class="section-title" id={props.id}>
          <Bi text={props.title} />
        </h2>
        {props.lead && <BiText text={props.lead} class="section-lead" />}
        {props.children}
      </div>
      {props.link && (
        <a class="section-link link-arrow" href={props.link.href}>
          {props.link.label}
          <Icon name="arrow" />
        </a>
      )}
    </div>
  );
}

export function PageHero(props: { eyebrow?: string; title: Copy; lead?: Copy; children?: unknown }) {
  return (
    <header class="page-hero">
      <div class="container">
        {props.eyebrow && <div class="eyebrow">{props.eyebrow}</div>}
        <h1 class="page-hero__title">
          <Bi text={props.title} />
        </h1>
        {props.lead && <BiText text={props.lead} class="page-hero__lead" />}
        {props.children}
      </div>
    </header>
  );
}

export function EmptyState(props: { title: Copy; text?: Copy }) {
  return (
    <div class="empty">
      <strong>
        <Bi text={props.title} />
      </strong>
      {props.text && (
        <span>
          <Bi text={props.text} />
        </span>
      )}
    </div>
  );
}

export function MetaItem(props: { icon: IconName; text: string; lang?: string }) {
  return (
    <span class="meta__item" lang={props.lang}>
      <Icon name={props.icon} />
      <span>{props.text}</span>
    </span>
  );
}

export function DateBox(props: { date: string; locale: Locale }) {
  const badge = dateBadge(props.date, props.locale);
  return (
    <span class="datebox">
      <span class="datebox__month">{badge.month}</span>
      <span class="datebox__day">{badge.day}</span>
    </span>
  );
}

const STATUS_LABEL: Record<TimeStatus, keyof typeof COMMON> = {
  upcoming: 'upcoming',
  ongoing: 'happeningNow',
  past: 'past',
  tba: 'timeTba',
};

export function StatusChip(props: { status: TimeStatus; locale: Locale }) {
  return <span class={`chip chip--${props.status}`}>{t(COMMON, STATUS_LABEL[props.status], props.locale)}</span>;
}

/** An uploaded image, lazily loaded unless it is above the fold. */
/** 上传的图片；除非位于首屏，否则延迟加载。 */
export function MediaImage(props: { mediaKey: string; alt: string; lang?: string; class?: string; eager?: boolean; width?: number; height?: number }) {
  return (
    <img
      class={props.class}
      src={mediaUrl(props.mediaKey)}
      alt={props.alt}
      lang={props.lang}
      loading={props.eager ? 'eager' : 'lazy'}
      decoding="async"
      width={props.width}
      height={props.height}
    />
  );
}

/** Text in the visitor's language, falling back to the other one. */
/** 访问者语言的文字，缺失时改用另一种语言。 */
export function txt(text: LocalizedText, locale: Locale): string {
  return pickText(text, locale);
}

/**
 * The lang attribute for an element showing txt(text, locale): the other language's tag when the text fell back
 * to it, so screen readers switch voice, and undefined otherwise, which leaves the attribute out.
 * 显示 txt(text, locale) 的元素的 lang 属性：文字改用了另一种语言时为该语言的标签，读屏软件因此会切换发音；
 * 否则为 undefined，属性不会输出。
 */
export function fallbackLang(text: LocalizedText, locale: Locale): string | undefined {
  const other: Locale = locale === 'zh' ? 'en' : 'zh';
  return !text[locale].trim() && text[other].trim() ? localeTag(other) : undefined;
}
