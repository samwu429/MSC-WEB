import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { APPLICATIONS_PAGE_SIZE, type ApplicationsResponse, type DepartmentApplication } from '@msc-web/content';
import { ApplicationList, type ApplicationListProps } from './ApplicationList';

function application(overrides: Partial<DepartmentApplication> = {}): DepartmentApplication {
  return {
    id: 'app_1',
    name: '王小明',
    studentNumber: '1009876543',
    email: 'xiaoming.wang@mail.utoronto.ca',
    wechat: 'wxm_2026',
    firstChoice: 'academic',
    secondChoice: 'events',
    introduction: '数学专业二年级。\n组织过学习小组。',
    createdAt: '2026-11-20T15:04:00.000Z',
    ...overrides,
  };
}

function render(response: Partial<ApplicationsResponse>, props: Partial<ApplicationListProps> = {}): string {
  const full: ApplicationsResponse = { items: [application()], total: 1, page: 1, pageSize: APPLICATIONS_PAGE_SIZE, scope: 'all', ...response };
  return renderToStaticMarkup(
    <ApplicationList
      response={full}
      department={undefined}
      canDelete={false}
      deleting={null}
      onPage={() => undefined}
      onDelete={() => undefined}
      {...props}
    />,
  );
}

function text(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
}

describe('ApplicationList', () => {
  it('shows each application as a card with every detail, the email as a mailto link and the introduction with its line breaks', () => {
    const html = render({});
    expect(html).toContain('>王小明</h2>');
    expect(text(html)).toContain('学号 1009876543');
    expect(html).toContain('<a href="mailto:xiaoming.wang@mail.utoronto.ca"');
    expect(text(html)).toContain('微信号 wxm_2026');
    expect(text(html)).toContain('第一志愿 / 第二志愿 学术部 / 活动部');
    expect(html).toContain('<time dateTime="2026-11-20T15:04:00.000Z">2026年11月20日 10:04</time>');
    expect(html).toContain('whitespace-pre-wrap');
    expect(html).toContain('数学专业二年级。\n组织过学习小组。');
  });

  it('shows 无 for a missing second choice', () => {
    expect(text(render({ items: [application({ secondChoice: null })] }))).toContain('学术部 / 无');
  });

  it('offers 删除 only to officers who may delete, naming whose application for screen readers', () => {
    expect(render({})).not.toContain('删除');
    const html = render({}, { canDelete: true });
    expect(text(html)).toContain('删除 ：王小明 的申请');
    expect(render({}, { canDelete: true, deleting: 'app_1' })).toContain('aria-busy="true"');
  });

  it('says there are no applications yet, for all or for one Department', () => {
    expect(text(render({ items: [], total: 0 }))).toContain('还没有申请。 学生在公开网站提交申请后，会显示在这里。');
    expect(text(render({ items: [], total: 0, scope: 'academic' }))).toContain('还没有申请。 第一或第二志愿为学术部的申请会显示在这里。');
  });

  it('offers the first page from a page past the end, and leaves the total and the pager to the controls around it', () => {
    expect(text(render({ items: [], total: 60, page: 5 }))).toContain('这一页没有申请。 回到第一页');
    const many = render({ total: 120, page: 2 });
    expect(many).not.toContain('申请分页');
    expect(many).not.toContain('份申请');
  });
});
