import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../../../app';
import { createTestEnv, testExecutionContext, type TestEnv } from '../../../testing/test-env';
import { APPLICATIONS_PER_HOUR, applicationClientKey } from '../../../../domain/applications/rate-limit';
import { sqlite } from '../../../../infrastructure/d1/testing/sqlite-d1';
import { MAX_APPLICATION_BYTES } from './apply';

const AT = '2026-09-01T00:00:00.000Z';
/** 3:30 PM UTC on Friday 27 November 2026. */
/** 2026 年 11 月 27 日（周五）UTC 下午 3:30。 */
const NOW = new Date('2026-11-27T15:30:00.000Z');
const IP = '203.0.113.7';
const SITE = 'http://localhost';

const VALID = {
  name: 'Wang Xiaoming 王小明',
  studentNumber: '1009 876 543',
  email: 'Xiaoming.Wang@MAIL.utoronto.ca',
  wechat: 'wxm_2026',
  firstChoice: 'academic',
  secondChoice: '',
  introduction: 'Second-year Mathematics.\r\nI led study groups for MAT135.',
  leave_empty: '',
};

/** The honeypot as the form draws it: off-screen, out of the tab order, and marked for password managers to skip. */
/** 表单所绘制的蜜罐字段：在屏幕之外、不在 Tab 顺序中，并标记为让密码管理器跳过。 */
const HONEYPOT_INPUT =
  '<input type="text" id="leave_empty" name="leave_empty" tabindex="-1" autocomplete="off" data-1p-ignore="" data-lpignore="true" data-bwignore="" data-form-type="other" data-protonpass-ignore="true"/>';

function occurrences(html: string, text: string): number {
  return html.split(text).length - 1;
}

function mainOf(html: string): string {
  return html.slice(html.indexOf('<main'), html.indexOf('</main>'));
}

/** The markup of one field, from its wrapper to the next field. */
/** 某个字段的标记，从其外层元素到下一个字段为止。 */
function fieldOf(html: string, id: string): string {
  const start = html.lastIndexOf('<div class="form__field">', html.indexOf(`<label class="form__label" for="${id}">`));
  return html.slice(start, html.indexOf('<div class="form__', start + 10));
}

interface StoredRow {
  id: string;
  name: string;
  student_number: string;
  email: string;
  wechat: string;
  first_choice: string;
  second_choice: string | null;
  introduction: string;
  client_key: string | null;
  created_at: string;
}

describe.skipIf(!sqlite)('Department application form', () => {
  let test: TestEnv;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    test = createTestEnv();
  });

  afterEach(() => {
    test.close();
    vi.useRealTimers();
  });

  async function get(path: string) {
    const ctx = testExecutionContext();
    const response = await app.request(path, {}, test.env, ctx);
    await ctx.settle();
    const html = await response.text();
    expect(html).not.toMatch(/<script|\sstyle=/);
    return { status: response.status, html, headers: response.headers };
  }

  async function post(fields: Record<string, string>, headers: Record<string, string> = {}, raw?: BodyInit) {
    const ctx = testExecutionContext();
    const response = await app.request(
      `${SITE}/apply`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded', origin: SITE, 'cf-connecting-ip': IP, ...headers },
        body: raw ?? new URLSearchParams(fields).toString(),
        redirect: 'manual',
      },
      test.env,
      ctx,
    );
    await ctx.settle();
    const html = await response.text();
    expect(html).not.toMatch(/<script|\sstyle=/);
    return { status: response.status, location: response.headers.get('location'), html, headers: response.headers };
  }

  async function saveSettings(settings: unknown): Promise<void> {
    await test.d1.db
      .prepare("INSERT INTO settings (key, value, updated_at, updated_by) VALUES ('site', ?, ?, 'mem_president')")
      .bind(JSON.stringify(settings), AT)
      .run();
  }

  function stored(): StoredRow[] {
    return test.d1.rows<StoredRow>('SELECT * FROM applications ORDER BY created_at, id');
  }

  function insertApplication(id: string, createdAt: string, clientKey: string | null): void {
    test.d1.raw
      .prepare(
        `INSERT INTO applications (id, name, student_number, email, wechat, first_choice, second_choice, introduction, client_key, created_at)
         VALUES (?, '示例', '1009876543', 'sample@mail.utoronto.ca', 'wx', 'events', NULL, '示例', ?, ?)`,
      )
      .run(id, clientKey, createdAt);
  }

  describe('GET /apply', () => {
    it('shows the hero in English with the Chinese beneath, one h1, and a quiet link to what each Department does', async () => {
      const { status, html, headers } = await get('/apply');
      expect(status).toBe(200);
      expect(headers.get('cache-control')).toBe('public, max-age=60, stale-while-revalidate=300');
      expect(occurrences(html, '<h1')).toBe(1);
      expect(html).toContain('<title>Apply to a Department · UTMMSC Mandarin Scholars Coalition 国语学者联盟</title>');
      expect(html).not.toContain('<meta name="robots"');
      const main = mainOf(html);
      expect(main).toContain('<div class="eyebrow">Join a Department</div><h1 class="page-hero__title">Apply to a Department<span class="zh" lang="zh-CN">申请加入部门</span></h1>');
      expect(main).toContain(
        '<p class="page-hero__lead">Tell us about yourself and the Department you would like to join. Every member may join up to two Departments, and the Head will contact you by email or WeChat.</p>',
      );
      expect(main).toContain('<p class="page-hero__lead zh-text" lang="zh-CN">介绍一下你自己和想加入的部门。每位成员最多可以加入两个部门，部长会通过邮件或微信联系你。</p>');
      expect(main).toMatch(
        /<a class="doc-link page-hero__more" href="\/about#about-departments"><svg[^]*?<\/svg><span>What each Department does<span class="zh" lang="zh-CN">各部门职能<\/span><\/span><\/a>/,
      );
    });

    it('posts the fields to /apply in order, each with a bilingual label, its id and the browser checks', async () => {
      const main = mainOf((await get('/apply')).html);
      expect(main).toContain('<form class="form" method="post" action="/apply">');
      const ids = [...main.matchAll(/<(?:input|select|textarea) class="form__control[^"]*"[^>]* id="([^"]+)"/g)].map((match) => match[1]);
      expect(ids).toEqual(['name', 'studentNumber', 'email', 'wechat', 'firstChoice', 'secondChoice', 'introduction']);

      expect(main).toContain('<label class="form__label" for="name">Name<span class="zh" lang="zh-CN">姓名</span></label>');
      expect(main).toContain('<input class="form__control" type="text" id="name" name="name" value="" required="" maxlength="80" autocomplete="name"/>');
      expect(main).toContain('<label class="form__label" for="studentNumber">Student number<span class="zh" lang="zh-CN">学号</span></label>');
      expect(main).toMatch(/id="studentNumber" name="studentNumber" value="" required="" maxlength="\d+" inputmode="numeric" autocomplete="off"\/>/);
      expect(main).toContain('<label class="form__label" for="email">U of T email<span class="zh" lang="zh-CN">学校邮箱</span></label>');
      expect(main).toContain('<p class="form__hint" id="email-hint">Your @mail.utoronto.ca address<span class="zh" lang="zh-CN">你的 @mail.utoronto.ca 邮箱</span></p>');
      expect(main).toContain(
        '<input class="form__control" type="email" id="email" name="email" value="" required="" maxlength="254" autocomplete="email" aria-describedby="email-hint"/>',
      );
      expect(main).toContain('<label class="form__label" for="wechat">WeChat ID<span class="zh" lang="zh-CN">微信号</span></label>');
      expect(main).toContain('<input class="form__control" type="text" id="wechat" name="wechat" value="" required="" maxlength="50" autocomplete="off"/>');
      expect(main).toContain('<label class="form__label" for="introduction">About you<span class="zh" lang="zh-CN">自我介绍</span></label>');
      expect(main).toContain(
        '<p class="form__hint" id="introduction-hint">Your program and year, why this Department, and anything you have done that fits. Up to 1,000 characters.<span class="zh" lang="zh-CN">你的专业与年级、为什么想加入这个部门，以及相关经历。不超过 1000 字。</span></p>',
      );
      expect(main).toContain(
        '<textarea class="form__control form__control--textarea" id="introduction" name="introduction" rows="8" required="" maxlength="1000" aria-describedby="introduction-hint"></textarea>',
      );
      expect(main).toContain('<button class="btn btn--primary" type="submit">Send application</button>');
      expect(main).not.toContain('aria-invalid');
      expect(main).not.toContain('form__summary');
    });

    it('offers the five Departments in constitution order, the first choice required and the second optional', async () => {
      const main = mainOf((await get('/apply')).html);
      const first = main.slice(main.indexOf('<select class="form__control form__control--select" id="firstChoice"'), main.indexOf('</select>'));
      expect(main).toContain('<label class="form__label" for="firstChoice">First choice<span class="zh" lang="zh-CN">第一志愿</span></label>');
      expect(first).toContain('id="firstChoice" name="firstChoice" required="">');
      expect([...first.matchAll(/<option value="([^"]*)"[^>]*>([^<]*)<\/option>/g)].map((match) => [match[1], match[2]])).toEqual([
        ['', 'Choose a Department · 请选择部门'],
        ['technology', 'Technology Department · 科技部'],
        ['academic', 'Academic Department · 学术部'],
        ['publicity', 'Publicity Department · 宣传部'],
        ['sponsorship', 'Sponsorship Department · 赞助部'],
        ['events', 'Events Department · 活动部'],
      ]);
      expect(first).toContain('<option value="" selected="">');

      const secondStart = main.indexOf('<select class="form__control form__control--select" id="secondChoice"');
      const second = main.slice(secondStart, main.indexOf('</select>', secondStart));
      expect(main).toContain('<label class="form__label" for="secondChoice">Second choice (optional)<span class="zh" lang="zh-CN">第二志愿（可选）</span></label>');
      expect(second).toContain('id="secondChoice" name="secondChoice">');
      expect(second).not.toContain('required');
      expect([...second.matchAll(/<option value="([^"]*)"[^>]*>([^<]*)<\/option>/g)].map((match) => match[2])).toEqual([
        'None · 无',
        'Technology Department · 科技部',
        'Academic Department · 学术部',
        'Publicity Department · 宣传部',
        'Sponsorship Department · 赞助部',
        'Events Department · 活动部',
      ]);
      // The two choices sit side by side from 641px.
      // 两个志愿从 641px 起并排显示。
      expect(main.indexOf('<div class="form__pair">')).toBeLessThan(main.indexOf('id="firstChoice"'));
    });

    it('hides a honeypot off-screen, out of the tab order and away from screen readers', async () => {
      const main = mainOf((await get('/apply')).html);
      expect(main).toContain(`<div class="form__trap" aria-hidden="true"><label for="leave_empty">Leave this empty</label>${HONEYPOT_INPUT}</div>`);
    });

    it('says who reads an application and when it is deleted, in both languages, above the button', async () => {
      const main = mainOf((await get('/apply')).html);
      const note = main.slice(main.indexOf('<div class="form__note">'), main.indexOf('<div class="form__actions">'));
      expect(note).toContain(
        '<p>Only these people can read your application: the President, the Secretary-General, the Head of each Department you choose, and the Head of Technology and the system administrator, who run this website. We use it only to contact you about joining and delete it six months after you send it.</p>',
      );
      expect(note).toContain(
        '<p class="zh-text" lang="zh-CN">只有以下人员能看到你的申请：主席、秘书长、你所选部门的部长，以及负责本网站的科技部部长与系统管理员。我们只会用它联系你加入部门的事，并在你提交六个月后删除。</p>',
      );
      expect(note).not.toContain('mailto:');
      expect(main.indexOf('<div class="form__note">')).toBeLessThan(main.indexOf('type="submit"'));
    });

    it('adds the way to change or withdraw an application once the Group has a contact email', async () => {
      await saveSettings({ contact: { email: 'hello@utmmsc.com' } });
      const main = mainOf((await get('/apply')).html);
      // The address has a line of its own below both languages, where it breaks only when it is wider than the note:
      // after its @, and inside its domain only where the domain alone is wider than the note.
      // 地址在两种语言之下单独占一行，只有比说明栏更宽时才换行：在 @ 之后；只有域名本身比说明栏还宽时才会从域名中间断开。
      expect(main).toContain(
        '<p class="form__note-more">To change or withdraw your application, email:</p><p class="zh-text" lang="zh-CN">如需修改或撤回申请，请发邮件至：</p>' +
          '<p class="form__note-email"><a href="mailto:hello@utmmsc.com">hello@<wbr aria-hidden="true"/>utmmsc.com</a></p>',
      );
      expect(main.match(/mailto:/g)).toHaveLength(1);
    });

    it('shows that applications are closed, without the form, while the switch is off', async () => {
      await saveSettings({ applications: { open: false } });
      const { status, html } = await get('/apply');
      expect(status).toBe(200);
      const main = mainOf(html);
      expect(occurrences(html, '<h1')).toBe(1);
      expect(main).not.toContain('<form');
      expect(main).not.toContain('form__control');
      expect(main).toContain('<div class="notice" role="note">');
      expect(main).toContain('<strong>Applications are closed for now<span class="zh" lang="zh-CN">目前暂不接受申请</span></strong>');
      expect(main).toContain('<p>Department applications usually open at the start of each term.</p><p class="zh-text" lang="zh-CN">部门申请通常在每学期开始时开放。</p>');
    });
  });

  describe('POST /apply', () => {
    it('stores a valid application, cleaned, with a hashed client key and no change log row, and sends the browser on with 303', async () => {
      const response = await post(VALID);
      expect(response.status).toBe(303);
      expect(response.location).toBe('/apply/sent');

      const rows = stored();
      expect(rows).toHaveLength(1);
      const [row] = rows;
      expect(row).toMatchObject({
        name: 'Wang Xiaoming 王小明',
        student_number: '1009876543',
        email: 'xiaoming.wang@mail.utoronto.ca',
        wechat: 'wxm_2026',
        first_choice: 'academic',
        second_choice: null,
        introduction: 'Second-year Mathematics.\nI led study groups for MAT135.',
        created_at: NOW.toISOString(),
      });
      expect(row?.id).toMatch(/^app_[0-9a-f]{32}$/);
      expect(row?.client_key).toBe(await applicationClientKey(IP, '2026-11-27'));
      expect(JSON.stringify(rows)).not.toContain(IP);
      expect(test.d1.rows('SELECT id FROM change_log')).toEqual([]);
    });

    it('stores a second choice that differs from the first', async () => {
      expect((await post({ ...VALID, firstChoice: 'technology', secondChoice: 'events' })).status).toBe(303);
      expect(stored()[0]).toMatchObject({ first_choice: 'technology', second_choice: 'events' });
    });

    it('sends the form back with 400, a summary of links to each field, and each field marked, described and kept as typed', async () => {
      const response = await post({
        ...VALID,
        name: '<script>alert(1)</script>',
        studentNumber: '12345',
        email: 'xiaoming@gmail.com',
        firstChoice: 'events',
        secondChoice: 'events',
        introduction: '',
      });
      expect(response.status).toBe(400);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(stored()).toEqual([]);
      const main = mainOf(response.html);
      expect(occurrences(response.html, '<h1')).toBe(1);

      const summary = main.slice(main.indexOf('form__summary'), main.indexOf('</ul>'));
      expect(main.indexOf('form__summary')).toBeLessThan(main.indexOf('<div class="form__field">'));
      expect(main).toContain('<div class="notice notice--error form__summary" role="alert" tabindex="-1" autofocus="" aria-labelledby="apply-errors">');
      expect(summary).toContain('<h2 class="form__summary-title" id="apply-errors">Please fix the following<span class="zh" lang="zh-CN">请修改以下内容</span></h2>');
      expect([...summary.matchAll(/<li><a href="#([^"]+)">([^<]*)<span class="zh" lang="zh-CN">([^<]*)<\/span><\/a><\/li>/g)].map((match) => match.slice(1))).toEqual([
        ['studentNumber', 'Your student number should be 9 or 10 digits.', '学号应为 9 或 10 位数字。'],
        ['email', 'Use your U of T email, ending in @mail.utoronto.ca or @utoronto.ca.', '请使用以 @mail.utoronto.ca 或 @utoronto.ca 结尾的学校邮箱。'],
        ['secondChoice', 'Your second choice must be different from your first.', '第二志愿不能与第一志愿相同。'],
        ['introduction', 'Tell us a little about yourself.', '请填写自我介绍。'],
      ]);

      const email = fieldOf(main, 'email');
      expect(email).toContain(
        '<p class="form__error" id="email-error"><span class="sr-only">Error: </span>Use your U of T email, ending in @mail.utoronto.ca or @utoronto.ca.<span class="zh" lang="zh-CN">请使用以 @mail.utoronto.ca 或 @utoronto.ca 结尾的学校邮箱。</span></p>',
      );
      expect(email).toContain('value="xiaoming@gmail.com" required="" maxlength="254" autocomplete="email" aria-invalid="true" aria-describedby="email-hint email-error"/>');
      expect(email.indexOf('form__label')).toBeLessThan(email.indexOf('form__error'));
      expect(fieldOf(main, 'studentNumber')).toContain('value="12345"');
      expect(fieldOf(main, 'studentNumber')).toContain('aria-invalid="true" aria-describedby="studentNumber-error"/>');
      expect(fieldOf(main, 'introduction')).toContain('aria-invalid="true" aria-describedby="introduction-hint introduction-error"></textarea>');
      const second = fieldOf(main, 'secondChoice');
      expect(second).toContain('<select class="form__control form__control--select" id="secondChoice" name="secondChoice" aria-invalid="true" aria-describedby="secondChoice-error">');
      expect(second).toContain('<option value="events" selected="">');
      expect(fieldOf(main, 'firstChoice')).toContain('<option value="events" selected="">');

      // Fields without a problem are kept as typed and not marked; text is escaped.
      // 没有问题的字段保留输入内容且不被标记；文字都会被转义。
      const name = fieldOf(main, 'name');
      expect(name).toContain('value="&lt;script&gt;alert(1)&lt;/script&gt;"');
      expect(name).not.toContain('aria-invalid');
      expect(fieldOf(main, 'wechat')).toContain('value="wxm_2026" required=""');
    });

    it('keeps the line breaks of an introduction sent back for fixing', async () => {
      const response = await post({ ...VALID, wechat: '', introduction: '\r\nFirst line\r\nSecond line <b>' });
      expect(response.status).toBe(400);
      expect(fieldOf(mainOf(response.html), 'introduction')).toContain('aria-describedby="introduction-hint">\n\r\nFirst line\r\nSecond line &lt;b&gt;</textarea>');
    });

    it('never draws the honeypot back with a value', async () => {
      const response = await post({ ...VALID, name: '' });
      expect(response.status).toBe(400);
      expect(mainOf(response.html)).toContain(HONEYPOT_INPUT);
    });

    it('answers a filled honeypot exactly like a success and stores nothing', async () => {
      const response = await post({ ...VALID, leave_empty: 'https://spam.example' });
      expect(response.status).toBe(303);
      expect(response.location).toBe('/apply/sent');
      expect(stored()).toEqual([]);
      const invalidToo = await post({ name: 'x', leave_empty: 'x' });
      expect(invalidToo.status).toBe(303);
      expect(stored()).toEqual([]);
    });

    it('stores an application whose website field autofill filled, since the honeypot is no longer called that', async () => {
      // A form loaded before the rename, or a browser that fills a "website" field from a saved profile, must not lose it.
      // 改名之前加载的表单，或用保存的资料填写 "website" 字段的浏览器，都不应让申请丢失。
      expect((await post({ ...VALID, website: 'https://example.com' })).status).toBe(303);
      expect(stored()).toHaveLength(1);
    });

    it('takes twenty applications an hour from one connection, then asks it to wait with the form kept', async () => {
      for (let index = 0; index < APPLICATIONS_PER_HOUR; index += 1) expect((await post({ ...VALID, name: `Applicant ${index}` })).status).toBe(303);
      const limited = await post({ ...VALID, name: `Applicant ${APPLICATIONS_PER_HOUR}` });
      expect(limited.status).toBe(429);
      expect(limited.headers.get('cache-control')).toBe('no-store');
      expect(stored()).toHaveLength(APPLICATIONS_PER_HOUR);
      const main = mainOf(limited.html);
      expect(main).toContain('<div class="notice notice--error form__summary" role="alert" tabindex="-1" autofocus="">');
      expect(main).toContain(
        '<p>Too many applications from this connection. Please try again in an hour.</p><p class="zh-text" lang="zh-CN">该网络提交的申请过多，请一小时后再试。</p>',
      );
      expect(main.indexOf('Too many applications')).toBeLessThan(main.indexOf('<div class="form__field">'));
      expect(fieldOf(main, 'name')).toContain(`value="Applicant ${APPLICATIONS_PER_HOUR}"`);
      expect(fieldOf(main, 'studentNumber')).toContain('value="1009 876 543"');
      expect(main).not.toContain('aria-invalid');

      expect((await post({ ...VALID, name: 'Someone else' }, { 'cf-connecting-ip': '198.51.100.20' })).status).toBe(303);
      expect(stored()).toHaveLength(APPLICATIONS_PER_HOUR + 1);
    });

    it('counts only the past hour, including the end of the previous UTC day', async () => {
      const key = await applicationClientKey(IP, '2026-11-27');
      for (let index = 0; index < APPLICATIONS_PER_HOUR; index += 1) insertApplication(`app_old_${index}`, '2026-11-27T14:20:00.000Z', key);
      expect((await post(VALID)).status).toBe(303);

      vi.setSystemTime(new Date('2026-11-28T00:10:00.000Z'));
      test.d1.exec('DELETE FROM applications');
      const yesterday = await applicationClientKey(IP, '2026-11-27');
      for (let index = 0; index < APPLICATIONS_PER_HOUR; index += 1) insertApplication(`app_late_${index}`, '2026-11-27T23:30:00.000Z', yesterday);
      expect((await post(VALID)).status).toBe(429);
    });

    it('refuses a form sent from another site with 403 and no form, and accepts one without an Origin', async () => {
      const foreign = await post(VALID, { origin: 'https://evil.example' });
      expect(foreign.status).toBe(403);
      expect(foreign.headers.get('cache-control')).toBe('no-store');
      const main = mainOf(foreign.html);
      expect(main).not.toContain('<form');
      expect(main).toContain('<strong>This application could not be sent<span class="zh" lang="zh-CN">无法接收这份申请</span></strong>');
      expect(main).toMatch(/<a class="doc-link" href="\/apply"><svg[^]*?<\/svg><span>Back to the application form<span class="zh" lang="zh-CN">返回申请表<\/span><\/span><\/a>/);
      // A hidden origin passes only when the browser says the form is same-origin.
      // 隐藏的来源只有在浏览器表明表单来自同源时才会通过。
      for (const site of [undefined, 'cross-site', 'same-site', 'none']) {
        const headers: Record<string, string> = site === undefined ? { origin: 'null' } : { origin: 'null', 'sec-fetch-site': site };
        expect((await post(VALID, headers)).status, String(site)).toBe(403);
      }
      expect((await post(VALID, { origin: 'https://evil.example', 'sec-fetch-site': 'same-origin' })).status).toBe(403);
      expect(stored()).toEqual([]);

      const ctx = testExecutionContext();
      const noOrigin = await app.request(
        `${SITE}/apply`,
        { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(VALID).toString(), redirect: 'manual' },
        test.env,
        ctx,
      );
      await ctx.settle();
      expect(noOrigin.status).toBe(303);
      expect(stored()[0]?.client_key).toBe(await applicationClientKey('unknown', '2026-11-27'));
    });

    it('accepts a form from its own page when the browser hides the origin but says the form is same-origin', async () => {
      // A no-referrer policy (some privacy settings) makes a browser send Origin "null" even for its own page's form.
      // no-referrer 策略（某些隐私设置）会让浏览器即使对本站页面的表单也发送 Origin "null"。
      const hidden = await post(VALID, { origin: 'null', 'sec-fetch-site': 'same-origin' });
      expect(hidden.status).toBe(303);
      expect(hidden.location).toBe('/apply/sent');
      expect(stored()).toHaveLength(1);
    });

    it('refuses a body over 16 KB with 413, by its declared length and by what actually arrives', async () => {
      const big = new URLSearchParams({ ...VALID, introduction: 'a'.repeat(MAX_APPLICATION_BYTES) }).toString();
      const declared = await post({}, { 'content-length': String(big.length) }, big);
      expect(declared.status).toBe(413);
      expect(mainOf(declared.html)).toContain('<strong>This application is too long to send<span class="zh" lang="zh-CN">申请内容过长，无法提交</span></strong>');
      expect(mainOf(declared.html)).not.toContain('<form');

      const chunk = new TextEncoder().encode(`introduction=${'b'.repeat(4096)}`);
      let pulled = 0;
      const endless = new ReadableStream<Uint8Array>({
        pull(controller) {
          pulled += 1;
          controller.enqueue(chunk);
        },
      });
      const request = new Request(`${SITE}/apply`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded', origin: SITE },
        body: endless,
        duplex: 'half',
      } as RequestInit);
      expect(request.headers.get('content-length')).toBeNull();
      const ctx = testExecutionContext();
      const streamed = await app.request(request, undefined, test.env, ctx);
      await ctx.settle();
      expect(streamed.status).toBe(413);
      expect(pulled).toBeLessThanOrEqual(MAX_APPLICATION_BYTES / chunk.length + 3);
      expect(stored()).toEqual([]);
    });

    it('accepts the longest real application, an introduction of 1,000 emoji with every field at its limit', async () => {
      const longest = { ...VALID, name: '😀'.repeat(80), wechat: '😀'.repeat(50), introduction: '😀'.repeat(1000) };
      expect(new URLSearchParams(longest).toString().length).toBeLessThan(MAX_APPLICATION_BYTES);
      expect((await post(longest)).status).toBe(303);
      expect(stored()).toHaveLength(1);
    });

    it('refuses every submission with 403 while applications are closed', async () => {
      await saveSettings({ applications: { open: false } });
      const response = await post(VALID);
      expect(response.status).toBe(403);
      const main = mainOf(response.html);
      expect(main).toContain('Applications are closed for now');
      expect(main).not.toContain('<form');
      expect((await post({ ...VALID, leave_empty: 'spam' })).status).toBe(403);
      expect(stored()).toEqual([]);
    });
  });

  describe('GET /apply/sent', () => {
    it('thanks the student in both languages, links home, and stays out of search engines', async () => {
      const { status, html } = await get('/apply/sent');
      expect(status).toBe(200);
      expect(occurrences(html, '<h1')).toBe(1);
      expect(html).toContain('<meta name="robots" content="noindex"/>');
      const main = mainOf(html);
      expect(main).toContain('<h1 class="page-hero__title">Application sent<span class="zh" lang="zh-CN">申请已提交</span></h1>');
      expect(main).toContain('<p class="page-hero__lead">Thank you. The Head of the Department you chose will contact you by email or WeChat.</p>');
      expect(main).toContain('<p class="page-hero__lead zh-text" lang="zh-CN">谢谢！你所选部门的部长会通过邮件或微信联系你。</p>');
      expect(main).toContain('<a class="btn btn--gold" href="/">Back to home</a>');
      expect(main).not.toContain('<form');
    });
  });
});
