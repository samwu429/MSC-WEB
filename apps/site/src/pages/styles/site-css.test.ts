import { describe, expect, it } from 'vitest';
import { SITE_CSS } from './site-css';

/** Every rule of the stylesheet, including those inside media queries, as its selector and declarations. */
/** 样式表中的每条规则（包括媒体查询中的规则），以选择器与声明表示。 */
function rules(): { selector: string; body: string }[] {
  return [...SITE_CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector = '', body = '']) => ({ selector: selector.trim(), body: body.trim() }));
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
    // drops its icon at 300px.
    // 手机上由品牌标志换行，而不是压缩 Menu 按钮或其图标；按钮在 340px 时变窄，在 300px 时不显示图标。
    expect(SITE_CSS).toContain('.mobile-nav { position: relative; flex: none; margin-left: auto; }');
    expect(SITE_CSS).toMatch(/@media \(max-width: 640px\) \{\n {2}\.container \{ padding: 0 18px; \}\n {2}\.site-header__inner \{ gap: 12px; \}\n/);
    expect(SITE_CSS).toMatch(
      /@media \(max-width: 340px\) \{\n {2}\.mobile-nav > summary \{ padding: 8px 12px; \}\n {2}\.btn \{ padding-left: 18px; padding-right: 18px; \}\n\}\n@media \(max-width: 300px\) \{\n {2}\.mobile-nav > summary svg \{ display: none; \}\n\}/,
    );
    // Two department cards side by side need 440px; below that they stack, so no word runs out of its card. A card
    // takes at least a third of the row, so a phone never shows three to a row.
    // 两张部门卡片并排需要 440px；更窄时卡片上下排列，任何单词都不会超出卡片。每张卡片至少占一行的三分之一，因此手机上每行不会出现三张。
    expect(SITE_CSS).toContain('.dept__people { grid-template-columns: repeat(auto-fill, minmax(min(100%, max(11.25rem, 34%)), 1fr)); gap: 12px; }');
    // Any word too long for its line breaks, such as an email in an event's summary; a course's description and
    // everything else written in the editor also let the column around them narrow.
    // 任何一行放不下的单词都会断开，例如活动简介中的电子邮件地址；课程介绍以及其他所有在编辑器中写的文字还会让所在的栏变窄。
    expect(rules().find((rule) => rule.selector === 'body')?.body).toContain('overflow-wrap: break-word;');
    for (const selector of ['.course__text', '.prose']) {
      expect(rules().find((rule) => rule.selector === selector)?.body, selector).toContain('overflow-wrap: anywhere;');
    }
    // A review session's buttons sit beside its text only while the text keeps at least 12rem; otherwise they move below it.
    // 复习场次的按钮只有在文字仍能保留至少 12rem 时才排在文字旁边，否则移到文字下方。
    expect(SITE_CSS).toMatch(
      /@media \(min-width: 640px\) \{\n {2}\.session-row \{ display: flex; flex-wrap: wrap; align-items: center; \}\n {2}\.session-row__main \{ flex: 1 1 12rem; \}\n\}/,
    );
  });

  it("wraps a button's label and keeps its icon when the button has too little room, except the header's one-line button", () => {
    const button = rules().find((rule) => rule.selector === '.btn')?.body;
    expect(button).toContain('text-wrap: balance;');
    expect(button).not.toContain('white-space: nowrap;');
    expect(SITE_CSS).toContain('.header-actions .btn { white-space: nowrap; }');
    for (const selector of ['.btn svg', '.link-arrow svg', '.material svg', '.mobile-nav > summary svg']) {
      expect(rules().find((rule) => rule.selector === selector)?.body, selector).toContain('flex: none;');
    }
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
