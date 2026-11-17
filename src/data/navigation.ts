/**
 * داده‌های ناوبری، متادیتای پیش‌نمایش ابزارک‌ها و متن‌های تاییدشده هیرو در فاز اول.
 * جداسازی این داده‌ها از کامپوننت‌ها باعث می‌شود اتصال آینده به منوها و فیلدهای وردپرس/ووکامرس ساده‌تر شود.
 */

export interface NavItem {
  id: string;
  label: string;
  href: string;
}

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
 * در فاز اول به‌صورت پیش‌نمایش غیرمتصل به سرور هستند و با کلیک، پیام توضیح محدوده فاز اول را نمایش می‌دهند.
 */
export const UTILITY_ACTIONS: readonly UtilityAction[] = [
  {
    id: 'search',
    label: 'Search',
    noticeTitle: 'Search — Phase 01 Preview',
    noticeMessage:
      'Product search is a visual placeholder in Phase 01 and is not connected to a catalog or backend yet.',
  },
  {
    id: 'account',
    label: 'Account',
    noticeTitle: 'Account — Phase 01 Preview',
    noticeMessage:
      'Customer accounts are not active in Phase 01. Authentication is reserved for a later phase.',
  },
  {
    id: 'bag',
    label: 'Bag',
    noticeTitle: 'Shopping Bag — Phase 01 Preview',
    noticeMessage:
      'The shopping bag is a non-functional visual placeholder in Phase 01. Cart and checkout come in a later phase.',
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
