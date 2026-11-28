import { describe, expect, it } from 'vitest';
import { ROLE_SITE_PERMISSIONS } from '@msc-web/content';
import { NAV_ITEMS, visibleNavItems } from './navigation';

describe('the sidebar', () => {
  it('lists 部门申请 right after 我们的团队, open to officers who may read applications', () => {
    const labels = NAV_ITEMS.map((item) => item.label);
    expect(labels.indexOf('部门申请')).toBe(labels.indexOf('我们的团队') + 1);
    expect(NAV_ITEMS.find((item) => item.to === '/applications')).toEqual({
      to: '/applications',
      label: '部门申请',
      description: '学生提交的加入部门申请',
      permission: 'applications.view',
    });
  });

  it('shows 部门申请 to the President and to every Department Head, and not to the Vice-Presidents', () => {
    expect(visibleNavItems(ROLE_SITE_PERMISSIONS.president).map((item) => item.to)).toEqual([
      '/',
      '/events',
      '/reviews',
      '/people',
      '/applications',
      '/documents',
      '/settings',
      '/changes',
    ]);
    for (const role of ['head_academic', 'head_publicity', 'head_sponsorship', 'head_events'] as const) {
      expect(visibleNavItems(ROLE_SITE_PERMISSIONS[role]).map((item) => item.to), role).toContain('/applications');
      expect(visibleNavItems(ROLE_SITE_PERMISSIONS[role]).map((item) => item.to), role).not.toContain('/people');
    }
    expect(visibleNavItems(ROLE_SITE_PERMISSIONS.vp_finance).map((item) => item.to)).toEqual(['/', '/documents', '/changes']);
  });
});
