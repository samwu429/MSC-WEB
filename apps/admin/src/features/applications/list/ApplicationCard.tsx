import type { ReactNode } from 'react';
import type { DepartmentApplication } from '@msc-web/content';
import { Button } from '../../../shared/ui/Button';
import { choiceLabel, formatSubmittedAt } from './application-list';

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold text-ink-muted">{label}</dt>
      <dd className="mt-0.5 break-words text-ink">{children}</dd>
    </div>
  );
}

/**
 * One application as a card: who sent it and how to reach them, the Departments they chose, when they sent it, and
 * their introduction with its line breaks. The delete button appears only for officers who may delete applications.
 * 以卡片显示的一份申请：申请人及其联系方式、所选的部门、提交时间，以及保留换行的自我介绍。只有可以删除申请的干部才会看到删除按钮。
 */
export function ApplicationCard(props: { application: DepartmentApplication; canDelete: boolean; deleting: boolean; onDelete: () => void }) {
  const { application } = props;
  const headingId = `application-${application.id}`;
  return (
    <article aria-labelledby={headingId} className="rounded-xl border border-line bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 id={headingId} className="min-w-0 break-words text-lg font-bold text-brand-900">
          {application.name}
        </h2>
        {props.canDelete && (
          <Button variant="danger" size="sm" busy={props.deleting} disabled={props.deleting} onClick={props.onDelete}>
            删除
            <span className="sr-only">：{application.name} 的申请</span>
          </Button>
        )}
      </div>
      <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <Detail label="学号">
          <span className="tabular-nums">{application.studentNumber}</span>
        </Detail>
        <Detail label="邮箱">
          <a href={`mailto:${application.email}`} className="font-medium text-brand-700 underline-offset-2 hover:underline">
            {application.email}
          </a>
        </Detail>
        <Detail label="微信号">{application.wechat}</Detail>
        <Detail label="第一志愿 / 第二志愿">
          {choiceLabel(application.firstChoice)} / {choiceLabel(application.secondChoice)}
        </Detail>
        <Detail label="提交时间">
          <time dateTime={application.createdAt}>{formatSubmittedAt(application.createdAt)}</time>
        </Detail>
      </dl>
      <div className="mt-4 border-t border-line pt-4">
        <h3 className="text-xs font-semibold text-ink-muted">自我介绍</h3>
        <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">{application.introduction}</p>
      </div>
    </article>
  );
}
