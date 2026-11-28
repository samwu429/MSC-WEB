import type { LocalizedText } from '../locale/locale';
import { DEPARTMENTS, type Department } from '../people/positions';
import { characterCount, cleanText } from '../validation/fields';
import { asRecord } from '../validation/issues';

/**
 * Department recruitment: a student applies on the public site to join one of the five Departments, naming a first
 * choice and, because a member may join up to two Departments, an optional second one. Officers read applications in
 * the backend and contact the student by email or WeChat; an application is deleted six months after it was sent.
 * 部门招新：学生在公开网站上申请加入五个部门之一，填写第一志愿；由于每位成员最多可以加入两个部门，还可以填写第二志愿。
 * 干部在后台查看申请，并通过邮件或微信联系学生；申请在提交六个月后删除。
 */
export interface DepartmentApplication {
  id: string;
  name: string;
  /** 9 or 10 digits, spaces removed. */
  /** 9 或 10 位数字，已去掉空格。 */
  studentNumber: string;
  /** A U of T address, lowercased. */
  /** 多伦多大学邮箱，已转为小写。 */
  email: string;
  wechat: string;
  firstChoice: Department;
  /** Null when the student named only one Department; never the same as the first choice. */
  /** 学生只填写了一个部门时为 null；不会与第一志愿相同。 */
  secondChoice: Department | null;
  /** Plain text; line breaks are kept. */
  /** 纯文本，保留换行。 */
  introduction: string;
  /** UTC ISO timestamp of when it was sent. */
  /** 提交时间，UTC ISO 时间戳。 */
  createdAt: string;
}

export type ApplicationInput = Omit<DepartmentApplication, 'id' | 'createdAt'>;

/** The form fields, in the order the form shows them; each is also the id of its control. */
/** 表单字段，按表单显示的顺序排列；每个字段名同时是其控件的 id。 */
export const APPLICATION_FIELDS = ['name', 'studentNumber', 'email', 'wechat', 'firstChoice', 'secondChoice', 'introduction'] as const;

export type ApplicationField = (typeof APPLICATION_FIELDS)[number];

/** Lengths in characters as a reader counts them (Unicode code points), after trimming. */
/** 按读者理解的字符数（Unicode 码位）计算的长度上限，在去除首尾空白之后计算。 */
export const APPLICATION_LIMITS = {
  name: 80,
  email: 254,
  wechat: 50,
  introduction: 1000,
} as const;

/** The University addresses a student may apply with, compared in lower case. */
/** 学生可用于申请的多伦多大学邮箱域名，按小写比较。 */
export const APPLICATION_EMAIL_DOMAINS = ['mail.utoronto.ca', 'utoronto.ca'] as const;

/** Every problem a field can have; a field reports at most one at a time. */
/** 每个字段可能出现的问题；一个字段一次最多报告一个问题。 */
export type ApplicationIssueKind =
  | { field: 'name'; code: 'required' | 'too_long' }
  | { field: 'studentNumber'; code: 'required' | 'invalid' }
  | { field: 'email'; code: 'required' | 'too_long' | 'invalid' | 'not_uoft' }
  | { field: 'wechat'; code: 'required' | 'too_long' | 'line_break' }
  | { field: 'firstChoice'; code: 'required' | 'invalid' }
  | { field: 'secondChoice'; code: 'invalid' | 'same_choice' }
  | { field: 'introduction'; code: 'required' | 'too_long' };

/** "email.not_uoft" and the like: one key for each problem. */
/** 例如 "email.not_uoft"：每种问题一个键。 */
export type ApplicationIssueKey = ApplicationIssueKind extends infer Kind
  ? Kind extends { field: infer Field extends string; code: infer Code extends string }
    ? `${Field}.${Code}`
    : never
  : never;

/** An issue as every validator reports it, with the problem it names; `message` is the Chinese of its text. */
/** 与其他校验器格式相同的问题，并注明问题种类；`message` 为其文字的中文。 */
export type ApplicationIssue = ApplicationIssueKind & { message: string };

/**
 * What the form says about each problem, in English with the Chinese beneath, as the public site shows it.
 * 表单对每种问题的说明，与公开网站一样，以英文为主并在下方附上中文。
 */
export const APPLICATION_ISSUE_TEXT: Record<ApplicationIssueKey, LocalizedText> = {
  'name.required': { en: 'Enter your name.', zh: '请填写姓名。' },
  'name.too_long': { en: `Your name can be at most ${APPLICATION_LIMITS.name} characters.`, zh: `姓名不能超过 ${APPLICATION_LIMITS.name} 个字。` },
  'studentNumber.required': { en: 'Enter your student number.', zh: '请填写学号。' },
  'studentNumber.invalid': { en: 'Your student number should be 9 or 10 digits.', zh: '学号应为 9 或 10 位数字。' },
  'email.required': { en: 'Enter your U of T email.', zh: '请填写学校邮箱。' },
  'email.too_long': { en: `Your email can be at most ${APPLICATION_LIMITS.email} characters.`, zh: `邮箱不能超过 ${APPLICATION_LIMITS.email} 个字符。` },
  'email.invalid': { en: 'Enter an email address such as name@mail.utoronto.ca.', zh: '请填写有效的邮箱地址，例如 name@mail.utoronto.ca。' },
  'email.not_uoft': {
    en: 'Use your U of T email, ending in @mail.utoronto.ca or @utoronto.ca.',
    zh: '请使用以 @mail.utoronto.ca 或 @utoronto.ca 结尾的学校邮箱。',
  },
  'wechat.required': { en: 'Enter your WeChat ID.', zh: '请填写微信号。' },
  'wechat.too_long': { en: `Your WeChat ID can be at most ${APPLICATION_LIMITS.wechat} characters.`, zh: `微信号不能超过 ${APPLICATION_LIMITS.wechat} 个字符。` },
  'wechat.line_break': { en: 'Your WeChat ID must fit on one line.', zh: '微信号不能换行。' },
  'firstChoice.required': { en: 'Choose the Department you would most like to join.', zh: '请选择第一志愿。' },
  'firstChoice.invalid': { en: 'Choose one of the five Departments.', zh: '请从五个部门中选择。' },
  'secondChoice.invalid': { en: 'Choose one of the five Departments, or None.', zh: '请从五个部门中选择，或选择 “无”。' },
  'secondChoice.same_choice': { en: 'Your second choice must be different from your first.', zh: '第二志愿不能与第一志愿相同。' },
  'introduction.required': { en: 'Tell us a little about yourself.', zh: '请填写自我介绍。' },
  'introduction.too_long': {
    en: `Your introduction can be at most ${APPLICATION_LIMITS.introduction.toLocaleString('en-CA')} characters.`,
    zh: `自我介绍不能超过 ${APPLICATION_LIMITS.introduction} 字。`,
  },
};

export function applicationIssueKey(issue: ApplicationIssueKind): ApplicationIssueKey {
  return `${issue.field}.${issue.code}` as ApplicationIssueKey;
}

export type ApplicationValidation = { ok: true; value: ApplicationInput } | { ok: false; issues: ApplicationIssue[] };

/** A submitted value as text; anything that is not a string counts as left empty. */
/** 以文字形式读取提交的值；任何不是字符串的值都视为未填写。 */
function submitted(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/**
 * Text typed with a Chinese input method may come in full-width forms, such as "１２３" or "＠"; NFKC turns them into
 * the ASCII a student number or an email address is made of.
 * 用中文输入法输入的文字可能是全角形式，例如 "１２３" 或 "＠"；NFKC 会把它们转换为学号与邮箱所用的 ASCII 字符。
 */
function halfWidth(value: string): string {
  return value.normalize('NFKC');
}

/** A dot-separated local part of letters, digits and _ + -, as University addresses are made. */
/** 由字母、数字与 _ + - 组成、以点分隔的邮箱用户名，与多伦多大学邮箱的构成一致。 */
const EMAIL_LOCAL = /^[a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*$/;
const EMAIL_LOCAL_MAX = 64;
const EMAIL_DOMAIN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

function emailProblem(email: string): 'invalid' | 'not_uoft' | null {
  const at = email.lastIndexOf('@');
  if (at <= 0) return 'invalid';
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (local.length > EMAIL_LOCAL_MAX || !EMAIL_LOCAL.test(local) || !EMAIL_DOMAIN.test(domain)) return 'invalid';
  return (APPLICATION_EMAIL_DOMAINS as readonly string[]).includes(domain) ? null : 'not_uoft';
}

function isDepartment(value: string): value is Department {
  return (DEPARTMENTS as readonly string[]).includes(value);
}

/**
 * Reads an application from untrusted form values and reports every field's problem at once, so the student fixes the
 * whole form in one pass. Text is trimmed and cleaned as in every other validator; the student number loses its
 * spaces, and the email is lowercased.
 * 从不可信的表单值中读取一份申请，并一次报告所有字段的问题，学生因此可以一次改完整张表单。文字与其他校验器一样去除首尾空白并清理；
 * 学号去掉空格，邮箱转为小写。
 */
export function validateApplication(raw: unknown): ApplicationValidation {
  const body = asRecord(raw);
  const issues: ApplicationIssue[] = [];
  const report = (kind: ApplicationIssueKind) => issues.push({ ...kind, message: APPLICATION_ISSUE_TEXT[applicationIssueKey(kind)].zh });

  const name = cleanText(submitted(body.name)).replace(/\s*\n\s*/g, ' ');
  if (!name) report({ field: 'name', code: 'required' });
  else if (characterCount(name) > APPLICATION_LIMITS.name) report({ field: 'name', code: 'too_long' });

  const studentNumber = halfWidth(cleanText(submitted(body.studentNumber))).replace(/\s+/g, '');
  if (!studentNumber) report({ field: 'studentNumber', code: 'required' });
  else if (!/^\d{9,10}$/.test(studentNumber)) report({ field: 'studentNumber', code: 'invalid' });

  const email = halfWidth(cleanText(submitted(body.email))).trim().toLowerCase();
  if (!email) report({ field: 'email', code: 'required' });
  else if (characterCount(email) > APPLICATION_LIMITS.email) report({ field: 'email', code: 'too_long' });
  else {
    const problem = emailProblem(email);
    if (problem) report({ field: 'email', code: problem });
  }

  const wechat = cleanText(submitted(body.wechat));
  if (wechat.includes('\n')) report({ field: 'wechat', code: 'line_break' });
  else if (!wechat) report({ field: 'wechat', code: 'required' });
  else if (characterCount(wechat) > APPLICATION_LIMITS.wechat) report({ field: 'wechat', code: 'too_long' });

  const first = submitted(body.firstChoice).trim();
  const firstChoice = isDepartment(first) ? first : null;
  if (!first) report({ field: 'firstChoice', code: 'required' });
  else if (!firstChoice) report({ field: 'firstChoice', code: 'invalid' });

  const second = submitted(body.secondChoice).trim();
  const secondChoice = isDepartment(second) ? second : null;
  if (second && !secondChoice) report({ field: 'secondChoice', code: 'invalid' });
  else if (secondChoice && secondChoice === firstChoice) report({ field: 'secondChoice', code: 'same_choice' });

  const introduction = cleanText(submitted(body.introduction));
  if (!introduction) report({ field: 'introduction', code: 'required' });
  else if (characterCount(introduction) > APPLICATION_LIMITS.introduction) report({ field: 'introduction', code: 'too_long' });

  if (issues.length > 0 || !firstChoice) return { ok: false, issues };
  return { ok: true, value: { name, studentNumber, email, wechat, firstChoice, secondChoice, introduction } };
}
