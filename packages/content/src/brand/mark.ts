/**
 * The mark of the UTMMSC logo, shared by the public site and the backend so both draw the same shape: two curves
 * sweeping out to the right, the upper one shorter. The outline is the artwork's own (utlogo.ai), moved so that its
 * corner is at 0,0; the logo files in apps/site/static/brand carry the same outline, and a site test checks they match.
 * UTMMSC 标志中的图形，公开网站与后台共用，两处画出的形状因此相同：两道向右扫出的弧形，上面一道较短。轮廓取自原图稿
 * （utlogo.ai），只平移到以 0,0 为左上角；apps/site/static/brand 中的标志文件使用同一轮廓，网站的测试会检查两者一致。
 */
export const BRAND_MARK_PATH =
  'M0 33.84L0 108.67C0 108.67 19.65 96.18 54.59 93.81C73.16 92.55 92.21 96.61 108.74 105.28C116.98 109.61 125.5 115.43 131.98 122.18C147.64 138.51 155 156.67 155 156.67C155 156.67 151.64 109.09 124.65 78.84C105.31 57.18 75.3 40.83 42.98 35.51C16.65 31.18 0 33.84 0 33.84Z' +
  'M28 0L28 20.67C28 20.67 67.81 22.01 99.81 42.01C139.81 67.01 147.67 98 147.67 98C147.67 98 143.52 61.67 111.98 31.84C78.31 0.01 28 0 28 0Z';

/** The box the outline fills exactly, as an SVG viewBox. */
/** 轮廓恰好填满的方框，作为 SVG 的 viewBox。 */
export const BRAND_MARK_VIEWBOX = '0 0 155 156.67';

/** The logo's purple, as the artwork gives it (0.365 0.22 0.541 in sRGB). */
/** 标志的紫色，取自原图稿（sRGB 下的 0.365 0.22 0.541）。 */
export const BRAND_PURPLE = '#5D388A';

/**
 * The address the public pages and the backend link as the tab icon: apps/site/static/brand/icon.svg with a hash of
 * its content. A browser goes on showing the icon it has for an address for days after the file changes, so a new icon
 * needs a new address; a site test checks the hash against the file, and a backend test checks that its page links
 * this address.
 * 公开页面与后台作为标签页图标链接的地址：apps/site/static/brand/icon.svg，并附带其内容的哈希值。文件更改后，浏览器
 * 仍会在数天内沿用某个地址下已有的图标，因此新图标需要新地址；网站的测试会核对哈希值与文件一致，后台的测试会检查其页面
 * 链接的是这个地址。
 */
export const BRAND_ICON_PATH = '/static/brand/icon.svg?v=4e67f850';
