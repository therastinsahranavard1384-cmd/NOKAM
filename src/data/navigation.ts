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
 * دکمه‌های آیکونی بالای هدر (جستجو، حساب کاربری نمایشی و سبد خرید).
 */
export const UTILITY_ACTIONS: readonly UtilityAction[] = [
  {
    id: 'search',
    label: 'Search',
  },
  {
    id: 'account',
    label: 'Account',
  },
  {
    id: 'bag',
    label: 'Bag',
  },
];

/** متن‌های تاییدشده برند برای بخش هیرو در فاز اول */
export const HERO_COPY = {
  eyebrow: 'SPECIALTY COFFEE',
  headline: 'Coffee is more than a ritual.',
  supportingText:
    'Thoughtfully selected specialty coffee, carefully roasted to bring more out of every cup.',
  primaryCta: 'Explore Coffee',
  secondaryCta: 'Our Story',
} as const;
