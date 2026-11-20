/**
 * داده‌های ناوبری، متادیتای پیش‌نمایش ابزارک‌ها و متن‌های تاییدشده هیرو در فاز اول.
 * جداسازی این داده‌ها از کامپوننت‌ها باعث می‌شود اتصال آینده به منوها و فیلدهای وردپرس/ووکامرس ساده‌تر شود.
 */

/** ساختار داده هر آیتم ناوبری در هدر و کشوی موبایل */
export interface NavItem {
  id: string;
  label: string;
  href: string;
}

/** ساختار داده دکمه‌های کاربردی هدر (جستجو، حساب کاربری، سبد خرید) */
export interface UtilityAction {
  id: 'search' | 'account' | 'bag';
  label: string;
  noticeTitle: string;
  noticeMessage: string;
}

/** لینک‌های اصلی هدر دسکتاپ و کشوی منوی موبایل */
export const NAV_ITEMS: readonly NavItem[] = [
  { id: 'home', label: 'Home', href: '#top' },
  { id: 'shop', label: 'Shop', href: '#shop' },
  { id: 'coffee-guide', label: 'Coffee Guide', href: '#coffee-guide' },
  { id: 'our-story', label: 'Our Story', href: '#our-story' },
  { id: 'journal', label: 'Journal', href: '#journal' },
  { id: 'contact', label: 'Contact', href: '#contact' },
];

/**
 * دکمه‌های آیکونی بالای هدر.
 * در این پیش‌نمایش به‌صورت غیرمتصل به سرور هستند و با کلیک، پیام شفاف غیرفعال بودن را نمایش می‌دهند.
 */
export const UTILITY_ACTIONS: readonly UtilityAction[] = [
  {
    id: 'search',
    label: 'Search',
    noticeTitle: 'Search — Preview Placeholder',
    noticeMessage:
      'Product search is a visual placeholder and is not connected to a catalog or backend yet.',
  },
  {
    id: 'account',
    label: 'Account',
    noticeTitle: 'Account — Preview Placeholder',
    noticeMessage:
      'Customer accounts are not active yet. Authentication is reserved for a later phase.',
  },
  {
    id: 'bag',
    label: 'Bag',
    noticeTitle: 'Shopping Bag — Preview Placeholder',
    noticeMessage:
      'The shopping bag is a non-functional visual placeholder. Cart and checkout are reserved for a later phase.',
  },
];

/** متن‌های تاییدشده برند برای بخش هیرو در فاز اول */
export const HERO_COPY = {
  eyebrow: 'SPECIALTY COFFEE',
  headline: 'Coffee is more than a ritual.',
  supportingText:
    'Discover thoughtfully selected coffee and carefully considered roasting for your everyday cup.',
  primaryCta: 'Explore Coffee',
  secondaryCta: 'Our Story',
} as const;
