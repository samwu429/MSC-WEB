import { APPLICATION_LIMITS, DEPARTMENTS, DEPARTMENT_LABELS, type ApplicationField, type ApplicationIssue, type Department, type LocalizedText } from '@msc-web/content';
import type { PageContext } from '../context';
import { Icon } from '../components/Icon';
import { Bi, BiText, EmailLink, type Copy } from '../components/common';
import { t } from '../i18n/strings';
import { APPLY_PATH, sitePath } from '../routing/paths';
import {
  HONEYPOT_FIELD,
  controlAria,
  errorId,
  hintId,
  issueText,
  issuesByField,
  optionText,
  textareaText,
  type ApplicationFormValues,
} from './form';
import { APPLY } from './strings';

const SUMMARY_ID = 'apply-errors';

/**
 * Room for the spaces a student may type between the digits of a student number; the server removes them and checks
 * that 9 or 10 digits remain.
 * 为学生可能在学号数字之间输入的空格留出余地；服务器会去掉空格，并检查是否剩下 9 或 10 位数字。
 */
const STUDENT_NUMBER_MAX_LENGTH = 20;

/**
 * One field: its label, an optional hint, the error when the answer needs fixing, then the control. The control
 * gets its id, its ARIA and its error id from the field name, so the error summary can link to it.
 * 一个字段：标签、可选的提示、需要修改时的错误说明，然后是控件。控件的 id、ARIA 属性与错误说明的 id 都由字段名得出，错误汇总因此可以链接到它。
 */
function Field(props: { field: ApplicationField; label: Copy; hint?: Copy; issue: ApplicationIssue | undefined; errorPrefix: string; children: unknown }) {
  return (
    <div class="form__field">
      <label class="form__label" for={props.field}>
        <Bi text={props.label} />
      </label>
      {props.hint && (
        <p class="form__hint" id={hintId(props.field)}>
          <Bi text={props.hint} />
        </p>
      )}
      {props.issue && (
        <p class="form__error" id={errorId(props.field)}>
          <span class="sr-only">{props.errorPrefix}</span>
          <Bi text={issueText(props.issue)} />
        </p>
      )}
      {props.children}
    </div>
  );
}

function isDepartment(value: string): value is Department {
  return (DEPARTMENTS as readonly string[]).includes(value);
}

/** The five Departments in constitution order, after a first option that chooses none. */
/** 按章程顺序列出的五个部门，排在一个表示不选择的首选项之后。 */
function DepartmentOptions(props: { selected: string; none: LocalizedText }) {
  const chosen = isDepartment(props.selected) ? props.selected : '';
  return (
    <>
      <option value="" selected={chosen === ''}>
        {optionText(props.none)}
      </option>
      {DEPARTMENTS.map((department) => (
        <option value={department} selected={chosen === department}>
          {optionText(DEPARTMENT_LABELS[department])}
        </option>
      ))}
    </>
  );
}

/**
 * The summary at the top of a form sent back for fixing: one link to each field that needs it. It takes the focus
 * when the page loads (autofocus, no script), so a keyboard or screen reader user starts there.
 * 退回修改的表单顶部的汇总：每个需要修改的字段各有一个链接。页面加载时它会获得焦点（使用 autofocus，无需脚本），键盘与读屏用户因此从这里开始。
 */
function ErrorSummary({ issues }: { issues: readonly ApplicationIssue[] }) {
  return (
    <div class="notice notice--error form__summary" role="alert" tabindex={-1} autofocus aria-labelledby={SUMMARY_ID}>
      <Icon name="alert" />
      <div>
        <h2 class="form__summary-title" id={SUMMARY_ID}>
          <Bi text={APPLY.errorSummaryTitle} />
        </h2>
        <ul class="form__summary-list">
          {issues.map((issue) => (
            <li>
              <a href={`#${issue.field}`}>
                <Bi text={issueText(issue)} />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function RateLimitedNotice() {
  return (
    <div class="notice notice--error form__summary" role="alert" tabindex={-1} autofocus>
      <Icon name="clock" />
      <div>
        <BiText text={APPLY.rateLimited} />
      </div>
    </div>
  );
}

/**
 * Who reads an application and for how long it is kept, with the way to change or withdraw it when the Group has an
 * email. The address has a line of its own below both languages, so it is never pushed to the next line, and as
 * EmailLink it breaks only when it is wider than the note: after its @, and, where the domain alone is wider than the
 * note, at the line's end. Inside a sentence it would break after its @ even when the whole address fitted on the next
 * line, or, without that break, inside its domain.
 * 谁能看到申请、申请保留多久；联盟填写了邮箱时，还说明如何修改或撤回申请。地址在两种语言之下单独占一行，因此不会被挤到下一行；
 * 作为 EmailLink，它只在比说明栏更宽时才换行：在 @ 之后；若域名本身也比说明栏宽，则在行末断开。若放在句子中，它会在整个地址
 * 放得进下一行时仍在 @ 之后断开，或在没有这个换行点时从域名中间断开。
 */
function PrivacyNote({ email }: { email: string }) {
  return (
    <div class="form__note">
      <Icon name="shield" />
      <div>
        <BiText text={APPLY.privacy} />
        {email && (
          <>
            <p class="form__note-more">{APPLY.withdraw.en}</p>
            <p class="zh-text" lang="zh-CN">
              {APPLY.withdraw.zh}
            </p>
            <p class="form__note-email">
              <EmailLink email={email} />
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * The application form. The browser checks what it can first (required, lengths, the email type); the server checks
 * everything again with the shared validator and, when an answer needs fixing, sends the form back with the summary
 * at the top, each field's error under its label, and the values the student typed.
 * 申请表。浏览器先检查它能检查的内容（必填、长度、邮箱类型）；服务器再用共享校验器检查全部内容，若有需要修改的回答，就把表单退回：
 * 顶部是错误汇总，每个字段的错误显示在其标签之下，并保留学生输入的内容。
 */
export function ApplicationForm(props: { ctx: PageContext; values: ApplicationFormValues; issues: readonly ApplicationIssue[]; rateLimited: boolean }) {
  const { ctx, values, issues } = props;
  const { locale } = ctx;
  const byField = issuesByField(issues);
  const errorPrefix = t(APPLY, 'errorPrefix', locale);
  const aria = (field: ApplicationField, hint = false) => controlAria(field, { hint, issue: byField[field] });

  return (
    <form class="form" method="post" action={sitePath(APPLY_PATH)}>
      {issues.length > 0 && <ErrorSummary issues={issues} />}
      {props.rateLimited && <RateLimitedNotice />}

      <Field field="name" label={APPLY.nameLabel} issue={byField.name} errorPrefix={errorPrefix}>
        <input
          class="form__control"
          type="text"
          id="name"
          name="name"
          value={values.name}
          required
          maxlength={APPLICATION_LIMITS.name}
          autocomplete="name"
          {...aria('name')}
        />
      </Field>

      <Field field="studentNumber" label={APPLY.studentNumberLabel} issue={byField.studentNumber} errorPrefix={errorPrefix}>
        <input
          class="form__control"
          type="text"
          id="studentNumber"
          name="studentNumber"
          value={values.studentNumber}
          required
          maxlength={STUDENT_NUMBER_MAX_LENGTH}
          inputmode="numeric"
          autocomplete="off"
          {...aria('studentNumber')}
        />
      </Field>

      <Field field="email" label={APPLY.emailLabel} hint={APPLY.emailHint} issue={byField.email} errorPrefix={errorPrefix}>
        <input
          class="form__control"
          type="email"
          id="email"
          name="email"
          value={values.email}
          required
          maxlength={APPLICATION_LIMITS.email}
          autocomplete="email"
          {...aria('email', true)}
        />
      </Field>

      <Field field="wechat" label={APPLY.wechatLabel} issue={byField.wechat} errorPrefix={errorPrefix}>
        <input
          class="form__control"
          type="text"
          id="wechat"
          name="wechat"
          value={values.wechat}
          required
          maxlength={APPLICATION_LIMITS.wechat}
          autocomplete="off"
          {...aria('wechat')}
        />
      </Field>

      <div class="form__pair">
        <Field field="firstChoice" label={APPLY.firstChoiceLabel} issue={byField.firstChoice} errorPrefix={errorPrefix}>
          <select class="form__control form__control--select" id="firstChoice" name="firstChoice" required {...aria('firstChoice')}>
            <DepartmentOptions selected={values.firstChoice} none={APPLY.firstChoicePrompt} />
          </select>
        </Field>
        <Field field="secondChoice" label={APPLY.secondChoiceLabel} issue={byField.secondChoice} errorPrefix={errorPrefix}>
          <select class="form__control form__control--select" id="secondChoice" name="secondChoice" {...aria('secondChoice')}>
            <DepartmentOptions selected={values.secondChoice} none={APPLY.secondChoiceNone} />
          </select>
        </Field>
      </div>

      <Field field="introduction" label={APPLY.introductionLabel} hint={APPLY.introductionHint} issue={byField.introduction} errorPrefix={errorPrefix}>
        <textarea
          class="form__control form__control--textarea"
          id="introduction"
          name="introduction"
          rows={8}
          required
          maxlength={APPLICATION_LIMITS.introduction}
          {...aria('introduction', true)}
        >
          {textareaText(values.introduction)}
        </textarea>
      </Field>

      <div class="form__trap" aria-hidden="true">
        <label for={HONEYPOT_FIELD}>{t(APPLY, 'honeypotLabel', locale)}</label>
        <input
          type="text"
          id={HONEYPOT_FIELD}
          name={HONEYPOT_FIELD}
          tabindex={-1}
          autocomplete="off"
          data-1p-ignore=""
          data-lpignore="true"
          data-bwignore=""
          data-form-type="other"
          data-protonpass-ignore="true"
        />
      </div>

      <PrivacyNote email={ctx.settings.contact.email} />

      <div class="form__actions">
        <button class="btn btn--primary" type="submit">
          {t(APPLY, 'submit', locale)}
        </button>
      </div>
    </form>
  );
}
