import {
  DEPARTMENTS,
  DEPARTMENT_LABELS,
  formatClock,
  formatLongDate,
  torontoWallTime,
  wallDateOf,
  type ApplicationListQuery,
  type ApplicationScope,
  type Department,
} from '@msc-web/content';
import type { FilterOption } from '../../../shared/ui/FilterButtons';

/**
 * What the application list shows, kept in its address (?department=academic&page=2) so a reload or a shared link
 * opens the same view. Values from the address are untrusted: an unknown Department means all, and a page that is not
 * a whole number of at least 1 means the first.
 * 申请列表显示的内容，保存在其地址中（?department=academic&page=2），刷新或分享链接时打开的是同一视图。地址中的值不可信：
 * 未知的部门视为全部，不是不小于 1 的整数的页码视为第一页。
 */
export interface ApplicationView {
  department?: Department;
  page: number;
}

/** The highest page the server accepts. */
/** 服务器接受的最大页码。 */
const MAX_PAGE = 100_000;

export function parseApplicationView(params: URLSearchParams): ApplicationView {
  const department = DEPARTMENTS.find((candidate) => candidate === params.get('department'));
  const raw = params.get('page') ?? '';
  const page = /^\d{1,6}$/.test(raw) ? Number(raw) : 1;
  return { department, page: page >= 1 && page <= MAX_PAGE ? page : 1 };
}

/**
 * What to ask the server for. Only an officer who reads every application chooses a Department; a Head's own is
 * implied, so a link carrying another Department never asks for it.
 * 向服务器请求的内容。只有能查看全部申请的干部才会选择部门；部长默认就是本部门，因此带有其他部门的链接不会去请求它。
 */
export function applicationQuery(view: ApplicationView, scope: ApplicationScope | null): ApplicationListQuery {
  return scope === 'all' && view.department ? { department: view.department, page: view.page } : { page: view.page };
}

/** The filter buttons for officers who read every application: 全部, then the five Departments in constitution order. */
/** 供能查看全部申请的干部使用的筛选按钮：全部，然后按章程顺序列出五个部门。 */
export const DEPARTMENT_FILTERS: readonly FilterOption<Department>[] = [
  { value: undefined, label: '全部' },
  ...DEPARTMENTS.map((department) => ({ value: department, label: DEPARTMENT_LABELS[department].zh })),
];

/** The line a Department Head reads in place of the filter. */
/** 部长看到的说明，代替筛选按钮。 */
export function scopeNotice(scope: Department): string {
  return `你只能看到第一或第二志愿为${DEPARTMENT_LABELS[scope].zh}的申请。`;
}

export function choiceLabel(department: Department | null): string {
  return department ? DEPARTMENT_LABELS[department].zh : '无';
}

export function pageCount(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

/**
 * When an application was sent, in Toronto time: "2026年11月20日 10:04". A value that is not a timestamp is shown
 * unchanged.
 * 申请的提交时间（多伦多时间）："2026年11月20日 10:04"。无法解析的值原样显示。
 */
export function formatSubmittedAt(at: string): string {
  const instant = new Date(at);
  if (Number.isNaN(instant.getTime())) return at;
  const wallTime = torontoWallTime(instant);
  return `${formatLongDate(wallDateOf(wallTime), 'zh')} ${formatClock(wallTime, 'zh')}`;
}
