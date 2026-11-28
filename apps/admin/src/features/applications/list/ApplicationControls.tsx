import type { ApplicationScope, Department } from '@msc-web/content';
import { Button } from '../../../shared/ui/Button';
import { FilterButtons } from '../../../shared/ui/FilterButtons';
import { DEPARTMENT_FILTERS, scopeNotice } from './application-list';

/**
 * The controls around the list of applications. The page keeps them mounted while another Department or page loads,
 * so the button just pressed keeps the focus and screen readers hear the new total.
 * 申请列表周围的控件。切换部门或翻页加载期间，页面保持这些控件不变，刚按下的按钮因此保留焦点，读屏软件也会读出新的总数。
 */

/**
 * The row above the list: the Department filter, or for a Head the line saying which applications they see, and the
 * total, which stays empty until the list has loaded.
 * 列表上方的一行：部门筛选按钮（部长看到的则是说明其能看到哪些申请的一行文字）以及总数；列表加载完成之前总数为空。
 */
export function ApplicationToolbar(props: {
  scope: ApplicationScope;
  department: Department | undefined;
  total: number | null;
  onDepartment: (department: Department | undefined) => void;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      {props.scope === 'all' ? (
        <FilterButtons label="志愿部门" value={props.department} options={DEPARTMENT_FILTERS} onChange={props.onDepartment} />
      ) : (
        <p className="text-sm text-ink-soft">{scopeNotice(props.scope)}</p>
      )}
      <p className="text-sm font-semibold text-ink" aria-live="polite">
        {props.total === null ? '' : `共 ${props.total} 份申请`}
      </p>
    </div>
  );
}

/** The pager below the list, shown once there is more than one page or the address asks for a later one. */
/** 列表下方的分页，在超过一页或地址要求的不是第一页时显示。 */
export function ApplicationPager(props: { page: number; pages: number; onPage: (page: number) => void }) {
  if (props.pages <= 1 && props.page <= 1) return null;
  return (
    <nav className="mt-6 flex flex-wrap items-center justify-center gap-3" aria-label="申请分页">
      <Button variant="secondary" size="sm" disabled={props.page <= 1} onClick={() => props.onPage(props.page - 1)}>
        上一页
      </Button>
      <span className="text-sm tabular-nums text-ink-muted">
        第 {props.page} / {props.pages} 页
      </span>
      <Button variant="secondary" size="sm" disabled={props.page >= props.pages} onClick={() => props.onPage(props.page + 1)}>
        下一页
      </Button>
    </nav>
  );
}
