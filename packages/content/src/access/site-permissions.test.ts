import { describe, expect, it } from 'vitest';
import { MEMBER_ROLES } from './member-roles';
import {
  ROLE_APPLICATION_SCOPES,
  ROLE_SITE_PERMISSIONS,
  SITE_EDIT_PERMISSIONS,
  SITE_PERMISSIONS,
  applicationScopeFor,
  canUseAdmin,
  sitePermissionsFor,
} from './site-permissions';

describe('site permissions', () => {
  it('covers every member network role', () => {
    expect(Object.keys(ROLE_SITE_PERMISSIONS).sort()).toEqual([...MEMBER_ROLES].sort());
  });

  it('keeps ordinary members and advisors out of the backend', () => {
    for (const role of ['student', 'alumni', 'honorary_alumni', 'honorary_external']) expect(canUseAdmin(role)).toBe(false);
  });

  it('lets the President, the Secretary-General and the Technology head edit everything', () => {
    for (const role of ['president', 'secretary_general', 'head_technology']) expect(sitePermissionsFor(role)).toEqual([...SITE_PERMISSIONS]);
    expect(sitePermissionsFor('vp_finance')).toEqual(['documents.edit']);
  });

  it('lets the Academic head run reviews but not people', () => {
    expect(sitePermissionsFor('head_academic')).toContain('reviews.edit');
    expect(sitePermissionsFor('head_academic')).not.toContain('people.edit');
  });

  it('grants nothing to an unknown role', () => {
    expect(sitePermissionsFor('owner')).toEqual([]);
    expect(sitePermissionsFor(undefined)).toEqual([]);
  });

  it('counts only the edit permissions as edit permissions', () => {
    expect([...SITE_EDIT_PERMISSIONS]).toEqual(['settings.edit', 'people.edit', 'events.edit', 'reviews.edit', 'documents.edit']);
    expect(SITE_PERMISSIONS.filter((permission) => !(SITE_EDIT_PERMISSIONS as readonly string[]).includes(permission))).toEqual([
      'applications.view',
      'applications.delete',
    ]);
  });

  it('gives every officer who reads applications an edit permission too, so no one loses uploads to the edit-only guard', () => {
    for (const role of MEMBER_ROLES) {
      const permissions = sitePermissionsFor(role);
      if (permissions.includes('applications.view')) {
        expect(permissions.some((permission) => (SITE_EDIT_PERMISSIONS as readonly string[]).includes(permission)), role).toBe(true);
      }
    }
  });
});

describe('department applications', () => {
  it('lets the President, the Secretary-General, the Technology head and the system admin read and delete every application', () => {
    for (const role of ['president', 'secretary_general', 'head_technology', 'superadmin']) {
      expect(sitePermissionsFor(role), role).toEqual(expect.arrayContaining(['applications.view', 'applications.delete']));
      expect(applicationScopeFor(role), role).toBe('all');
    }
  });

  it("lets the other four Heads read only their own Department's applications and delete none", () => {
    const heads = { head_academic: 'academic', head_publicity: 'publicity', head_sponsorship: 'sponsorship', head_events: 'events' } as const;
    for (const [role, department] of Object.entries(heads)) {
      expect(sitePermissionsFor(role), role).toContain('applications.view');
      expect(sitePermissionsFor(role), role).not.toContain('applications.delete');
      expect(applicationScopeFor(role), role).toBe(department);
    }
  });

  it('shows no application to anyone else', () => {
    for (const role of ['student', 'alumni', 'honorary_alumni', 'honorary_external', 'vp_finance', 'vp_audit', 'owner', undefined]) {
      expect(sitePermissionsFor(role), String(role)).not.toContain('applications.view');
      expect(applicationScopeFor(role), String(role)).toBeNull();
    }
  });

  it('keeps the scope table in step with the permission table', () => {
    expect(Object.keys(ROLE_APPLICATION_SCOPES).sort()).toEqual([...MEMBER_ROLES].sort());
    for (const role of MEMBER_ROLES) {
      const permissions = ROLE_SITE_PERMISSIONS[role];
      const scope = ROLE_APPLICATION_SCOPES[role];
      expect(scope !== null, role).toBe(permissions.includes('applications.view'));
      expect(scope === 'all', role).toBe(permissions.includes('applications.delete'));
    }
  });
});
