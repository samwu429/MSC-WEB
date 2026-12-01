import { describe, expect, it } from 'vitest';
import { SITE_CSS } from './site-css';

/** Every rule of the stylesheet, including those inside media queries, as its selector and declarations. */
/** 样式表中的每条规则（包括媒体查询中的规则），以选择器与声明表示。 */
function rules(): { selector: string; body: string }[] {
  return [...SITE_CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector = '', body = '']) => ({ selector: selector.trim(), body: body.trim() }));
}

/** The rules inside @media print, one per line as written. */
/** @media print 中的规则，与源码一样每行一条。 */
function printBlock(): string {
  return /@media print \{\n([\s\S]*?)\n\}/.exec(SITE_CSS)?.[1] ?? '';
}

/** The value of a colour token on :root, such as "#b42318" for --red-700. */
/** :root 上某个颜色变量的值，例如 --red-700 为 "#b42318"。 */
function token(name: string): string {
  const value = new RegExp(`${name}: (#[0-9a-f]{6});`).exec(SITE_CSS)?.[1];
  if (!value) throw new Error(`no colour token ${name}`);
  return value;
}

/** The WCAG contrast ratio of two #rrggbb colours. */
/** 两个 #rrggbb 颜色之间的 WCAG 对比度。 */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
      const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
      return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

describe('site stylesheet', () => {
  it('keeps anchor targets clear of the sticky header', () => {
    const header = /\.site-header__inner \{[^}]*min-height: (\d+)px/.exec(SITE_CSS);
    const padding = /html \{[^}]*scroll-padding-top: (\d+)px/.exec(SITE_CSS);
    expect(header).not.toBeNull();
    expect(padding).not.toBeNull();
    expect(Number(padding?.[1])).toBeGreaterThan(Number(header?.[1]));
  });

  it('styles the footer column titles at the h2 level the footer uses', () => {
    expect(SITE_CSS).toContain('.footer-col h2 {');
    expect(SITE_CSS).not.toContain('.footer-col h3');
  });

  it('gives the footer contact column room for the email and wraps long footer text instead of scrolling the page sideways', () => {
    // From 860px the footer has four columns; without contact details it has three, and the brand keeps the 2fr it had
    // before. The brand's min-content track is its lockup on one line, which only these grids need: below 860px the
    // footer is one column, where a lockup that cannot wrap could only widen the page.
    // 从 860px 起页脚有四栏；没有联系方式时只有三栏，品牌一栏保留原来的 2fr。品牌一栏的 min-content 轨道就是单行的标志，只有这些网格需要它：
    // 860px 以下页脚只有一栏，无法换行的标志只会把页面撑宽。
    expect(SITE_CSS).toMatch(
      /@media \(min-width: 860px\) \{\n {2}\.footer-grid \{ grid-template-columns: minmax\(min-content, 1\.5fr\) repeat\(2, minmax\(0, 1fr\)\) minmax\(0, 1\.5fr\); \}\n {2}\.footer-grid:not\(:has\(> :nth-child\(4\)\)\) \{ grid-template-columns: minmax\(0, 2fr\) repeat\(3, minmax\(0, 1fr\)\); \}\n {2}\.footer-brand \.brand__sub \{ white-space: nowrap; \}\n\}/,
    );
    expect(SITE_CSS.match(/\.footer-brand \.brand__sub \{/g)).toHaveLength(1);
    // The tagline can break anywhere, so it never sets the brand's track.
    // 标语可以在任意位置断行，因此不会决定品牌一栏的宽度。
    for (const selector of ['.footer-brand p', '.footer-col li > a, .footer-col li > span']) {
      expect(rules().find((rule) => rule.selector === selector)?.body).toContain('overflow-wrap: anywhere;');
    }
  });

  it("keeps the monogram a person's own page draws for a missing photo, and scopes the tiles' monogram rules under the tile", () => {
    const monogram = rules().filter((rule) => rule.selector.includes('.person__monogram'));
    // The profile page's .profile__photo.person__monogram: large centred initials, and smaller on phones.
    // 个人页面的 .profile__photo.person__monogram：居中的大号姓名首字，手机上略小。
    expect(monogram.filter((rule) => rule.selector === '.person__monogram').map((rule) => rule.body)).toEqual([
      'display: grid; place-items: center; width: 100%; aspect-ratio: 4 / 5; background: var(--purple-100); color: var(--purple-700); font-size: 3.2rem; font-weight: 800; letter-spacing: 0.04em;',
      'font-size: 2.4rem;',
    ]);
    const tile = monogram.filter((rule) => rule.selector !== '.person__monogram');
    expect(tile.length).toBeGreaterThan(0);
    for (const rule of tile) expect(rule.selector).toMatch(/^\.person[ :]/);
    expect(SITE_CSS).toMatch(/\n\.profile__photo \{[^}]*aspect-ratio: 4 \/ 5;[^}]*border-bottom: 4px solid var\(--purple-700\);/);
  });

  it('draws everyone in Our People as one tile, with a gold ring around the whole tile on keyboard focus', () => {
    expect(SITE_CSS).toContain('.person__link:focus-visible::after { outline: 3px solid var(--gold-500);');
    expect(SITE_CSS).toContain('.people-grid--advisors .person__title { color: var(--muted); font-weight: 400;');
    // An advisor's credential and affiliation share a colour and size, so a wider gap keeps them from reading as one paragraph.
    // 顾问的头衔与单位颜色、字号相同，因此用更大的间距避免两者读成一段话。
    expect(SITE_CSS).toContain('.people-grid--advisors .person__affiliation { margin-top: 6px; }');
    for (const gone of ['.portraits', '.person--', '.offices', '.departments', '.department', '.person__duties']) {
      expect(SITE_CSS, gone).not.toContain(gone);
    }
  });

  it('keeps four tiles on one tablet line and breaks the group sizes that would end with one tile alone into even rows', () => {
    // Below 753px the tiles shrink a little so that four still fit, instead of wrapping four as 2+2.
    // 窄于 753px 时方块略微缩小，四个仍能排在一行，而不是排成 2+2。
    expect(SITE_CSS).toContain('.people-grid { --tile: min(160px, calc((100vw - 65px - 3 * var(--gap)) / 4)); }');
    expect(SITE_CSS).not.toContain('.people-grid:has(> :nth-child(4)):not(:has(> :nth-child(5)))');
    // 5 and 9 where four fit on a line, 6, 11, 12 and 16 where five fit, and 13 where six fit.
    // 每行放得下四个时的 5 与 9，放得下五个时的 6、11、12 与 16，以及放得下六个时的 13。
    const counts = [
      [5, 6],
      [6, 7],
      [9, 10],
      [11, 13],
      [13, 14],
      [16, 17],
    ] as const;
    for (const [count, next] of counts) {
      expect(SITE_CSS, `${count}`).toContain(`.people-grid:has(> :nth-child(${count})):not(:has(> :nth-child(${next})))`);
    }
  });

  it('draws form controls full width, at least 44px tall in 16px text so phones do not zoom, with a border that reads against white', () => {
    const control = rules().find((rule) => rule.selector === '.form__control');
    expect(control?.body).toContain('width: 100%;');
    expect(control?.body).toContain('min-height: 44px;');
    expect(control?.body).toContain('font-size: 16px;');
    const border = /border: 1px solid var\((--[a-z0-9-]+)\);/.exec(control?.body ?? '')?.[1];
    expect(border).toBeDefined();
    // Non-text contrast (WCAG 1.4.11): the edge of a field must read at 3:1 against the page.
    // 非文本对比度（WCAG 1.4.11）：输入框的边框与页面的对比度必须达到 3:1。
    expect(contrast(token(border ?? ''), '#ffffff')).toBeGreaterThanOrEqual(3);
  });

  it('rings keyboard focus in deep purple on the gold join band, where the gold ring would not show', () => {
    // The site's gold focus ring is the band's own colour, so the band draws it in purple instead (WCAG 2.4.7).
    // 网站的金色焦点框与色带同色，因此色带改用紫色焦点框（WCAG 2.4.7）。
    expect(SITE_CSS).toContain('.cta-band { background: var(--gold-500);');
    expect(SITE_CSS).toContain('.cta-band :focus-visible { outline-color: var(--purple-900); }');
    expect(contrast(token('--purple-900'), token('--gold-500'))).toBeGreaterThanOrEqual(3);
  });

  it('rings a focused field in the same 3px gold as the people tiles', () => {
    expect(SITE_CSS).toContain('.person__link:focus-visible::after { outline: 3px solid var(--gold-500);');
    expect(SITE_CSS).toContain('.form__control:focus { outline: 3px solid var(--gold-500);');
    expect(SITE_CSS).toContain('.form__summary:focus { outline: 3px solid var(--gold-500);');
  });

  it('marks answers to fix in one red that reads at 4.5:1 on white and on the error notice', () => {
    const red = token('--red-700');
    const noticeBackground = /\.notice--error \{ background: (#[0-9a-f]{6});/.exec(SITE_CSS)?.[1] ?? '';
    expect(contrast(red, '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(contrast(red, noticeBackground)).toBeGreaterThanOrEqual(4.5);
    expect(SITE_CSS).toContain('.form__control[aria-invalid="true"] { border-color: var(--red-700);');
    expect(SITE_CSS).toContain('.form__error { color: var(--red-700);');
  });

  it('keeps the form at most 640px wide and sets the two Department choices side by side from 641px', () => {
    expect(SITE_CSS).toContain('.form { display: grid; grid-template-columns: minmax(0, 1fr); gap: 28px; max-width: 640px; }');
    expect(SITE_CSS).toMatch(/@media \(min-width: 641px\) \{\n {2}\.form__pair \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
  });

  it('keeps the form within a 320px phone screen, however long the email in its privacy note', () => {
    // The note's unbreakable email used to set the min-content of the form's single column, 3px wider than a 320px phone.
    // 隐私说明中无法断开的邮箱曾决定表单唯一一列的最小内容宽度，比 320px 的手机屏幕宽 3px。
    expect(rules().find((rule) => rule.selector === '.form__note > div')?.body).toContain('overflow-wrap: anywhere;');
  });

  it('fits a 280px screen: the Menu button keeps its size and its icon, and long text stays in its box', () => {
    // On phones the brand wraps instead of squeezing the Menu button or its icon; the button narrows at 340px and
    // drops its icon at 300px. The Menu's panel is placed from the header row, not from the button (see below).
    // 手机上由品牌标志换行，而不是压缩 Menu 按钮或其图标；按钮在 340px 时变窄，在 300px 时不显示图标。菜单面板由页眉这一行定位，
    // 而不是由按钮定位（见下文）。
    expect(SITE_CSS).toContain('.mobile-nav { flex: none; margin-left: auto; }');
    expect(SITE_CSS).toMatch(/@media \(max-width: 640px\) \{\n {2}\.container \{ padding: 0 18px; \}\n {2}\.site-header__inner \{ gap: 12px; \}\n/);
    expect(SITE_CSS).toMatch(
      /@media \(max-width: 340px\) \{\n {2}\.mobile-nav > summary \{ padding: 8px 12px; \}\n {2}\.btn \{ padding-left: 18px; padding-right: 18px; \}\n\}\n@media \(max-width: 300px\) \{\n {2}\.mobile-nav > summary svg \{ display: none; \}\n\}/,
    );
    // Two department cards side by side need 440px; below that they stack, so no word runs out of its card. A card
    // takes at least a third of the row, so a phone never shows three to a row.
    // 两张部门卡片并排需要 440px；更窄时卡片上下排列，任何单词都不会超出卡片。每张卡片至少占一行的三分之一，因此手机上每行不会出现三张。
    expect(SITE_CSS).toContain('.dept__people { grid-template-columns: repeat(auto-fill, minmax(min(100%, max(11.25rem, 34%)), 1fr)); gap: 12px; }');
    // Any word too long for its line breaks, such as an email in an event's summary; a course's title and description,
    // an ended course's name, a person's affiliation, the announcement, an event's or a session's details, a session's
    // heading, a material's label, a document's title and everything else written in the editor also let the column
    // around them narrow, so a web address or a file name there cannot widen the page or run under a button.
    // 任何一行放不下的单词都会断开，例如活动简介中的电子邮件地址；课程的标题与介绍、已结束课程的名称、个人的单位、公告、活动或场次的信息、
    // 场次的标题、资料名称、文件标题以及其他所有在编辑器中写的文字还会让所在的栏变窄，因此其中的网址或文件名不会把页面撑宽，也不会跑到按钮下面。
    expect(rules().find((rule) => rule.selector === 'body')?.body).toContain('overflow-wrap: break-word;');
    const anywhere = [
      '.course__title',
      '.course__text',
      '.ended-list__name',
      '.profile__affiliation',
      '.prose',
      '.announcement__text',
      '.meta__item > span',
      '.session-row__label',
      '.session-row__when',
      '.material',
      '.doc-item__title',
    ];
    for (const selector of anywhere) {
      expect(rules().find((rule) => rule.selector === selector)?.body, selector).toContain('overflow-wrap: anywhere;');
    }
    // The grids that hold such text have a minmax(0, 1fr) track, which their widest word cannot widen.
    // 容纳这些文字的网格使用 minmax(0, 1fr) 轨道，其中最宽的单词无法把它撑宽。
    const declarations = (selector: string) => rules().filter((rule) => rule.selector === selector).map((rule) => rule.body).join(' ');
    const tracks = ['.cta-band__inner', '.profile__body', '.course__sessions', '.session-row', '.session-row__main', ':where(.doc-list)', '.doc-item__body'];
    for (const selector of tracks) {
      expect(declarations(selector), selector).toContain('grid-template-columns: minmax(0, 1fr);');
    }
    expect(declarations('.session-row__main')).toContain('min-width: 0;');
    // A review session's buttons sit beside its text only while the text keeps at least 12rem, and 12em of its own
    // 16px size when the browser's text is smaller; otherwise they move below it.
    // 复习场次的按钮只有在文字仍能保留至少 12rem（浏览器字号较小时为文字自身 16px 的 12em）时才排在文字旁边，否则移到文字下方。
    expect(SITE_CSS).toMatch(
      /@media \(min-width: 640px\) \{\n {2}\.session-row \{ display: flex; flex-wrap: wrap; align-items: center; \}\n {2}\.session-row__main \{ flex: 1 1 max\(12rem, 12em\); \}\n\}/,
    );
  });

  it("keeps the course list's columns on /reviews while the About page's document list stays one column", () => {
    // The document list's one-column track has no specificity (:where), so .grid--3 on the course list still sets its
    // two or three columns, whichever rule comes later in the sheet.
    // 文件列表的单栏轨道没有优先级（:where），因此课程列表上的 .grid--3 仍决定两栏或三栏，与规则在样式表中的先后无关。
    expect(rules().find((rule) => rule.selector === '.doc-list')?.body).toBe('display: grid; gap: 8px; list-style: none;');
    expect(rules().find((rule) => rule.selector === ':where(.doc-list)')?.body).toBe('grid-template-columns: minmax(0, 1fr);');
    expect(rules().find((rule) => rule.selector === '.grid--3')?.body).toBe('grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));');
  });

  it("never wraps the mode on a session's line and keeps every part of the line inline text", () => {
    // A line may always break after an inline block, even before the no-break space that holds the next dot, and a
    // browser's find cannot match a phrase that runs into one; a short place is kept whole on the server instead.
    // 行内块之后总可以换行，即使后面是让圆点紧跟的不换行空格也一样，浏览器的查找也无法匹配跨入行内块的词句；较短的地点改由服务器保持完整。
    expect(SITE_CSS).toContain('.session-row__mode { white-space: nowrap; }');
    expect(SITE_CSS).not.toMatch(/\.session-row__when[^{]*\{[^}]*inline-block/);
    expect(SITE_CSS).not.toContain('.session-row__place');
  });

  it("wraps a button's label and keeps its icon when the button has too little room, except the header's one-line button", () => {
    // A label alone centres its lines. After an icon they start at the icon, because the label's box fills the room
    // the icon leaves, and centring the shorter lines inside it would leave a wide gap after the icon. The one label
    // with its icon after it, "Register now", is too short to wrap.
    // 只有文字的按钮各行居中。文字在图标之后时各行从图标旁开始，因为文字的方框会占满图标留下的空间，在其中居中较短的各行会在图标后
    // 留下很宽的空隙。唯一图标在文字之后的按钮 "Register now" 太短，不会换行。
    const button = rules().find((rule) => rule.selector === '.btn')?.body;
    expect(button).toContain('text-align: center;');
    expect(SITE_CSS).toContain('.btn:has(> svg) { text-align: start; }');
    expect(button).toContain('text-wrap: balance;');
    expect(button).not.toContain('white-space: nowrap;');
    expect(SITE_CSS).toContain('.header-actions .btn { white-space: nowrap; }');
    for (const selector of ['.btn svg', '.material svg', '.mobile-nav > summary svg', '.site-nav__link--parent svg', '.topbar__note svg']) {
      expect(rules().find((rule) => rule.selector === selector)?.body, selector).toContain('flex: none;');
    }
  });

  it("keeps an arrow link's arrow after the last word of its label, never on a line of its own", () => {
    // The arrow's negative right margin cancels its width and its left margin, so it takes no room on the line and
    // always fits after the last word; the link's right padding is where it is drawn.
    // 箭头的负右外边距抵消了它的宽度与左外边距，因此在行中不占宽度，总能排在最后一个词之后；链接的右内边距就是箭头画出的位置。
    expect(rules().find((rule) => rule.selector === '.link-arrow')?.body).toBe('display: inline-block; padding-right: 22px; font-weight: 700; text-decoration: none;');
    expect(rules().find((rule) => rule.selector === '.link-arrow svg')?.body).toBe('display: inline; width: 16px; height: 16px; margin: 0 -22px 0 6px; vertical-align: -0.125em;');
  });

  it("hangs the Menu's panel from the header's bottom edge, lined up with the Menu button", () => {
    // The panel is placed in the header row rather than under the button, so a brand that wraps to more lines makes
    // the header taller and moves the panel down with it instead of running under the panel.
    // 面板定位在页眉这一行中，而不是按钮下方；品牌标志换成更多行时页眉变高，面板随之下移，品牌标志不会被面板遮住。
    expect(rules().find((rule) => rule.selector === '.site-header__inner')?.body).toContain('position: relative;');
    const panel = rules().find((rule) => rule.selector === '.mobile-nav__panel')?.body ?? '';
    expect(panel).toContain('right: 24px; top: 100%;');
    expect(panel).toContain('max-height: calc(100dvh - 100% - 16px);');
    expect(SITE_CSS).toMatch(/@media \(max-width: 640px\) \{\n[^@]*\n {2}\.mobile-nav__panel \{ right: 18px; \}\n/);
    // A scroll past the panel's end must reach the page: when an announcement, or the topbar on a touch tablet, pushes
    // the header down, only scrolling the page until the header sticks brings the panel's last link onto the screen.
    // The panel's height is the same everywhere, so it never keeps room for a topbar that has scrolled away.
    // 滚动到面板末端后必须能继续滚动页面：公告或触屏平板上的工具栏把页眉往下推时，只有滚动页面直到页眉固定在顶部，面板的最后一个链接
    // 才会进入屏幕。面板在各处的高度相同，因此不会为已经滚走的工具栏留出空间。
    expect(panel).not.toContain('overscroll-behavior');
    expect(SITE_CSS.match(/max-height: calc\(100dvh/g)).toHaveLength(1);
    // While the panel is open the page itself does not pass a pull at its top on as a reload.
    // 面板打开时，页面本身不会把顶部的下拉当作刷新。
    expect(SITE_CSS).toContain(':root:has(.mobile-nav[open]) { overscroll-behavior-y: contain; }');
    // The panel and its section links follow the browser's text size, as their sub-pages do.
    // 面板与各栏目链接和子页面一样随浏览器字号变化。
    expect(panel).toContain('width: min(88vw, 20.625rem);');
    expect(rules().find((rule) => rule.selector === '.mobile-nav__panel a')?.body).toContain('font-size: 1rem;');
    expect(rules().find((rule) => rule.selector === '.mobile-nav__sub a')?.body).toContain('font-size: 0.95rem;');
  });

  it('shows the desktop header from 1080px, and from 67.5em with a larger browser font, in a row that fits', () => {
    // An em in a media query is the browser's text size, so with "Large" (20px) text the switch moves to 1350px. The
    // px floor keeps 1080px for smaller text, where 67.5em alone would bring the header in too early.
    // 媒体查询中的 em 等于浏览器的字号，因此字号为 "大"（20px）时切换点移到 1350px。px 下限让较小字号时仍从 1080px 开始，
    // 只用 67.5em 会让页眉过早出现。
    // The row is sized in rem but the column stops at 1200px, so from about 19px text the header and the topbar may
    // grow to 62.5rem; otherwise the brand would squeeze onto three lines and the button run past the column.
    // 这一行以 rem 计算大小，而版心最宽 1200px，因此字号约 19px 起页眉与工具栏可以加宽到 62.5rem；否则品牌标志会被挤成三行，按钮也会超出版心。
    expect(SITE_CSS).toContain('.container:is(.topbar__inner, .site-header__inner) { max-width: max(var(--container), 62.5rem); }');
    expect(SITE_CSS).toContain('@media (min-width: 1080px) and (min-width: 67.5em) {\n  .topbar { display: block; }\n  .site-nav, .header-actions { display: flex; }\n  .mobile-nav { display: none; }\n}');
    expect(SITE_CSS).toContain('@media (min-width: 1080px) and (min-width: 67.5em) and (hover: none) {');
    expect(SITE_CSS).not.toMatch(/@media \(min-width: 1080px\) \{\n {2}\.topbar/);
    expect(SITE_CSS).not.toContain('@media (min-width: 1080px) and (hover: none)');
  });

  it('draws English quotation marks and apostrophes from a Latin font and leaves Chinese text its own', () => {
    // Microsoft YaHei and PingFang SC, listed first for the Chinese, draw ’ “ ” full-width, which spaced "I’m" as "I’ m".
    // 排在前面、用于中文的微软雅黑与苹方把 ’ “ ” 画成全角，"I’m" 因此显示为 "I’ m"。
    const faces = rules().filter((rule) => rule.selector === '@font-face');
    expect(faces).toHaveLength(2);
    for (const face of faces) {
      expect(face.body).toContain('font-family: "Latin Punctuation";');
      expect(face.body).toContain('unicode-range: U+00B7, U+2018-2019, U+201C-201D, U+2026;');
    }
    expect(SITE_CSS).toContain('--font-sans: "Latin Punctuation", var(--font-zh);');
    expect(SITE_CSS).toContain(':lang(zh) { font-family: var(--font-zh); }');
  });

  it("makes a photo's tile taller for a caption taller than the photo, instead of cutting the caption off", () => {
    // The photo and its caption share one grid cell; the photo fills it, and the caption sits at its bottom, drawn over
    // the photo even while the photo is scaled on hover. The caption's shade fades in over its top 96px at most, and
    // over the whole caption in a browser without max().
    // 照片与说明共用一个网格单元：照片铺满单元，说明位于底部，即使照片在悬停时放大，说明也画在照片之上。说明的阴影最多在顶部 96px 内
    // 渐变，不支持 max() 的浏览器中则在整个说明上渐变。
    expect(rules().find((rule) => rule.selector === '.gallery__item > *')?.body).toBe('grid-area: 1 / 1;');
    expect(rules().find((rule) => rule.selector === '.gallery__item img')?.body).toContain('width: 100%; height: 100%;');
    const caption = rules().find((rule) => rule.selector === '.gallery__item figcaption')?.body ?? '';
    expect(caption).toContain('position: relative; align-self: end;');
    expect(caption).not.toContain('absolute');
    expect(caption).toContain(
      'background: linear-gradient(0deg, rgba(29, 11, 51, 0.75), rgba(29, 11, 51, 0)); background: linear-gradient(0deg, rgba(29, 11, 51, 0.75), rgba(29, 11, 51, 0.75) max(0px, 100% - 96px), rgba(29, 11, 51, 0));',
    );
  });

  it("draws the keyboard focus ring of a photo's link around its tile, where the tile does not clip it", () => {
    // The link fills its tile exactly, so its own ring, drawn outside it, is cut off by the tile's overflow: hidden
    // (kept for the zoom on hover). The tile's own outline is not clipped by its own overflow.
    // 链接正好填满方块，它自己画在外面的焦点框会被方块的 overflow: hidden（为悬停放大而保留）裁掉；方块自己的轮廓不会被自身的 overflow 裁掉。
    expect(rules().find((rule) => rule.selector === '.gallery__item')?.body).toContain('overflow: hidden;');
    expect(SITE_CSS).toContain(':focus-visible { outline: 3px solid var(--gold-500); outline-offset: 2px; }');
    expect(rules().find((rule) => rule.selector === '.gallery__item:has(> a:focus-visible)')?.body).toBe('outline: 3px solid var(--gold-500); outline-offset: 2px;');
  });

  it("keeps the logo's mark as wide as the header was fitted to, and square like the mark", () => {
    // The phone header fits from 280px with a 42px-wide mark; the mark is about square, so it keeps that width.
    // 手机页眉从 280px 起按 42px 宽的图形排版；图形近似正方形，因此保持这个宽度。
    expect(rules().find((rule) => rule.selector === '.brand__mark')?.body).toBe('width: 42px; height: 42px; flex: none;');
    // On an error page the mark is centred over the title; as a block (img, svg) it would sit at the box's left edge.
    // 错误页面上图形在标题上方居中；作为块级元素（img、svg）它原本会贴在方框左边。
    expect(rules().find((rule) => rule.selector === '.empty .brand__mark')?.body).toBe('margin: 0 auto 12px;');
    // In the footer the brand is an inline-flex box on a line of its own; aligned to the line's top, the taller mark
    // does not push the tagline below it further down.
    // 页脚中品牌是独占一行的 inline-flex 方框；与行顶对齐后，较高的图形不会把其下的标语往下推。
    expect(rules().find((rule) => rule.selector === '.footer-brand .brand')?.body).toBe('color: var(--purple-900); vertical-align: top;');
  });

  it('rounds a material pill that wraps into a rounded rectangle instead of an oval that cuts into its lines', () => {
    // Half of a one-line pill's height: half its line, its 6px padding and 1px border.
    // 单行胶囊高度的一半：行高的一半，加上 6px 内边距与 1px 边框。
    expect(rules().find((rule) => rule.selector === '.material')?.body).toContain('border-radius: 18px; border-radius: calc(0.5lh + 7px);');
  });

  it('prints the photo banner and the purple and gold bands as dark text on white, whether or not backgrounds are printed', () => {
    // Printing every background (print-color-adjust: exact on the body) turned pages into large purple and dark blocks;
    // without backgrounds the bands' white text printed light grey. So in print the bands, the gold Join band and the
    // coloured placeholder of an event without a photo drop their fill and photo, their text turns dark, and only
    // small marks whose colour carries meaning keep it. Every colour line is pinned: without any one of them, some
    // text in the bands would print white, gold or half-transparent on white.
    // 打印所有背景（body 上的 print-color-adjust: exact）会让页面变成大片紫色与深色；不打印背景时，色带上的白字又会打印成浅灰。
    // 因此打印时色带、金色的加入色带与没有照片的活动的彩色占位图去掉底色与照片，文字改为深色，只有颜色带有含义的小标记保留颜色。
    // 每一行颜色规则都被固定：少了任何一行，色带中的某些文字就会以白色、金色或半透明打印在白底上。
    const print = printBlock();
    for (const line of [
      '  body { background: #fff; }',
      '  .hero, .page-hero, .intro-band, .tab { min-height: 0; background: none; color: var(--ink-soft); }',
      '  .hero::after, .hero__photo { display: none; }',
      '  .hero__title, .hero__tagline, .intro-band .hero__intro, .page-hero h1, .page-hero h2, .tab[aria-current="page"] { color: var(--purple-900); }',
      '  .hero__subtitle, .page-hero .page-hero__lead, .page-hero .meta__item, .page-hero .backlink, .page-hero .notice { color: var(--ink-soft); }',
      '  .hero__eyebrow, .intro-band__mark, .intro-band .hero__intro a, .page-hero .eyebrow, .page-hero .doc-link, .page-hero .notice strong, .page-hero .notice svg, .page-hero .meta__item svg, .page-hero a:not(.btn):not(.tab):not(.backlink) { color: var(--purple-700); }',
      '  .hero .zh, .hero .zh-text, .page-hero .zh, .page-hero .zh-text, .intro-band .zh-text, .intro-band .hero__intro.zh-text, .cta-band .zh, .cta-band .zh-text { color: var(--zh); }',
      '  .tab[aria-current="page"] { text-decoration: underline; }',
      '  .cta-band, .card__placeholder { background: none; }',
      '  .card__placeholder svg { fill: #5d388a; }',
      '  .chip, .datebox, .gallery__item figcaption { -webkit-print-color-adjust: exact; print-color-adjust: exact; }',
    ]) {
      expect(print).toContain(line);
    }
    expect(SITE_CSS.match(/-webkit-print-color-adjust: exact;/g)).toHaveLength(1);
    // Plain selectors rather than :is(), so a browser without :is() cannot drop a rule and print white text on white.
    // 使用普通选择器而不是 :is()，这样不支持 :is() 的浏览器不会丢掉整条规则、把白字打印在白底上。
    expect(print).not.toContain(':is(');
  });

  it('prints Chinese lines on white, and the Past chip on its grey, at 4.5:1 or more', () => {
    // With backgrounds printed, --zh on white is under 3:1 and muted text on the Past chip's kept grey under 4.5:1.
    // 打印背景时，--zh 在白底上不到 3:1，"Past" 标签保留的灰底上的次要文字也不到 4.5:1。
    const print = printBlock();
    expect(print).toContain('  :root { --zh: var(--muted); }');
    expect(print).toContain('  .chip--past { color: var(--ink-soft); }');
    expect(contrast(token('--muted'), '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('--ink-soft'), token('--line'))).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps cards, stats, people, info rows, session rows and headings whole across printed pages', () => {
    // A card split by a page break kept its height on the first page and clipped the rest of its text away; the home
    // page's stats printed their numbers on one page and their labels on the next; a split row or tile was drawn over
    // the next one; a heading could end a page, apart from what it heads.
    // 被分页拆开的卡片在第一页保持原高度，其余文字被裁掉；首页的数据把数字印在一页、说明印在下一页；被拆开的行或方块会画在下一项上；
    // 标题可能落在一页末尾，与它所引出的内容分开。
    const print = printBlock();
    expect(print).toContain('  .card { overflow: visible; }');
    expect(print).toContain('  .card, .stat, .person, .partner, .profile__photo, .info-list__row, .session-row, .section-head { break-inside: avoid; }');
    expect(print).toContain('  h2, h3 { break-inside: avoid; break-after: avoid; }');
    // Chrome does not keep the stats' title with the grid of stats through break-after alone: when the title fits and
    // the grid does not, the title is left at the foot of the page. So the title and the stats are kept together, but
    // only on a page that holds them at the reader's text size (32em, in the browser's default font size): on a smaller
    // page the block would be broken anyway, right after the title, and leave a page that is almost empty. The section's
    // bottom padding is dropped in print because a block that fits with it would still be broken. The rules use :has(),
    // so a browser without it only loses this.
    // 仅靠 break-after，Chrome 不会让数据的标题与数据网格留在一起：标题放得下而网格放不下时，标题会留在页底。因此标题与数据保持在一起，
    // 但只在一页按读者的字号放得下它们时（32em，以浏览器默认字号计）：页面更小时这一块终究会被断开，而且恰好断在标题之后，并留下几乎空白
    // 的一页。打印时去掉该板块的下内边距，因为否则连同内边距放不下的一块仍会被断开。这些规则使用 :has()，不支持它的浏览器只是失去这一点。
    expect(print).toContain('  .section:has(> .container > .stats) { padding-bottom: 0; }');
    expect(SITE_CSS).toContain(`@media print and (min-height: 32em) {
  .container:has(> .stats) { break-inside: avoid; }
}`);
  });

  it("prints a person's email and profile link under Contact as plain text, kept with the heading", () => {
    // Buttons are actions and are left off a printout, but these two hold the person's contact details.
    // 按钮是操作，打印时省略；但这两个按钮包含成员的联系方式。
    const print = printBlock();
    expect(print).toContain('  .topbar, .site-header, .site-footer, .announcement, .btn, .mobile-nav { display: none !important; }');
    expect(print).toContain('  .profile__contact { break-inside: avoid; }');
    expect(print).toContain('  .profile__contact .btn { display: inline-flex !important; min-height: 0; padding: 0; border: 0; }');
  });

  it("lets a person's email button and the About page's contact values wrap instead of widening the page", () => {
    expect(rules().find((rule) => rule.selector === '.profile__email')?.body).toBe('overflow-wrap: anywhere;');
    expect(rules().find((rule) => rule.selector === '.info-list__value')?.body).toContain('overflow-wrap: anywhere;');
  });

  it('moves the honeypot off-screen instead of hiding it, so a program that skips hidden fields still fills it', () => {
    const trap = rules().find((rule) => rule.selector === '.form__trap');
    expect(trap?.body).toContain('position: absolute; left: -10000px;');
    expect(trap?.body).not.toMatch(/display: none|visibility: hidden/);
  });
});
