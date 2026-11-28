import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ApplicationScope, Department } from '@msc-web/content';
import { ApplicationPager, ApplicationToolbar } from './ApplicationControls';

function toolbar(props: { scope: ApplicationScope; department?: Department; total: number | null }): string {
  return renderToStaticMarkup(<ApplicationToolbar scope={props.scope} department={props.department} total={props.total} onDepartment={() => undefined} />);
}

function text(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
}

describe('ApplicationToolbar', () => {
  it('gives an officer who reads every application the Department filter, with the current Department pressed', () => {
    const html = toolbar({ scope: 'all', department: 'academic', total: 1 });
    expect(html).toContain('role="group" aria-label="志愿部门"');
    expect([...html.matchAll(/aria-pressed="(true|false)"[^>]*>([^<]+)<\/button>/g)].map((match) => [match[2], match[1]])).toEqual([
      ['全部', 'false'],
      ['科技部', 'false'],
      ['学术部', 'true'],
      ['宣传部', 'false'],
      ['赞助部', 'false'],
      ['活动部', 'false'],
    ]);
    expect(html).not.toContain('你只能看到');
  });

  it('tells a Department Head which applications they see, without a filter', () => {
    const html = toolbar({ scope: 'events', total: 2 });
    expect(text(html)).toContain('你只能看到第一或第二志愿为活动部的申请。');
    expect(html).not.toContain('role="group"');
  });

  it('keeps the total in one polite live region, empty while the list loads', () => {
    expect(toolbar({ scope: 'all', total: 3 })).toContain('<p class="text-sm font-semibold text-ink" aria-live="polite">共 3 份申请</p>');
    expect(toolbar({ scope: 'all', total: null })).toContain('<p class="text-sm font-semibold text-ink" aria-live="polite"></p>');
  });
});

describe('ApplicationPager', () => {
  it('pages beyond 50 applications, and stays away while everything fits on the first page', () => {
    const many = renderToStaticMarkup(<ApplicationPager page={2} pages={3} onPage={() => undefined} />);
    expect(text(many)).toContain('第 2 / 3 页');
    expect(many).toContain('aria-label="申请分页"');
    expect(renderToStaticMarkup(<ApplicationPager page={1} pages={1} onPage={() => undefined} />)).toBe('');
  });
});
