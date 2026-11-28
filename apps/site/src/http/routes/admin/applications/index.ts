import { Hono } from 'hono';
import {
  APPLICATIONS_PAGE_SIZE,
  DEPARTMENTS,
  DEPARTMENT_LABELS,
  applicationScopeFor,
  type ApplicationScope,
  type ApplicationsResponse,
  type Department,
} from '@msc-web/content';
import { deleteApplication, listApplications } from '../../../../infrastructure/d1/applications';
import type { AppEnv } from '../../../context';
import { badRequest, forbidden, notFound } from '../../../errors';

/**
 * /admin/api/applications: the Department applications students send from /apply. Reading them needs
 * applications.view and deleting one applications.delete; both guards live in routes/admin/index.ts. What an officer
 * reads is narrowed here by their scope: every application, or those whose first or second choice is the Department
 * they lead.
 * /admin/api/applications：学生从 /apply 提交的部门申请。查看需要 applications.view，删除需要 applications.delete，两项检查都在
 * routes/admin/index.ts 中。这里再按干部的范围缩小可见的内容：全部申请，或第一、第二志愿为其所领导部门的申请。
 */
export const applicationRoutes = new Hono<AppEnv>();

/** Far beyond any real page, so the offset stays small. */
/** 远超任何真实存在的页码，使偏移量保持在较小范围。 */
const MAX_PAGE = 100_000;

function scopeOf(role: string): ApplicationScope {
  const scope = applicationScopeFor(role);
  if (!scope) throw forbidden();
  return scope;
}

function readPage(value: string | undefined): number {
  if (value === undefined || value === '') return 1;
  const page = /^\d{1,6}$/.test(value) ? Number(value) : 0;
  if (page < 1 || page > MAX_PAGE) throw badRequest('invalid_page', '页码不正确');
  return page;
}

/**
 * The Department to list: one the officer may read, or null for every application. A Head who leaves it out gets
 * their own Department; asking for another one is refused.
 * 要列出的部门：干部可以查看的部门，或 null 表示全部申请。部长不填写时得到本部门；要求查看其他部门会被拒绝。
 */
function readDepartment(value: string | undefined, scope: ApplicationScope): Department | null {
  const department = value ? DEPARTMENTS.find((candidate) => candidate === value) : null;
  if (value && !department) throw badRequest('invalid_filter', '部门不正确');
  if (scope === 'all') return department ?? null;
  if (department && department !== scope) throw forbidden(`你只能查看第一或第二志愿为${DEPARTMENT_LABELS[scope].zh}的申请`);
  return scope;
}

applicationRoutes.get('/', async (c) => {
  const scope = scopeOf(c.get('identity').role);
  const page = readPage(c.req.query('page'));
  const department = readDepartment(c.req.query('department'), scope);
  const { items, total } = await listApplications(c.env.DB, { department, page, pageSize: APPLICATIONS_PAGE_SIZE });
  const response: ApplicationsResponse = { items, total, page, pageSize: APPLICATIONS_PAGE_SIZE, scope };
  return c.json(response);
});

applicationRoutes.delete('/:id', async (c) => {
  const identity = c.get('identity');
  const scope = scopeOf(identity.role);
  const deleted = await deleteApplication(c.env.DB, identity, c.req.param('id'), scope === 'all' ? null : scope);
  if (!deleted) throw notFound('申请不存在或已被删除');
  return c.body(null, 204);
});
