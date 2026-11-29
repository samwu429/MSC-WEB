import { APPLICATION_FIELDS, APPLICATION_ISSUE_TEXT, applicationIssueKey, type ApplicationField, type ApplicationIssue, type LocalizedText } from '@msc-web/content';

/**
 * The application form as the server reads and redraws it. A form sent back for fixing shows exactly what the
 * student typed, so the values here are the raw strings of the post, never the cleaned ones the validator returns.
 * 服务器读取并重新绘制的申请表。退回修改的表单会原样显示学生输入的内容，因此这里的值是提交时的原始字符串，而不是校验器清理后的值。
 */
export type ApplicationFormValues = Record<ApplicationField, string>;

export const EMPTY_APPLICATION_FORM: ApplicationFormValues = {
  name: '',
  studentNumber: '',
  email: '',
  wechat: '',
  firstChoice: '',
  secondChoice: '',
  introduction: '',
};

/**
 * The honeypot: a text field moved off-screen that people never see or reach, so only a program filling in every field
 * fills it. It is never drawn back with a value. Its name means nothing to autofill: browsers ignore autocomplete="off",
 * and a field named like "website" could be filled from a student's saved profile, which would quietly discard a real
 * application. The form also gives it the attributes 1Password, LastPass and Dashlane document for fields to leave
 * alone, and the ones Bitwarden and Proton Pass use, which Bitwarden honours only when its user turns that on.
 * 蜜罐字段：一个被移出屏幕的文本框，人既看不到也无法用键盘到达，因此只有自动填写所有字段的程序才会填写它。重新绘制表单时从不带上它的值。
 * 它的名字对自动填写没有任何含义：浏览器会忽略 autocomplete="off"，而名为 "website" 之类的字段可能被学生保存的个人资料填上，
 * 这会让一份真实的申请被悄悄丢弃。表单还给它加上了 1Password、LastPass 与 Dashlane 文档中用于让它们跳过某个字段的属性，
 * 以及 Bitwarden 与 Proton Pass 所用的属性；Bitwarden 只有在用户开启相应设置时才会遵从。
 */
export const HONEYPOT_FIELD = 'leave_empty';

/** The values of a posted form. A field sent twice counts with its first value; a missing one is empty. */
/** 提交的表单中的值。重复提交的字段以第一个值为准；缺少的字段为空。 */
export function readApplicationForm(form: URLSearchParams): ApplicationFormValues {
  const values = { ...EMPTY_APPLICATION_FORM };
  for (const field of APPLICATION_FIELDS) values[field] = form.get(field) ?? '';
  return values;
}

/** Whether a program filled the honeypot; anything at all in it counts. */
/** 是否有程序填写了蜜罐字段；其中有任何内容都算。 */
export function honeypotFilled(form: URLSearchParams): boolean {
  return (form.get(HONEYPOT_FIELD) ?? '') !== '';
}

/** Each field's issue; the validator reports at most one per field. */
/** 每个字段的问题；校验器每个字段最多报告一个。 */
export function issuesByField(issues: readonly ApplicationIssue[]): Partial<Record<ApplicationField, ApplicationIssue>> {
  const byField: Partial<Record<ApplicationField, ApplicationIssue>> = {};
  for (const issue of issues) byField[issue.field] ??= issue;
  return byField;
}

export function issueText(issue: ApplicationIssue): LocalizedText {
  return APPLICATION_ISSUE_TEXT[applicationIssueKey(issue)];
}

export function hintId(field: ApplicationField): string {
  return `${field}-hint`;
}

export function errorId(field: ApplicationField): string {
  return `${field}-error`;
}

/** The ARIA a control carries: invalid when it has an issue, described by its hint and then its error. */
/** 控件携带的 ARIA 属性：有问题时标记为无效，并依次由提示与错误说明描述。 */
export function controlAria(field: ApplicationField, options: { hint: boolean; issue: ApplicationIssue | undefined }): { 'aria-invalid'?: 'true'; 'aria-describedby'?: string } {
  const describedBy = [options.hint ? hintId(field) : null, options.issue ? errorId(field) : null].filter(Boolean).join(' ');
  return {
    ...(options.issue ? { 'aria-invalid': 'true' as const } : {}),
    ...(describedBy ? { 'aria-describedby': describedBy } : {}),
  };
}

/**
 * The text of a textarea as markup. A browser drops one line break right after <textarea>, so a value that begins with
 * one gets another in front, and the student sees what they typed.
 * textarea 中作为标记输出的文字。浏览器会去掉紧跟在 <textarea> 之后的一个换行，因此以换行开头的值会在前面再补一个，学生看到的仍是自己输入的内容。
 */
export function textareaText(value: string): string {
  return /^\r?\n/.test(value) ? `\n${value}` : value;
}

/** An option of a select, which holds plain text only: the English and the Chinese on one line. */
/** 下拉选项只能是纯文字：英文与中文写在同一行。 */
export function optionText(text: LocalizedText): string {
  return `${text.en} · ${text.zh}`;
}
