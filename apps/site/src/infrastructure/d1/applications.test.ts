import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AdminIdentity, ApplicationInput } from '@msc-web/content';
import { deleteApplication, listApplications, storeApplication, type ApplicationRateLimit } from './applications';
import { createSqliteD1, sqlite, type SqliteD1 } from './testing/sqlite-d1';

const PRESIDENT: AdminIdentity = {
  memberId: 'mem_president',
  displayName: '测试主席',
  role: 'president',
  roleLabel: { zh: '主席', en: 'President' },
  permissions: ['applications.view', 'applications.delete'],
  source: 'member',
};

const INPUT: ApplicationInput = {
  name: '王小明',
  studentNumber: '1009876543',
  email: 'xiaoming.wang@mail.utoronto.ca',
  wechat: 'wxm_2026',
  firstChoice: 'academic',
  secondChoice: 'events',
  introduction: '数学专业二年级。',
};

const NOW = new Date('2026-11-27T15:30:00.000Z');

function limit(overrides: Partial<ApplicationRateLimit> = {}): ApplicationRateLimit {
  return { key: 'key-today', windowKeys: ['key-today', 'key-yesterday'], since: '2026-11-27T14:30:00.000Z', max: 5, ...overrides };
}

describe.skipIf(!sqlite)('applications repository', () => {
  let d1: SqliteD1;

  beforeEach(() => {
    d1 = createSqliteD1();
  });

  afterEach(() => d1.close());

  function insert(id: string, clientKey: string | null, createdAt: string, first = 'academic', second: string | null = null): void {
    d1.raw
      .prepare(
        `INSERT INTO applications (id, name, student_number, email, wechat, first_choice, second_choice, introduction, client_key, created_at)
         VALUES (?, 'n', '1009876543', 'e@mail.utoronto.ca', 'w', ?, ?, 'i', ?, ?)`,
      )
      .run(id, first, second, clientKey, createdAt);
  }

  it('stores an application with the key of the day in one statement', async () => {
    const result = await storeApplication(d1.db, INPUT, limit(), NOW);
    expect(result.outcome).toBe('stored');
    if (result.outcome === 'stored') expect(result.application).toEqual({ id: expect.stringMatching(/^app_[0-9a-f]{32}$/), ...INPUT, createdAt: NOW.toISOString() });
    expect(d1.rows('SELECT client_key, first_choice, second_choice FROM applications')).toEqual([{ client_key: 'key-today', first_choice: 'academic', second_choice: 'events' }]);
    expect(d1.statements).toHaveLength(1);
  });

  it("refuses the sixth within the window, counting yesterday's key and ignoring older rows and other clients", async () => {
    insert('a1', 'key-today', '2026-11-27T15:00:00.000Z');
    insert('a2', 'key-today', '2026-11-27T15:10:00.000Z');
    insert('a3', 'key-yesterday', '2026-11-27T14:40:00.000Z');
    insert('a4', 'key-today', '2026-11-27T14:00:00.000Z');
    insert('a5', 'key-someone-else', '2026-11-27T15:20:00.000Z');
    insert('a6', null, '2026-11-27T15:25:00.000Z');
    expect((await storeApplication(d1.db, INPUT, limit(), NOW)).outcome).toBe('stored');
    expect((await storeApplication(d1.db, INPUT, limit(), NOW)).outcome).toBe('stored');
    expect((await storeApplication(d1.db, INPUT, limit(), NOW)).outcome).toBe('limited');
    expect(d1.rows('SELECT id FROM applications')).toHaveLength(8);
  });

  it('holds the five Departments and two different choices in the table itself', async () => {
    expect(() => insert('same', null, NOW.toISOString(), 'events', 'events')).toThrow(/CHECK constraint failed/);
    expect(() => insert('unknown', null, NOW.toISOString(), 'finance')).toThrow(/CHECK constraint failed/);
    expect(() => insert('unknown-second', null, NOW.toISOString(), 'events', 'presidium')).toThrow(/CHECK constraint failed/);
    await expect(storeApplication(d1.db, { ...INPUT, secondChoice: 'academic' }, limit(), NOW)).rejects.toThrow(/CHECK constraint failed/);
    expect(d1.rows('SELECT id FROM applications')).toEqual([]);
  });

  it('lists one Department by first or second choice, newest first, and never reads the rate-limit key', async () => {
    insert('a1', 'k', '2026-11-01T00:00:00.000Z', 'academic');
    insert('a2', 'k', '2026-11-02T00:00:00.000Z', 'events', 'academic');
    insert('a3', 'k', '2026-11-03T00:00:00.000Z', 'technology');
    const academic = await listApplications(d1.db, { department: 'academic', page: 1, pageSize: 50 });
    expect(academic.items.map((item) => item.id)).toEqual(['a2', 'a1']);
    expect(academic.total).toBe(2);
    expect(JSON.stringify(academic)).not.toContain('client');
    const all = await listApplications(d1.db, { department: null, page: 1, pageSize: 2 });
    expect(all).toMatchObject({ total: 3 });
    expect(all.items.map((item) => item.id)).toEqual(['a3', 'a2']);
    expect(d1.statements.every((statement) => !statement.sql.includes('client_key'))).toBe(true);
  });

  it('deletes only within the given Department and logs only a delete that happened', async () => {
    insert('a1', null, NOW.toISOString(), 'technology');
    expect(await deleteApplication(d1.db, PRESIDENT, 'a1', 'academic')).toBe(false);
    expect(d1.rows('SELECT id FROM change_log')).toEqual([]);
    expect(await deleteApplication(d1.db, PRESIDENT, 'a1', null)).toBe(true);
    expect(d1.rows('SELECT action, entity, entity_id, summary FROM change_log')).toEqual([{ action: 'delete', entity: 'application', entity_id: 'a1', summary: '一份部门申请' }]);
    expect(d1.rows('SELECT id FROM applications')).toEqual([]);
  });
});
