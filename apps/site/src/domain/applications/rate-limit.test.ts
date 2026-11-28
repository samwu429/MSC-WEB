import { describe, expect, it } from 'vitest';
import { APPLICATIONS_PER_HOUR, applicationClientKey, applicationRateLimit } from './rate-limit';

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

describe('applicationClientKey', () => {
  it('is the hex SHA-256 of the address, the UTC date and the fixed purpose', async () => {
    const key = await applicationClientKey('203.0.113.7', '2026-11-27');
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(key).toBe(await sha256('203.0.113.7\n2026-11-27\nmsc-web:apply'));
    expect(key).not.toContain('203.0.113.7');
  });

  it('changes with the address and with the day', async () => {
    const today = await applicationClientKey('203.0.113.7', '2026-11-27');
    expect(await applicationClientKey('203.0.113.8', '2026-11-27')).not.toBe(today);
    expect(await applicationClientKey('203.0.113.7', '2026-11-28')).not.toBe(today);
    expect(await applicationClientKey(' 203.0.113.7 ', '2026-11-27')).toBe(today);
  });

  it('keys a request without a connecting address as unknown', async () => {
    const unknown = await sha256('unknown\n2026-11-27\nmsc-web:apply');
    for (const ip of [undefined, null, '', '  ']) expect(await applicationClientKey(ip, '2026-11-27')).toBe(unknown);
  });
});

describe('applicationRateLimit', () => {
  it('counts the past hour under the key of the current UTC day', async () => {
    const now = new Date('2026-11-27T15:30:00.000Z');
    const limit = await applicationRateLimit('203.0.113.7', now);
    const key = await applicationClientKey('203.0.113.7', '2026-11-27');
    expect(limit).toEqual({ key, windowKeys: [key, key], since: '2026-11-27T14:30:00.000Z', max: APPLICATIONS_PER_HOUR });
    expect(APPLICATIONS_PER_HOUR).toBe(20);
  });

  it("also counts yesterday's key during the first hour of a UTC day", async () => {
    const limit = await applicationRateLimit('203.0.113.7', new Date('2026-11-28T00:20:00.000Z'));
    expect(limit.key).toBe(await applicationClientKey('203.0.113.7', '2026-11-28'));
    expect(limit.windowKeys).toEqual([limit.key, await applicationClientKey('203.0.113.7', '2026-11-27')]);
    expect(limit.since).toBe('2026-11-27T23:20:00.000Z');
  });
});
