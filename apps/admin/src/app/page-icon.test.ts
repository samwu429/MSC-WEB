import { describe, expect, it } from 'vitest';
import { BRAND_ICON_PATH } from '@msc-web/content';
import indexHtml from '../../index.html?raw';

describe('the backend page', () => {
  it('links the tab icon at the same address as the public site, which changes whenever the icon does', () => {
    // index.html is plain HTML, so the address is written out there; this keeps it in step with BRAND_ICON_PATH.
    // index.html 是普通 HTML，地址因此直接写在其中；此测试确保它与 BRAND_ICON_PATH 保持一致。
    expect(indexHtml).toContain(`<link rel="icon" href="${BRAND_ICON_PATH}" type="image/svg+xml" />`);
  });
});
