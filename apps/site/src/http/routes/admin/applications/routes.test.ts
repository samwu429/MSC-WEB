import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { APPLICATIONS_PAGE_SIZE, type ApiErrorBody, type ApplicationsResponse, type Department } from '@msc-web/content';
import { app } from '../../../app';
import { TEST_TOKENS, asOfficer, createTestEnv, testExecutionContext, type TestEnv } from '../../../testing/test-env';
import { DELETED_APPLICATION_SUMMARY } from '../../../../infrastructure/d1/applications';
import { sqlite } from '../../../../infrastructure/d1/testing/sqlite-d1';

interface Seed {
  id: string;
  first: Department;
  second?: Department | null;
  createdAt: string;
}

/** Applications sent one minute apart, oldest first. */
/** 每隔一分钟提交一份的申请，最早的在前。 */
function minute(index: number): string {
  return new Date(Date.UTC(2026, 9, 1, 12, index)).toISOString();
}

describe.skipIf(!sqlite)('application routes', () => {
  let test: TestEnv;

  beforeEach(() => {
    test = createTestEnv();
  });

  afterEach(() => test.close());

  function seed(rows: Seed[]): void {
    const insert = test.d1.raw.prepare(
      `INSERT INTO applications (id, name, student_number, email, wechat, first_choice, second_choice, introduction, client_key, created_at)
       VALUES (?, ?, '1009876543', ?, ?, ?, ?, ?, 'hashed-key', ?)`,
    );
    for (const row of rows) {
      insert.run(row.id, `申请人 ${row.id}`, `${row.id}@mail.utoronto.ca`, `wx_${row.id}`, row.first, row.second ?? null, `我是 ${row.id}。\n想加入。`, row.createdAt);
    }
  }

  async function call(path: string, init: RequestInit) {
    const ctx = testExecutionContext();
    const response = await app.request(`/admin/api/applications${path}`, init, test.env, ctx);
    await ctx.settle();
    return response;
  }

  async function list(path: string, token: string = TEST_TOKENS.president): Promise<ApplicationsResponse> {
    const response = await call(path, asOfficer(token));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    return (await response.json()) as ApplicationsResponse;
  }

  async function errorOf(response: Response): Promise<ApiErrorBody['error']> {
    return ((await response.json()) as ApiErrorBody).error;
  }

  const MIXED: Seed[] = [
    { id: 'app_a', first: 'academic', createdAt: minute(1) },
    { id: 'app_b', first: 'events', second: 'academic', createdAt: minute(2) },
    { id: 'app_c', first: 'technology', second: 'events', createdAt: minute(3) },
    { id: 'app_d', first: 'publicity', createdAt: minute(4) },
  ];

  it('gives the President every application, newest first, with each field and without the rate-limit key', async () => {
    seed(MIXED);
    const body = await list('');
    expect(body.scope).toBe('all');
    expect(body.total).toBe(4);
    expect(body.page).toBe(1);
    expect(body.pageSize).toBe(APPLICATIONS_PAGE_SIZE);
    expect(body.items.map((item) => item.id)).toEqual(['app_d', 'app_c', 'app_b', 'app_a']);
    expect(body.items[1]).toEqual({
      id: 'app_c',
      name: '申请人 app_c',
      studentNumber: '1009876543',
      email: 'app_c@mail.utoronto.ca',
      wechat: 'wx_app_c',
      firstChoice: 'technology',
      secondChoice: 'events',
      introduction: '我是 app_c。\n想加入。',
      createdAt: minute(3),
    });
    expect(JSON.stringify(body)).not.toContain('hashed-key');
  });

  it('narrows the list to one Department, counting first and second choices', async () => {
    seed(MIXED);
    const academic = await list('?department=academic');
    expect(academic.items.map((item) => item.id)).toEqual(['app_b', 'app_a']);
    expect(academic.total).toBe(2);
    expect(academic.scope).toBe('all');
    expect((await list('?department=sponsorship')).items).toEqual([]);
  });

  it('pages through applications 50 at a time', async () => {
    seed(Array.from({ length: 55 }, (_, index) => ({ id: `app_${String(index).padStart(2, '0')}`, first: 'academic' as const, createdAt: minute(index) })));
    const first = await list('');
    expect(first.total).toBe(55);
    expect(first.items).toHaveLength(50);
    expect(first.items[0]?.id).toBe('app_54');
    const second = await list('?page=2');
    expect(second.page).toBe(2);
    expect(second.items.map((item) => item.id)).toEqual(['app_04', 'app_03', 'app_02', 'app_01', 'app_00']);
    const beyond = await list('?page=3');
    expect(beyond).toMatchObject({ items: [], total: 55, page: 3 });
  });

  it('refuses a page or a Department it does not know', async () => {
    for (const query of ['?page=0', '?page=-1', '?page=abc', '?page=1.5', '?page=1000000']) {
      const response = await call(query, asOfficer(TEST_TOKENS.president));
      expect(response.status, query).toBe(400);
      expect((await errorOf(response)).code, query).toBe('invalid_page');
    }
    const response = await call('?department=finance', asOfficer(TEST_TOKENS.president));
    expect(response.status).toBe(400);
    expect((await errorOf(response)).code).toBe('invalid_filter');
  });

  it("gives a Department Head only the applications that choose their Department, and refuses another Department's", async () => {
    seed(MIXED);
    const academic = await list('', TEST_TOKENS.academic);
    expect(academic.scope).toBe('academic');
    expect(academic.items.map((item) => item.id)).toEqual(['app_b', 'app_a']);
    expect(academic.total).toBe(2);
    expect((await list('?department=academic', TEST_TOKENS.academic)).items.map((item) => item.id)).toEqual(['app_b', 'app_a']);

    const events = await list('', TEST_TOKENS.events);
    expect(events.scope).toBe('events');
    expect(events.items.map((item) => item.id)).toEqual(['app_c', 'app_b']);

    const refused = await call('?department=events', asOfficer(TEST_TOKENS.academic));
    expect(refused.status).toBe(403);
    expect((await errorOf(refused)).message).toBe('你只能查看第一或第二志愿为学术部的申请');
  });

  it('keeps out officers who may not read applications, members without an office and anyone signed out', async () => {
    seed(MIXED);
    expect((await call('', asOfficer(TEST_TOKENS.finance))).status).toBe(403);
    expect((await call('', asOfficer(TEST_TOKENS.student))).status).toBe(403);
    expect((await call('', {})).status).toBe(401);
    expect((await call('/app_a', asOfficer(TEST_TOKENS.finance, undefined, 'DELETE'))).status).toBe(403);
    expect(test.d1.rows('SELECT id FROM applications')).toHaveLength(4);
  });

  it('lets the President delete an application, logging it under a label that names nobody', async () => {
    seed(MIXED);
    const response = await call('/app_b', asOfficer(TEST_TOKENS.president, undefined, 'DELETE'));
    expect(response.status).toBe(204);
    expect(test.d1.rows('SELECT id FROM applications ORDER BY id')).toEqual([{ id: 'app_a' }, { id: 'app_c' }, { id: 'app_d' }]);

    const log = test.d1.rows<{ action: string; entity: string; entity_id: string; member_id: string; summary: string }>(
      'SELECT action, entity, entity_id, member_id, summary FROM change_log',
    );
    expect(log).toEqual([{ action: 'delete', entity: 'application', entity_id: 'app_b', member_id: 'mem_president', summary: '一份部门申请' }]);
    expect(DELETED_APPLICATION_SUMMARY).toBe('一份部门申请');
    for (const personal of ['申请人', 'app_b@', 'wx_app_b', '1009876543', '想加入']) expect(log[0]?.summary).not.toContain(personal);

    const summary = await app.request('/admin/api/summary', asOfficer(TEST_TOKENS.events), test.env);
    const recent = ((await summary.json()) as { recentChanges: { entity: string; summary: string }[] }).recentChanges;
    expect(recent).toEqual([expect.objectContaining({ entity: 'application', summary: '一份部门申请' })]);
  });

  it('refuses a delete from a Head, who may only read, and changes nothing', async () => {
    seed(MIXED);
    const response = await call('/app_a', asOfficer(TEST_TOKENS.academic, undefined, 'DELETE'));
    expect(response.status).toBe(403);
    expect(test.d1.rows('SELECT id FROM applications')).toHaveLength(4);
    expect(test.d1.rows('SELECT id FROM change_log')).toEqual([]);
  });

  it('answers 404 for an application that is not there and logs nothing', async () => {
    seed(MIXED);
    const response = await call('/app_missing', asOfficer(TEST_TOKENS.president, undefined, 'DELETE'));
    expect(response.status).toBe(404);
    expect((await errorOf(response)).code).toBe('not_found');
    expect((await call('/app_a', asOfficer(TEST_TOKENS.president, undefined, 'DELETE'))).status).toBe(204);
    expect((await call('/app_a', asOfficer(TEST_TOKENS.president, undefined, 'DELETE'))).status).toBe(404);
    expect(test.d1.rows('SELECT entity_id FROM change_log')).toEqual([{ entity_id: 'app_a' }]);
  });
});
