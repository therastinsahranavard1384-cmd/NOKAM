/**
 * داده‌های بخش پایانی صفحه (Footer).
 * لینک‌ها فقط به مقصدهای واقعی موجود روی صفحه متصل شده‌اند و موارد فاقد صفحه داخلی
 * به‌صورت صریح به‌عنوان Placeholder غیرفعال تعریف شده‌اند.
 */

export interface FooterNavLink {
  id: string;
  label: string;
  /** شناسه مقصد در سایت (top، shop، journal، contact، account، bag، coffee-guide، coffee-philosophy)؛ در صورت نبود صفحه، null است */
  targetId:
    | 'top'
    | 'shop'
    | 'our-story'
    | 'journal'
    | 'contact'
    | 'account'
    | 'bag'
    | 'coffee-guide'
    | 'coffee-philosophy'
    | null;
  href?: string;
}

/** اطلاعات هویت برند در فوتر */
export const FOOTER_BRAND_COPY = {
  title: 'NOKAM',
  subtitle: 'COFFEE ROASTERS',
  supportingText: 'Thoughtfully crafted coffee for the moments that matter.',
} as const;

/** لینک‌های ستون Explore */
export const FOOTER_EXPLORE_ITEMS: readonly FooterNavLink[] = [
  { id: 'footer-home', label: 'Home', targetId: 'top', href: '#top' },
  { id: 'footer-shop', label: 'Shop', targetId: 'shop', href: '#shop' },
  {
    id: 'footer-coffee-guide',
    label: 'Coffee Guide',
    targetId: 'coffee-guide',
    href: '#coffee-guide',
  },
  {
    id: 'footer-our-story',
    label: 'Our Story',
    targetId: 'our-story',
    href: '#our-story',
  },
];

/** لینک‌های ستون Information */
export const FOOTER_INFO_ITEMS: readonly FooterNavLink[] = [
  { id: 'footer-journal', label: 'Journal', targetId: 'journal', href: '#journal' },
  { id: 'footer-contact', label: 'Contact', targetId: 'contact', href: '#contact' },
  { id: 'footer-account', label: 'Account', targetId: 'account', href: '#account' },
  { id: 'footer-bag', label: 'Shopping Bag', targetId: 'bag', href: '#bag' },
];

/** متن‌های بخش فرم دمو خبرنامه در فوتر */
export const FOOTER_NEWSLETTER_COPY = {
  eyebrow: 'NEWSLETTER',
  heading: 'Stay in the loop.',
  supportingText:
    'Receive occasional notes, coffee inspiration, and updates from NOKAM.',
  emailPlaceholder: 'Your email address',
  buttonLabel: 'Subscribe',
  emptyError: 'Please enter your email address.',
  validationError:
    'Please enter a valid email address (for example, name@domain.com).',
  demoNotice:
    'Demo preview only — newsletter sign-up is not connected to a mailing service yet, so your email was not stored or subscribed.',
} as const;

/** اطلاعات نوار پایین فوتر و موارد حقوقی غیرفعال */
export const FOOTER_BOTTOM_COPY = {
  copyright: '© 2026 NOKAM Coffee Roasters. All rights reserved.',
  legalItems: [
    { id: 'privacy-policy', label: 'Privacy Policy' },
    { id: 'terms-conditions', label: 'Terms & Conditions' },
  ],
} as const;
