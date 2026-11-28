/**
 * The site has one set of pages at the root, written in English with the Chinese beside it. Pages used to have an
 * English copy under /en; those addresses now redirect to the same path at the root, so old links keep working.
 * Page code builds links with sitePath.
 * 网站只有一套位于根路径的页面，以英文书写并附上中文。页面过去在 /en 之下有英文版本；这些地址现在会重定向到根路径下的相同路径，
 * 旧链接因此依然有效。页面代码使用 sitePath 生成链接。
 */

export const LEGACY_ENGLISH_PREFIX = '/en';

/**
 * A path with exactly one leading slash. A request for /en//evil.example must never turn into the link
 * "//evil.example", which a browser reads as another host.
 * 只带一个前导斜杠的路径。对 /en//evil.example 的请求绝不能变成链接 "//evil.example"，浏览器会把它当作另一个主机。
 */
export function rooted(path: string): string {
  return `/${path.replace(/^\/+/, '')}`;
}

/** The link for a page path: "/events", or "/" for the home page. */
/** 页面路径对应的链接："/events"；首页为 "/"。 */
export function sitePath(path: string): string {
  return rooted(path);
}

/** Where an old /en address now lives, such as "/events" for "/en/events"; null for any other path. */
/** 旧的 /en 地址现在的位置，例如 "/en/events" 对应 "/events"；其他路径返回 null。 */
export function legacyEnglishTarget(pathname: string): string | null {
  if (pathname === LEGACY_ENGLISH_PREFIX || pathname === `${LEGACY_ENGLISH_PREFIX}/`) return '/';
  if (pathname.startsWith(`${LEGACY_ENGLISH_PREFIX}/`)) return rooted(pathname.slice(LEGACY_ENGLISH_PREFIX.length));
  return null;
}

/** Site sections, for the header navigation and the current-page marker. */
/** 网站板块，用于页眉导航与当前页标记。 */
export const NAV_SECTIONS = ['home', 'events', 'academics', 'people', 'about'] as const;

export type NavSection = (typeof NAV_SECTIONS)[number];

export const SECTION_PATHS: Record<NavSection, string> = {
  home: '/',
  events: '/events',
  academics: '/academics',
  people: '/people',
  about: '/about',
};

/**
 * The part of the About page that says what each Department does. Our People links there instead of repeating the
 * remits beside the Department Leads.
 * 关于页面中说明各部门职能的部分。"我们的团队" 链接到这里，而不是在部长团旁重复列出各部门的职能。
 */
export const ABOUT_DEPARTMENTS_ID = 'about-departments';

export const ABOUT_DEPARTMENTS_PATH = `${SECTION_PATHS.about}#${ABOUT_DEPARTMENTS_ID}`;

/**
 * The Department application form, and the page it leads to once an application is sent. Neither is a section of the
 * header navigation; the home page's join band and the footer link to the form.
 * 部门申请表，以及提交申请后跳转到的页面。两者都不属于页眉导航中的板块；首页的加入色带与页脚链接到申请表。
 */
export const APPLY_PATH = '/apply';

export const APPLY_SENT_PATH = '/apply/sent';

/**
 * Academic Activities at /academics shows test reviews, then interest classes. Each also has a page of its own,
 * reached from the Academic Activities dropdown in the site header, in the same order. Test reviews keep the address
 * they have always had, so links to /reviews keep working.
 * "学术活动" 在 /academics 先展示考前复习，再展示兴趣课。两者也各有自己的页面，从网站页眉的 "学术活动" 下拉菜单进入，
 * 顺序相同。考前复习保留一直以来的地址，因此指向 /reviews 的链接依然有效。
 */
export const ACADEMIC_PAGES = ['reviews', 'interestClasses'] as const;

export type AcademicPageKey = (typeof ACADEMIC_PAGES)[number];

export const ACADEMIC_PAGE_PATHS: Record<AcademicPageKey, string> = {
  reviews: '/reviews',
  interestClasses: '/interest-classes',
};

/**
 * Our People shows everyone at /people in the order of Article 4 of the constitution: the Presidium, then the
 * Department Leads, then the Honorary Advisors. Each group also has a page of its own, reached from the Our People
 * dropdown in the site header, in the same order.
 * "我们的团队" 在 /people 按章程第四条的顺序显示所有人：先主席团，再部长团，最后荣誉顾问。每个团体也有自己的页面，
 * 从网站页眉的 "我们的团队" 下拉菜单进入，顺序相同。
 */
export const PEOPLE_PAGES = ['presidium', 'departments', 'advisors'] as const;

export type PeoplePageKey = (typeof PEOPLE_PAGES)[number];

export const PEOPLE_PAGE_PATHS: Record<PeoplePageKey, string> = {
  presidium: '/people/presidium',
  advisors: '/people/advisors',
  departments: '/people/departments',
};

/** A person's own page, such as /people/per_0123…; the id never changes, so the address stays valid after edits. */
/** 成员的个人页面，例如 /people/per_0123…；编号不会改变，因此修改资料后地址依然有效。 */
export function personPath(id: string): string {
  return `/people/${id}`;
}

/** Ids as the database makes them (per_ and 32 hex digits) and as sample data writes them. */
/** 数据库生成的编号（per_ 加 32 位十六进制数字），以及示例数据中的写法。 */
export function isPersonId(value: string | undefined): value is string {
  return value !== undefined && /^[A-Za-z0-9_-]{1,64}$/.test(value);
}

/** Whether a path is `base` itself or a page under it, such as /reviews/csc108h5 under /reviews. */
/** 路径是否为 `base` 本身或其下的页面，例如 /reviews 之下的 /reviews/csc108h5。 */
export function isWithin(path: string, base: string): boolean {
  return path === base || path.startsWith(`${base}/`);
}

/** Where a section's pages live: under its own path, and for Academic Activities also under the paths of its two pages. */
/** 板块页面所在的位置：板块自身路径之下；"学术活动" 还包括其两个页面的路径之下。 */
function sectionBases(section: NavSection): string[] {
  return section === 'academics' ? [SECTION_PATHS.academics, ...ACADEMIC_PAGES.map((page) => ACADEMIC_PAGE_PATHS[page])] : [SECTION_PATHS[section]];
}

export function sectionOfPath(path: string): NavSection | null {
  if (path === '/') return 'home';
  for (const section of NAV_SECTIONS) {
    if (sectionBases(section).some((base) => base !== '/' && isWithin(path, base))) return section;
  }
  return null;
}

/**
 * The href of a link an editor entered, such as the announcement or join link. A link written for the old English
 * pages (/en/events) points at the page itself; anything else is left as entered.
 * 编辑者填写的链接（例如公告链接或加入链接）的 href。为旧英文页面写的链接（/en/events）改为指向页面本身；其他链接保持原样。
 */
export function siteHref(url: string): string {
  if (!url.startsWith('/') || url.startsWith('//')) return url;
  const cut = url.search(/[?#]/);
  const path = cut === -1 ? url : url.slice(0, cut);
  const target = legacyEnglishTarget(path);
  if (target === null || sectionOfPath(target) === null) return url;
  return `${target}${cut === -1 ? '' : url.slice(cut)}`;
}

/** Adds query parameters to a path, skipping empty values. */
/** 为路径添加查询参数，跳过空值。 */
export function withQuery(path: string, query: Record<string, string | number | null | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== null && value !== undefined && value !== '') params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `${path}?${text}` : path;
}
