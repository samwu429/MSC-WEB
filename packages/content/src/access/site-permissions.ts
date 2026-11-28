import type { Department } from '../people/positions';
import { isMemberRole, type MemberRole } from './member-roles';

/**
 * What a signed-in officer may edit on the website. The table follows the constitution: the President, the
 * Secretary-General (who keeps the archives and website documents, Article 4.4) and the Technology Department
 * (which maintains the website, Article 4.2(a)) edit everything; each Department Head edits the part their
 * department runs; the two Vice-Presidents publish the public accounts and archive records (Articles 11 and 13.7).
 * Members without an office cannot open the editing backend.
 * 已登录的干部可以在官网编辑的内容。此表依据章程：主席、秘书长（负责档案与官网文件，第 4.4 条）与科技部（负责官网，第 4.2(a) 条）可编辑全部内容；
 * 各部部长编辑本部门负责的部分；两位副主席发布公开账目与档案记录（第 11 条与第 13.7 条）。没有职位的成员无法进入编辑后台。
 *
 * Department applications hold students' personal details, so they are read, not edited: the officers who run
 * recruitment across the Group (the President, the Secretary-General and the Head of Technology, who runs the website)
 * and the system administrator account read and delete every application, and each Department Head reads the
 * applications that choose their Department. The application form names exactly these people; change both together.
 * 部门申请含有学生的个人信息，因此只能查看、不能编辑：负责全联盟招新的干部（主席、秘书长，以及负责网站的科技部部长）与系统管理员账号可以查看并删除
 * 所有申请，各部部长只能查看选择了本部门的申请。申请表上列出的正是这些人；两者须一起修改。
 */

/** Permissions that let an officer change the public site. Shared tools such as uploads require one of these. */
/** 允许干部修改公开网站的权限。上传等共用功能要求其中之一。 */
export const SITE_EDIT_PERMISSIONS = ['settings.edit', 'people.edit', 'events.edit', 'reviews.edit', 'documents.edit'] as const;

export const SITE_PERMISSIONS = [...SITE_EDIT_PERMISSIONS, 'applications.view', 'applications.delete'] as const;

export type SitePermission = (typeof SITE_PERMISSIONS)[number];

const EVERYTHING: readonly SitePermission[] = SITE_PERMISSIONS;
const NOTHING: readonly SitePermission[] = [];

export const ROLE_SITE_PERMISSIONS: Record<MemberRole, readonly SitePermission[]> = {
  student: NOTHING,
  alumni: NOTHING,
  honorary_alumni: NOTHING,
  honorary_external: NOTHING,
  head_technology: EVERYTHING,
  head_academic: ['reviews.edit', 'events.edit', 'applications.view'],
  head_publicity: ['settings.edit', 'events.edit', 'applications.view'],
  head_sponsorship: ['events.edit', 'applications.view'],
  head_events: ['events.edit', 'applications.view'],
  secretary_general: EVERYTHING,
  vp_finance: ['documents.edit'],
  vp_audit: ['documents.edit'],
  president: EVERYTHING,
  superadmin: EVERYTHING,
};

/**
 * Which department applications an officer reads: every one, or those whose first or second choice is the officer's
 * own Department; null for officers who read none. It sits beside the permission table so the two change together.
 * 干部能查看哪些部门申请：全部，或第一、第二志愿为本部门的申请；不能查看任何申请的干部为 null。此表与权限表放在一起，以便两者同步修改。
 */
export type ApplicationScope = 'all' | Department;

export const ROLE_APPLICATION_SCOPES: Record<MemberRole, ApplicationScope | null> = {
  student: null,
  alumni: null,
  honorary_alumni: null,
  honorary_external: null,
  head_technology: 'all',
  head_academic: 'academic',
  head_publicity: 'publicity',
  head_sponsorship: 'sponsorship',
  head_events: 'events',
  secretary_general: 'all',
  vp_finance: null,
  vp_audit: null,
  president: 'all',
  superadmin: 'all',
};

/** Permissions for a role string from the member network. Unknown roles get none. */
/** 成员网络返回的身份字符串所对应的权限。未知身份没有权限。 */
export function sitePermissionsFor(role: unknown): SitePermission[] {
  return isMemberRole(role) ? [...ROLE_SITE_PERMISSIONS[role]] : [];
}

/** The applications a role reads: 'all', one Department, or null for none. Unknown roles read none. */
/** 某个身份能查看的申请：'all'、某一个部门，或 null 表示不能查看。未知身份不能查看。 */
export function applicationScopeFor(role: unknown): ApplicationScope | null {
  return isMemberRole(role) ? ROLE_APPLICATION_SCOPES[role] : null;
}

/** Whether a role may open the editing backend at all. */
/** 某个身份能否进入编辑后台。 */
export function canUseAdmin(role: unknown): boolean {
  return sitePermissionsFor(role).length > 0;
}
