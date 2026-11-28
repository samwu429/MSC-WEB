import { describe, expect, it } from 'vitest';
import { applicationSearchParams } from '../../../shared/api/endpoints';
import { DEPARTMENT_FILTERS, applicationQuery, choiceLabel, formatSubmittedAt, pageCount, parseApplicationView, scopeNotice } from './application-list';

describe('the application list address', () => {
  it('reads a Department and a page, and treats anything else as all and the first page', () => {
    expect(parseApplicationView(new URLSearchParams('department=academic&page=2'))).toEqual({ department: 'academic', page: 2 });
    expect(parseApplicationView(new URLSearchParams(''))).toEqual({ department: undefined, page: 1 });
    for (const query of ['department=finance&page=0', 'page=-2', 'page=1.5', 'page=abc', 'page=1000001', 'department=ACADEMIC']) {
      const view = parseApplicationView(new URLSearchParams(query));
      expect(view.department, query).toBeUndefined();
      expect(view.page, query).toBe(1);
    }
  });

  it('writes only what is set, leaving the first page out, and reads it back unchanged', () => {
    expect(applicationSearchParams({ page: 1 }).toString()).toBe('');
    expect(applicationSearchParams({ department: 'events', page: 3 }).toString()).toBe('department=events&page=3');
    expect(parseApplicationView(applicationSearchParams({ department: 'events', page: 3 }))).toEqual({ department: 'events', page: 3 });
  });

  it("asks for a Department only for an officer who reads every application, never for a Head's link to another one", () => {
    expect(applicationQuery({ department: 'events', page: 2 }, 'all')).toEqual({ department: 'events', page: 2 });
    expect(applicationQuery({ department: undefined, page: 1 }, 'all')).toEqual({ page: 1 });
    expect(applicationQuery({ department: 'events', page: 2 }, 'academic')).toEqual({ page: 2 });
    expect(applicationQuery({ department: 'events', page: 1 }, null)).toEqual({ page: 1 });
  });
});

describe('what the list says', () => {
  it('offers 全部, then the five Departments in constitution order', () => {
    expect(DEPARTMENT_FILTERS.map((option) => [option.value, option.label])).toEqual([
      [undefined, '全部'],
      ['technology', '科技部'],
      ['academic', '学术部'],
      ['publicity', '宣传部'],
      ['sponsorship', '赞助部'],
      ['events', '活动部'],
    ]);
  });

  it('tells a Head which applications they see', () => {
    expect(scopeNotice('academic')).toBe('你只能看到第一或第二志愿为学术部的申请。');
    expect(scopeNotice('sponsorship')).toBe('你只能看到第一或第二志愿为赞助部的申请。');
  });

  it('names the choices in Chinese, and a missing second choice as 无', () => {
    expect(`${choiceLabel('technology')} / ${choiceLabel(null)}`).toBe('科技部 / 无');
  });

  it('counts pages of 50, with one page for an empty list', () => {
    expect(pageCount(0, 50)).toBe(1);
    expect(pageCount(50, 50)).toBe(1);
    expect(pageCount(51, 50)).toBe(2);
    expect(pageCount(120, 50)).toBe(3);
  });

  it('shows when an application was sent in Toronto time, in summer and in winter', () => {
    expect(formatSubmittedAt('2026-11-20T15:04:00.000Z')).toBe('2026年11月20日 10:04');
    expect(formatSubmittedAt('2026-07-01T03:30:00.000Z')).toBe('2026年6月30日 23:30');
    expect(formatSubmittedAt('not a time')).toBe('not a time');
  });
});
