import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { APPLICATIONS_PAGE_SIZE, applicationScopeFor, type DepartmentApplication } from '@msc-web/content';
import { applicationSearchParams, applicationsApi } from '../../shared/api/endpoints';
import { useLoad } from '../../shared/data/useLoad';
import { FAILED_ACTION_LABELS, LoadFailedNotice } from '../../shared/feedback/notices';
import { errorMessage } from '../../shared/forms/issues';
import { useSession } from '../../shared/session/SessionProvider';
import { useConfirm } from '../../shared/ui/confirm';
import { Notice, Spinner } from '../../shared/ui/feedback';
import { PageHeader } from '../../shared/ui/layout';
import { ApplicationPager, ApplicationToolbar } from './list/ApplicationControls';
import { ApplicationList } from './list/ApplicationList';
import { applicationQuery, pageCount, parseApplicationView, type ApplicationView } from './list/application-list';

/**
 * /applications: the Department applications students send from the public site. Every officer with the permission
 * reads them here; a Department Head sees only those choosing their Department, and only the officers who read all of
 * them may delete one.
 * /applications：学生从公开网站提交的部门申请。拥有权限的干部都在这里查看；部长只能看到选择了本部门的申请，只有能查看全部申请的干部才能删除申请。
 */
export function ApplicationsPage() {
  const { state: session, can } = useSession();
  const scope = session.status === 'signed-in' ? applicationScopeFor(session.identity.role) : null;
  const [searchParams, setSearchParams] = useSearchParams();
  const view = parseApplicationView(searchParams);
  const query = applicationQuery(view, scope);
  const { state, reload } = useLoad(() => applicationsApi.list(query), [query.department, query.page]);
  const loadedTotal = state.status === 'ready' ? state.data.total : null;
  // The pager keeps the last total it was given while the next page loads, so it stays on screen with the focus in it.
  // 加载下一页期间，分页沿用最近一次得到的总数，因此一直显示，焦点也留在其中。
  const [knownTotal, setKnownTotal] = useState<number | null>(null);
  if (loadedTotal !== null && loadedTotal !== knownTotal) setKnownTotal(loadedTotal);
  const confirm = useConfirm();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [deleted, setDeleted] = useState<string | null>(null);

  function show(change: Partial<ApplicationView>) {
    setSearchParams(applicationSearchParams({ ...view, ...change }), { replace: true });
  }

  function showPage(page: number) {
    setDeleted(null);
    show({ page });
  }

  async function remove(application: DepartmentApplication, lastOnPage: boolean) {
    const confirmed = await confirm({
      title: `删除 ${application.name} 的申请？`,
      message: '申请会被永久删除，无法恢复。申请人要求撤回，或招新结束后不再需要时再删除。',
      confirmLabel: '删除申请',
      tone: 'danger',
    });
    if (!confirmed) return;
    setDeleting(application.id);
    setFailure(null);
    setDeleted(null);
    try {
      await applicationsApi.remove(application.id);
      setDeleted(application.name);
      // A page emptied by the delete gives way to the one before it.
      // 删除后变空的页面改为显示前一页。
      if (lastOnPage && view.page > 1) show({ page: view.page - 1 });
      else reload();
    } catch (error) {
      setFailure(error);
    } finally {
      setDeleting(null);
    }
  }

  return (
    <>
      <PageHeader
        title="部门申请"
        description="学生在公开网站 /apply 提交的加入部门申请，最新的在最上面，提交时间为多伦多时间。申请在提交六个月后自动删除。"
      />
      {failure !== null && (
        <div className="mb-5">
          <Notice tone="error" title={FAILED_ACTION_LABELS.delete}>
            {errorMessage(failure)}
          </Notice>
        </div>
      )}
      {deleted !== null && (
        <div className="mb-5">
          <Notice tone="success">已删除 {deleted} 的申请。</Notice>
        </div>
      )}
      {scope && (
        <ApplicationToolbar
          scope={scope}
          department={query.department}
          total={loadedTotal}
          onDepartment={(department) => {
            setDeleted(null);
            show({ department, page: 1 });
          }}
        />
      )}
      {state.status === 'loading' && <Spinner label="正在加载部门申请" />}
      {state.status === 'error' && <LoadFailedNotice title="无法加载部门申请" error={state.error} onRetry={reload} />}
      {state.status === 'ready' && (
        <ApplicationList
          response={state.data}
          department={query.department}
          canDelete={can('applications.delete')}
          deleting={deleting}
          onPage={showPage}
          onDelete={(application) => void remove(application, state.data.items.length === 1)}
        />
      )}
      {knownTotal !== null && state.status !== 'error' && <ApplicationPager page={view.page} pages={pageCount(knownTotal, APPLICATIONS_PAGE_SIZE)} onPage={showPage} />}
    </>
  );
}
