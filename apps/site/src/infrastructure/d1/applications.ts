import type { AdminIdentity, ApplicationInput, Department, DepartmentApplication } from '@msc-web/content';
import { changeStatement } from './change-log';
import { newId } from './records';
import { toDepartmentApplication, type ApplicationRow } from './rows/applications';

/**
 * The applications table: Department applications students send from /apply. A public submission writes no
 * change log row, because the change log records officers' edits; deleting one does, under a label that names no
 * applicant, since every officer can read the log. client_key is written for the rate limit and never read back.
 * applications 表：学生从 /apply 提交的部门申请。公开提交不写修改日志，因为修改日志记录的是干部的编辑；删除申请会写入日志，
 * 但标签中不出现申请人，因为所有干部都能查看日志。client_key 只为提交限制而写入，从不读出。
 */

/** The change log label of a deleted application. */
/** 删除申请时修改日志使用的标签。 */
export const DELETED_APPLICATION_SUMMARY = '一份部门申请';

/** Every column a reader may see, so client_key never leaves the database. */
/** 读取方可以看到的全部列，client_key 因此永远不会被读出数据库。 */
const READ_COLUMNS = 'id, name, student_number, email, wechat, first_choice, second_choice, introduction, created_at';

/** ?1 is a Department, or null for every application: those that name it as their first or second choice. */
/** ?1 为某个部门，为 null 时表示全部申请：第一或第二志愿为该部门的申请。 */
const IN_DEPARTMENT = '(?1 IS NULL OR first_choice = ?1 OR second_choice = ?1)';

/** How a new application counts against the hourly limit of the client that sends it. */
/** 新申请如何计入提交它的客户端的每小时上限。 */
export interface ApplicationRateLimit {
  /** The key the new row carries: the client's key for the current UTC day. */
  /** 新记录携带的键：该客户端在当前 UTC 日期的键。 */
  key: string;
  /** The keys the client had within the window: today's, and yesterday's during the first hour of a UTC day. */
  /** 该客户端在时间窗口内用过的键：当天的键；UTC 每天的第一个小时内还包括前一天的键。 */
  windowKeys: readonly [string, string];
  /** The start of the window, UTC ISO. */
  /** 时间窗口的起点，UTC ISO 时间。 */
  since: string;
  /** Applications the client may store within the window, the new one included. */
  /** 该客户端在时间窗口内最多可以保存的申请数，包括这一份。 */
  max: number;
}

const INSERT_COLUMNS = ['id', 'name', 'student_number', 'email', 'wechat', 'first_choice', 'second_choice', 'introduction', 'client_key', 'created_at'] as const;

/**
 * One statement that stores the application only while the client has stored fewer than the limit within the window,
 * so two submissions arriving at the same moment can never both slip under it.
 * 一条语句：只有当该客户端在时间窗口内保存的申请少于上限时才保存这份申请，因此同时到达的两次提交不可能都绕过上限。
 */
const INSERT_WITHIN_LIMIT_SQL = `INSERT INTO applications (${INSERT_COLUMNS.join(', ')})
  SELECT ${INSERT_COLUMNS.map(() => '?').join(', ')}
  WHERE (SELECT COUNT(*) FROM applications WHERE client_key IN (?, ?) AND created_at > ?) < ?`;

export type ApplicationStore = { outcome: 'stored'; application: DepartmentApplication } | { outcome: 'limited' };

export async function storeApplication(db: D1Database, input: ApplicationInput, limit: ApplicationRateLimit, now: Date = new Date()): Promise<ApplicationStore> {
  const id = newId('app');
  const createdAt = now.toISOString();
  const result = await db
    .prepare(INSERT_WITHIN_LIMIT_SQL)
    .bind(
      id,
      input.name,
      input.studentNumber,
      input.email,
      input.wechat,
      input.firstChoice,
      input.secondChoice,
      input.introduction,
      limit.key,
      createdAt,
      limit.windowKeys[0],
      limit.windowKeys[1],
      limit.since,
      limit.max,
    )
    .run();
  if ((result.meta.changes ?? 0) === 0) return { outcome: 'limited' };
  return { outcome: 'stored', application: { id, ...input, createdAt } };
}

export interface ApplicationPage {
  items: DepartmentApplication[];
  /** Applications across every page. */
  /** 所有页中的申请总数。 */
  total: number;
}

/** One page of applications, newest first, of one Department (first or second choice) or of all. Pages count from 1. */
/** 某一部门（第一或第二志愿）或全部申请中的一页，最新的在前。页码从 1 开始。 */
export async function listApplications(db: D1Database, options: { department: Department | null; page: number; pageSize: number }): Promise<ApplicationPage> {
  const offset = (options.page - 1) * options.pageSize;
  const [count, page] = await Promise.all([
    db.prepare(`SELECT COUNT(*) AS total FROM applications WHERE ${IN_DEPARTMENT}`).bind(options.department).first<{ total: number }>(),
    db
      .prepare(`SELECT ${READ_COLUMNS} FROM applications WHERE ${IN_DEPARTMENT} ORDER BY created_at DESC, id DESC LIMIT ?2 OFFSET ?3`)
      .bind(options.department, options.pageSize, offset)
      .all<ApplicationRow>(),
  ]);
  return { items: page.results.map(toDepartmentApplication), total: Number(count?.total ?? 0) };
}

/**
 * Deletes an application, if it is within `department` (null for any), with its change log row in the same batch.
 * Answers whether a row was deleted.
 * 删除一份申请（须属于 `department`；为 null 时不限部门），并在同一批次中写入修改日志。返回是否删除了记录。
 */
export async function deleteApplication(db: D1Database, identity: AdminIdentity, id: string, department: Department | null): Promise<boolean> {
  const [deleted] = await db.batch([
    db.prepare(`DELETE FROM applications WHERE id = ?2 AND ${IN_DEPARTMENT}`).bind(department, id),
    changeStatement(db, identity, { action: 'delete', entity: 'application', entityId: id, summary: DELETED_APPLICATION_SUMMARY }),
  ]);
  return (deleted?.meta.changes ?? 0) > 0;
}

export interface ApplicationPrune {
  deleted: number;
  keysCleared: number;
}

/**
 * The daily retention: deletes applications sent before `sentBefore`, and forgets the rate-limit key of those sent
 * before `keysBefore`. One batch, so the run costs a single round trip.
 * 每日的保留期限处理：删除在 `sentBefore` 之前提交的申请，并清除在 `keysBefore` 之前提交的申请的提交限制键。一次批处理，只需一次往返。
 */
export async function pruneApplications(db: D1Database, options: { sentBefore: string; keysBefore: string }): Promise<ApplicationPrune> {
  const [deleted, cleared] = await db.batch([
    db.prepare('DELETE FROM applications WHERE created_at < ?').bind(options.sentBefore),
    db.prepare('UPDATE applications SET client_key = NULL WHERE client_key IS NOT NULL AND created_at < ?').bind(options.keysBefore),
  ]);
  return { deleted: deleted?.meta.changes ?? 0, keysCleared: cleared?.meta.changes ?? 0 };
}
