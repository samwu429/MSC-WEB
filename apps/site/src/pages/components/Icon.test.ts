import { describe, expect, it } from 'vitest';
import { BRAND_ICON_PATH, BRAND_MARK_PATH, BRAND_PURPLE } from '@msc-web/content';
import { SITE_CSS } from '../styles/site-css';
import { fnv1a } from '../styles/stylesheet';

interface FsModule {
  readFileSync(path: URL, encoding: 'utf8'): string;
}

/** node:fs, loaded as the D1 test helper loads node:sqlite, since the site's types are the Workers runtime's. */
/** node:fs，与 D1 测试工具加载 node:sqlite 的方式相同，因为本站的类型是 Workers 运行时的类型。 */
const fs = (globalThis as { process?: { getBuiltinModule?: (id: string) => unknown } }).process?.getBuiltinModule?.('node:fs') as FsModule | undefined;

function brandFile(name: string): string {
  if (!fs) throw new Error('node:fs is not available');
  return fs.readFileSync(new URL(`../../../static/brand/${name}`, import.meta.url), 'utf8');
}

describe.skipIf(!fs)('the logo files in /static/brand', () => {
  it.each(['icon.svg', 'logo.svg', 'logo-horizontal.svg'])('%s draws the same mark as the pages and the backend, in the logo purple', (name) => {
    // The pages and the backend draw BRAND_MARK_PATH; these files are data, so a changed mark must be changed here too.
    // 页面与后台使用 BRAND_MARK_PATH 绘制；这些文件是数据，修改图形时这里也必须一起修改。
    const svg = brandFile(name);
    expect(svg).toContain(`<path fill="${BRAND_PURPLE}" d="${BRAND_MARK_PATH}"/>`);
    expect(svg).not.toContain('M 0 132 L 0 6');
  });

  it('lightens the tab icon on a dark browser theme, where the purple is almost invisible', () => {
    // The light purple is 5.3:1 on Chrome's dark tabs, against 1.4:1 for the logo purple.
    // 浅紫色在 Chrome 深色标签上为 5.3:1，标志紫色只有 1.4:1。
    expect(brandFile('icon.svg')).toContain('<style>@media (prefers-color-scheme: dark) { path { fill: #B9A3D6; } }</style>');
  });

  it('links the tab icon at an address with the hash of icon.svg, so a changed icon reaches browsers that have the old one', () => {
    // A browser keeps the icon it has for an address; when this fails after icon.svg changed, use the hash it expects.
    // 浏览器会沿用某个地址下已有的图标；icon.svg 修改后若此处失败，请改用测试期望的哈希值。
    expect(BRAND_ICON_PATH).toBe(`/static/brand/icon.svg?v=${fnv1a(brandFile('icon.svg'))}`);
  });

  it('prints the mark of an event without a photo in the logo purple', () => {
    expect(SITE_CSS).toContain(`  .card__placeholder svg { fill: ${BRAND_PURPLE.toLowerCase()}; }`);
  });
});
