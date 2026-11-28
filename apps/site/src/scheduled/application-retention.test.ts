import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestEnv, type TestEnv } from '../testing/test-env';
import { sqlite } from '../infrastructure/d1/testing/sqlite-d1';
import { APPLICATION_RETENTION_DAYS, pruneOldApplications } from './application-retention';

const NOW = new Date('2026-11-27T07:17:00.000Z');
const DAY = 24 * 60 * 60 * 1000;

function ago(ms: number): string {
  return new Date(NOW.getTime() - ms).toISOString();
}

describe.skipIf(!sqlite)('pruneOldApplications', () => {
  let test: TestEnv;

  beforeEach(() => {
    test = createTestEnv();
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    test.close();
  });

  function insert(id: string, createdAt: string, clientKey: string | null = `key-${id}`): void {
    test.d1.raw
      .prepare(
        `INSERT INTO applications (id, name, student_number, email, wechat, first_choice, second_choice, introduction, client_key, created_at)
         VALUES (?, '示例申请人', '1009876543', 'sample@mail.utoronto.ca', 'sample_wx', 'academic', NULL, '示例介绍', ?, ?)`,
      )
      .run(id, clientKey, createdAt);
  }

  function rows(): { id: string; client_key: string | null }[] {
    return test.d1.rows('SELECT id, client_key FROM applications ORDER BY created_at');
  }

  it('deletes applications sent more than 180 days ago and keeps the rest', async () => {
    expect(APPLICATION_RETENTION_DAYS).toBe(180);
    insert('app_old', ago(181 * DAY));
    insert('app_edge', ago(180 * DAY + 60_000));
    insert('app_kept', ago(179 * DAY));

    await pruneOldApplications(test.env, NOW);

    expect(rows().map((row) => row.id)).toEqual(['app_kept']);
    expect(console.log).toHaveBeenCalledWith('[application-retention]', expect.stringContaining('deleted 2 applications'));
  });

  it('clears the rate-limit key of applications older than 24 hours and keeps it on newer ones', async () => {
    insert('app_two_days', ago(2 * DAY));
    insert('app_yesterday', ago(DAY + 60_000));
    insert('app_hour', ago(60 * 60 * 1000));
    insert('app_cleared', ago(3 * DAY), null);

    await pruneOldApplications(test.env, NOW);

    expect(rows()).toEqual([
      { id: 'app_cleared', client_key: null },
      { id: 'app_two_days', client_key: null },
      { id: 'app_yesterday', client_key: null },
      { id: 'app_hour', client_key: 'key-app_hour' },
    ]);
    expect(console.log).toHaveBeenCalledWith('[application-retention]', expect.stringContaining('cleared 2 rate-limit keys'));
  });

  it('runs as one batch of two statements', async () => {
    insert('app_old', ago(200 * DAY));
    test.d1.statements.length = 0;
    await pruneOldApplications(test.env, NOW);
    expect(test.d1.statements.map((statement) => statement.sql.split(' ')[0])).toEqual(['DELETE', 'UPDATE']);
  });
});
