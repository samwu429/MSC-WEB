import { describe, expect, it } from 'vitest';
import { APPLICATION_FIELDS, APPLICATION_ISSUE_TEXT, APPLICATION_LIMITS, validateApplication, type ApplicationIssue } from './application';

const VALID = {
  name: 'Wang Xiaoming 王小明',
  studentNumber: '1009876543',
  email: 'xiaoming.wang@mail.utoronto.ca',
  wechat: 'wxm_2026',
  firstChoice: 'academic',
  secondChoice: '',
  introduction: 'Second-year Mathematics.\nI led study groups for MAT135.',
};

function issuesOf(raw: unknown): Pick<ApplicationIssue, 'field' | 'code'>[] {
  const result = validateApplication(raw);
  if (result.ok) return [];
  return result.issues.map(({ field, code }) => ({ field, code }));
}

describe('validateApplication', () => {
  it('accepts a complete application and keeps the line breaks of the introduction', () => {
    expect(validateApplication(VALID)).toEqual({
      ok: true,
      value: {
        name: 'Wang Xiaoming 王小明',
        studentNumber: '1009876543',
        email: 'xiaoming.wang@mail.utoronto.ca',
        wechat: 'wxm_2026',
        firstChoice: 'academic',
        secondChoice: null,
        introduction: 'Second-year Mathematics.\nI led study groups for MAT135.',
      },
    });
  });

  it('reports every missing field at once, in the order of the form', () => {
    expect(issuesOf({})).toEqual([
      { field: 'name', code: 'required' },
      { field: 'studentNumber', code: 'required' },
      { field: 'email', code: 'required' },
      { field: 'wechat', code: 'required' },
      { field: 'firstChoice', code: 'required' },
      { field: 'introduction', code: 'required' },
    ]);
    expect(issuesOf(null).map((issue) => issue.field)).toEqual(['name', 'studentNumber', 'email', 'wechat', 'firstChoice', 'introduction']);
  });

  it('trims every field and treats whitespace alone as empty', () => {
    const result = validateApplication({ ...VALID, name: '  王小明  ', wechat: '\t wxm_2026  ', introduction: '\n  Hello  \n' });
    expect(result).toMatchObject({ ok: true, value: { name: '王小明', wechat: 'wxm_2026', introduction: 'Hello' } });
    expect(issuesOf({ ...VALID, name: '   ', introduction: ' \r\n ' })).toEqual([
      { field: 'name', code: 'required' },
      { field: 'introduction', code: 'required' },
    ]);
  });

  it('gives each issue the Chinese of its text as the message', () => {
    const result = validateApplication({ ...VALID, email: 'xiaoming@gmail.com' });
    expect(result).toEqual({
      ok: false,
      issues: [{ field: 'email', code: 'not_uoft', message: '请使用以 @mail.utoronto.ca 或 @utoronto.ca 结尾的学校邮箱。' }],
    });
  });

  describe('name', () => {
    it('allows 80 characters and folds a line break into a space', () => {
      expect(validateApplication({ ...VALID, name: 'a'.repeat(80) }).ok).toBe(true);
      expect(issuesOf({ ...VALID, name: 'a'.repeat(81) })).toEqual([{ field: 'name', code: 'too_long' }]);
      expect(validateApplication({ ...VALID, name: 'Wang\r\nXiaoming' })).toMatchObject({ value: { name: 'Wang Xiaoming' } });
    });

    it('counts characters as code points, so an emoji counts once', () => {
      expect(validateApplication({ ...VALID, name: '😀'.repeat(80) }).ok).toBe(true);
      expect(issuesOf({ ...VALID, name: '😀'.repeat(81) })).toEqual([{ field: 'name', code: 'too_long' }]);
    });
  });

  describe('student number', () => {
    it('accepts 9 or 10 digits and removes the spaces between them', () => {
      expect(validateApplication({ ...VALID, studentNumber: '100987654' })).toMatchObject({ value: { studentNumber: '100987654' } });
      expect(validateApplication({ ...VALID, studentNumber: ' 1009 876 543 ' })).toMatchObject({ value: { studentNumber: '1009876543' } });
    });

    it('reads full-width digits typed with a Chinese input method as digits', () => {
      expect(validateApplication({ ...VALID, studentNumber: '１００９　８７６５４３' })).toMatchObject({ value: { studentNumber: '1009876543' } });
    });

    it('refuses other lengths and anything that is not a digit', () => {
      for (const studentNumber of ['10098765', '10098765432', '100987654a', '1009-876-543', '+100987654', '١٠٠٩٨٧٦٥٤٣']) {
        expect(issuesOf({ ...VALID, studentNumber }), studentNumber).toEqual([{ field: 'studentNumber', code: 'invalid' }]);
      }
    });
  });

  describe('email', () => {
    it('accepts both University domains in any case and stores the address in lower case', () => {
      expect(validateApplication({ ...VALID, email: 'Xiaoming.Wang@MAIL.UTORONTO.CA' })).toMatchObject({ value: { email: 'xiaoming.wang@mail.utoronto.ca' } });
      expect(validateApplication({ ...VALID, email: ' x.wang@UToronto.ca ' })).toMatchObject({ value: { email: 'x.wang@utoronto.ca' } });
      expect(validateApplication({ ...VALID, email: 'xiaoming＠mail.utoronto.ca' })).toMatchObject({ value: { email: 'xiaoming@mail.utoronto.ca' } });
    });

    it('refuses other domains, including look-alikes and other University subdomains', () => {
      for (const email of ['xiaoming@gmail.com', 'xiaoming@cs.utoronto.ca', 'xiaoming@mail.utoronto.ca.evil.example', 'xiaoming@notutoronto.ca', 'xiaoming@utoronto.com']) {
        expect(issuesOf({ ...VALID, email }), email).toEqual([{ field: 'email', code: 'not_uoft' }]);
      }
    });

    it('refuses an address without a sensible local part or domain', () => {
      for (const email of ['mail.utoronto.ca', '@mail.utoronto.ca', 'xiao ming@mail.utoronto.ca', 'xiao..ming@mail.utoronto.ca', '.xiaoming@mail.utoronto.ca', 'xiaoming.@mail.utoronto.ca', '<b>@mail.utoronto.ca', 'a@b@mail.utoronto.ca', 'xiaoming@mail.utoronto.ca.', `${'a'.repeat(65)}@mail.utoronto.ca`]) {
        expect(issuesOf({ ...VALID, email }), email).toEqual([{ field: 'email', code: 'invalid' }]);
      }
    });

    it('refuses more than 254 characters', () => {
      const email = `${'a.'.repeat(120)}aaaa@mail.utoronto.ca`;
      expect(email.length).toBeGreaterThan(APPLICATION_LIMITS.email);
      expect(issuesOf({ ...VALID, email })).toEqual([{ field: 'email', code: 'too_long' }]);
    });
  });

  describe('WeChat ID', () => {
    it('allows 50 characters on one line', () => {
      expect(validateApplication({ ...VALID, wechat: 'w'.repeat(50) }).ok).toBe(true);
      expect(issuesOf({ ...VALID, wechat: 'w'.repeat(51) })).toEqual([{ field: 'wechat', code: 'too_long' }]);
      expect(issuesOf({ ...VALID, wechat: 'wxm\n2026' })).toEqual([{ field: 'wechat', code: 'line_break' }]);
      expect(issuesOf({ ...VALID, wechat: 'wxm\r2026' })).toEqual([{ field: 'wechat', code: 'line_break' }]);
    });
  });

  describe('choices', () => {
    it('takes a second choice that differs from the first', () => {
      expect(validateApplication({ ...VALID, firstChoice: 'technology', secondChoice: 'events' })).toMatchObject({
        value: { firstChoice: 'technology', secondChoice: 'events' },
      });
    });

    it('refuses the same Department twice', () => {
      expect(issuesOf({ ...VALID, firstChoice: 'events', secondChoice: 'events' })).toEqual([{ field: 'secondChoice', code: 'same_choice' }]);
    });

    it('refuses a Department that does not exist in either choice', () => {
      expect(issuesOf({ ...VALID, firstChoice: 'finance', secondChoice: 'presidium' })).toEqual([
        { field: 'firstChoice', code: 'invalid' },
        { field: 'secondChoice', code: 'invalid' },
      ]);
    });

    it('treats a missing second choice as none', () => {
      const withoutSecond: Record<string, string> = { ...VALID };
      delete withoutSecond.secondChoice;
      expect(validateApplication(withoutSecond)).toMatchObject({ ok: true, value: { secondChoice: null } });
    });
  });

  describe('introduction', () => {
    it('allows 1,000 characters counted as code points', () => {
      expect(validateApplication({ ...VALID, introduction: '学'.repeat(1000) }).ok).toBe(true);
      expect(validateApplication({ ...VALID, introduction: '😀'.repeat(1000) }).ok).toBe(true);
      expect(issuesOf({ ...VALID, introduction: '😀'.repeat(1001) })).toEqual([{ field: 'introduction', code: 'too_long' }]);
    });

    it('counts a Windows line break once', () => {
      const lines = `${'a'.repeat(499)}\r\n${'b'.repeat(500)}`;
      expect(validateApplication({ ...VALID, introduction: lines })).toMatchObject({ ok: true, value: { introduction: `${'a'.repeat(499)}\n${'b'.repeat(500)}` } });
    });
  });

  it('treats values that are not text as left empty', () => {
    expect(issuesOf({ ...VALID, name: 42, studentNumber: 1009876543, firstChoice: ['academic'] })).toEqual([
      { field: 'name', code: 'required' },
      { field: 'studentNumber', code: 'required' },
      { field: 'firstChoice', code: 'required' },
    ]);
  });

  it('has text in both languages for every problem', () => {
    for (const [key, text] of Object.entries(APPLICATION_ISSUE_TEXT)) {
      expect(APPLICATION_FIELDS, key).toContain(key.split('.')[0]);
      expect(text.en.trim(), key).not.toBe('');
      expect(text.zh.trim(), key).not.toBe('');
    }
    expect(APPLICATION_ISSUE_TEXT['introduction.too_long'].en).toBe('Your introduction can be at most 1,000 characters.');
  });
});
