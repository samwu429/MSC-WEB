import { BRAND_MARK_PATH, BRAND_MARK_VIEWBOX, BRAND_PURPLE } from '@msc-web/content';

/**
 * The mark from the UTMMSC logo, two purple curves sweeping out to the right, drawn from the same outline as on the
 * public site. It is decorative: the name beside it carries the meaning.
 * UTMMSC 标志中的图形，两道向右扫出的紫色弧形，与公开网站使用同一轮廓。它只是装饰，含义由旁边的名称表达。
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox={BRAND_MARK_VIEWBOX} fill={BRAND_PURPLE} aria-hidden="true">
      <path d={BRAND_MARK_PATH} />
    </svg>
  );
}
