import { DEPARTMENT_LABELS, type ApplicationsResponse, type Department, type DepartmentApplication } from '@msc-web/content';
import { Button } from '../../../shared/ui/Button';
import { EmptyState } from '../../../shared/ui/feedback';
import { ApplicationCard } from './ApplicationCard';

export interface ApplicationListProps {
  response: ApplicationsResponse;
  /** The Department the list is narrowed to, for officers who read every application. */
  /** 列表所限定的部门，供能查看全部申请的干部使用。 */
  department: Department | undefined;
  canDelete: boolean;
  /** The id of the application being deleted, if any. */
  /** 正在删除的申请的 id（如有）。 */
  deleting: string | null;
  onPage: (page: number) => void;
  onDelete: (application: DepartmentApplication) => void;
}

/**
 * One page of applications as cards, newest first, or the line saying there are none. The filter, the total and the
 * pager around it are ApplicationControls, which stay on screen while the next page loads.
 * 以卡片形式显示的一页申请，最新的在前；没有申请时显示相应的说明。列表周围的筛选、总数与分页是 ApplicationControls，加载下一页期间它们保持显示。
 */
export function ApplicationList(props: ApplicationListProps) {
  const { response } = props;
  const narrowedTo = response.scope === 'all' ? props.department : response.scope;
  if (response.items.length > 0) {
    return (
      <ol className="space-y-4" aria-label="部门申请">
        {response.items.map((application) => (
          <li key={application.id}>
            <ApplicationCard
              application={application}
              canDelete={props.canDelete}
              deleting={props.deleting === application.id}
              onDelete={() => props.onDelete(application)}
            />
          </li>
        ))}
      </ol>
    );
  }
  if (response.total === 0) {
    return (
      <EmptyState title="还没有申请。">
        {narrowedTo ? `第一或第二志愿为${DEPARTMENT_LABELS[narrowedTo].zh}的申请会显示在这里。` : '学生在公开网站提交申请后，会显示在这里。'}
      </EmptyState>
    );
  }
  return (
    <EmptyState title="这一页没有申请。">
      <Button variant="secondary" size="sm" onClick={() => props.onPage(1)}>
        回到第一页
      </Button>
    </EmptyState>
  );
}
