import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminIdentity } from '@msc-web/content';
import { app } from '../../../app';
import { createTestEnv, type TestEnv } from '../../../testing/test-env';
import { PNG_3X2 } from '../../../../domain/media/sniffing/testing/fixtures';
import { sqlite } from '../../../../infrastructure/d1/testing/sqlite-d1';

/**
 * No office grants only applications.view today, so this file gives one member that identity to show that reading
 * applications alone never opens uploads, which serve the editing forms.
 * 目前没有任何职位只拥有 applications.view，因此本文件为一位成员赋予这样的身份，以证明仅能查看申请时永远无法使用上传功能，上传只服务于编辑表单。
 */
vi.mock('../../../../domain/access/identity', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../../../domain/access/identity')>();
  const reader: AdminIdentity = {
    memberId: 'mem_reader',
    displayName: '只读干部',
    role: 'head_events',
    roleLabel: { zh: '活动部部长', en: 'Head of Events' },
    permissions: ['applications.view'],
    source: 'member',
  };
  return {
    ...original,
    identityForMember: (member: { id: string; displayName: string; role: string }) => (member.id === 'mem_reader' ? reader : original.identityForMember(member)),
  };
});

describe.skipIf(!sqlite)('uploads for an officer who only reads applications', () => {
  let test: TestEnv;

  beforeEach(() => {
    test = createTestEnv();
    test.members.set('token-reader', { id: 'mem_reader', displayName: '只读干部', role: 'head_events' });
  });

  afterEach(() => test.close());

  function upload(token: string) {
    return app.request(
      '/admin/api/uploads?kind=image&name=a.png',
      { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/octet-stream' }, body: PNG_3X2 },
      test.env,
    );
  }

  it('reads applications but cannot upload', async () => {
    expect((await app.request('/admin/api/applications', { headers: { authorization: 'Bearer token-reader' } }, test.env)).status).toBe(200);
    expect((await upload('token-reader')).status).toBe(403);
    expect(test.d1.rows('SELECT key FROM media')).toEqual([]);
  });

  it('still lets an officer with an edit permission upload', async () => {
    expect((await upload('token-head-events')).status).toBe(201);
  });
});
