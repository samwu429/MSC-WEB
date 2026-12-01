import { describe, expect, it } from 'vitest';
import { BiText, EmailLink, EmailText, MetaItem, fallbackLang, txt } from './common';
import { RichText } from './RichText';

describe('An email address in a sentence', () => {
  it('stays plain text in BiText, in editor text and in meta lines', () => {
    // No inline block and no break after the @: the browser's find then matches the address with the words around it,
    // and the address moves to the next line whole while it fits instead of breaking at its @.
    // 没有行内块，@ 之后也没有换行点：这样浏览器的查找能连同前后的词一起匹配到地址，地址在放得下时整个移到下一行，而不是在 @ 处断开。
    expect(String(BiText({ text: { en: 'Write to a@b.io.', zh: '请写信至 a@b.io。' } }))).toBe(
      '<p>Write to a@b.io.</p><p class="zh-text" lang="zh-CN">请写信至 a@b.io。</p>',
    );
    expect(String(RichText({ text: 'Mail a@b.io or see https://example.com/@team' }))).toBe(
      '<div class="prose"><p>Mail a@b.io or see <a href="https://example.com/@team" rel="noopener noreferrer nofollow" target="_blank">https://example.com/@team</a></p></div>',
    );
    expect(String(MetaItem({ icon: 'pin', text: 'Host: a@b.io' }))).toContain('<span>Host: a@b.io</span></span>');
  });
});

describe('EmailText and EmailLink', () => {
  const link = (email: string) => String(EmailLink({ email }));
  const text = (email: string) => String(EmailText({ email }));

  it('lets the address wrap after its @, hides the break from screen readers and links the whole address', () => {
    expect(link('utmmsc@studentorg.utoronto.ca')).toBe('<a href="mailto:utmmsc@studentorg.utoronto.ca">utmmsc@<wbr aria-hidden="true"/>studentorg.utoronto.ca</a>');
  });

  it('escapes the characters an address may hold, in the link and in the text', () => {
    expect(link("a&b'c@x.io")).toBe('<a href="mailto:a&amp;b&#39;c@x.io">a&amp;b&#39;c@<wbr aria-hidden="true"/>x.io</a>');
  });

  it('breaks after the last @ only, and shows text without one as it is', () => {
    expect(text('a@b@example.com')).toBe('a@b@<wbr aria-hidden="true"/>example.com');
    expect(text('utmmsc')).toBe('utmmsc');
  });
});

describe('fallbackLang', () => {
  it('names the other language only when the text fell back to it', () => {
    expect(fallbackLang({ zh: '中秋晚会', en: '' }, 'en')).toBe('zh-CN');
    expect(fallbackLang({ zh: '', en: 'Mid-Autumn Night' }, 'zh')).toBe('en-CA');
    expect(fallbackLang({ zh: '  ', en: 'Mid-Autumn Night' }, 'zh')).toBe('en-CA');
  });

  it('leaves the attribute out when the visitor language has text or neither side has any', () => {
    expect(fallbackLang({ zh: '中秋晚会', en: 'Mid-Autumn Night' }, 'en')).toBeUndefined();
    expect(fallbackLang({ zh: '中秋晚会', en: '' }, 'zh')).toBeUndefined();
    expect(fallbackLang({ zh: '', en: '' }, 'en')).toBeUndefined();
    expect(fallbackLang({ zh: ' ', en: '' }, 'en')).toBeUndefined();
  });

  it('agrees with txt about which side is shown', () => {
    const text = { zh: '中秋晚会', en: ' ' };
    expect(txt(text, 'en')).toBe('中秋晚会');
    expect(fallbackLang(text, 'en')).toBe('zh-CN');
  });
});
