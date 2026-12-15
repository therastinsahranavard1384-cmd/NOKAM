/**
 * داده‌ها، کانال‌های ارتباطی واقعی بدون اطلاعات تماس جعلی، اعتبارسنجی فرم تماس نمایشی
 * و پرسش‌های متداول بخش Contact وب‌سایت NOKAM Coffee Roasters.
 */

export type ContactSubjectOption =
  | ''
  | 'General Inquiry'
  | 'Customer Support'
  | 'Wholesale & Partnerships'
  | 'Coffee Orders & Shipping'
  | 'Brewing Guidance';

export interface ContactInquiryChannel {
  id: string;
  title: string;
  subjectValue: Exclude<ContactSubjectOption, ''>;
  description: string;
  guidance: string;
}

export interface ContactFaqItem {
  id: string;
  question: string;
  answer: string;
  categoryLabel: string;
}

export interface ContactFormValues {
  fullName: string;
  email: string;
  subject: ContactSubjectOption;
  message: string;
}

export type ContactFormErrors = Partial<
  Record<'fullName' | 'email' | 'subject' | 'message', string>
>;

export const CONTACT_HERO_COPY = {
  eyebrow: 'CONTACT NOKAM',
  title: 'Get in Touch',
  supportingText:
    'Whether you are dialing in a filter lot at home, asking about an order, or exploring coffee for your hospitality space, we welcome a thoughtful conversation.',
} as const;

export const CONTACT_SUBJECT_OPTIONS: readonly Exclude<
  ContactSubjectOption,
  ''
>[] = [
  'General Inquiry',
  'Customer Support',
  'Wholesale & Partnerships',
  'Coffee Orders & Shipping',
  'Brewing Guidance',
];

/**
 * کانال‌های ارتباطی صفحه تماس بدون ساخت ایمیل، شماره تلفن یا آدرس ساختگی.
 */
export const CONTACT_INQUIRY_CHANNELS: readonly ContactInquiryChannel[] = [
  {
    id: 'general-inquiries',
    title: 'General Inquiries',
    subjectValue: 'General Inquiry',
    description:
      'Questions about NOKAM Coffee Roasters, seasonal releases, editorial stories in The Journal, or upcoming tastings.',
    guidance: 'Select General Inquiry in the message form to get started.',
  },
  {
    id: 'customer-support',
    title: 'Customer Support',
    subjectValue: 'Customer Support',
    description:
      'Assistance with coffee selection, roast profiles, bag weights (250g and 1kg), Shopping Bag questions, or brewing recommendations.',
    guidance: 'Include your coffee name or brew method for tailored advice.',
  },
  {
    id: 'wholesale-partnerships',
    title: 'Wholesale & Partnerships',
    subjectValue: 'Wholesale & Partnerships',
    description:
      'Tailored coffee programs for specialty cafés, design studios, restaurants, and boutique hospitality spaces.',
    guidance: 'Share your venue style, equipment setup, and estimated weekly volume.',
  },
];

/** پرسش‌های متداول درباره سفارش‌ها، محصولات، ارسال و همکاری عمده */
export const CONTACT_FAQ_ITEMS: readonly ContactFaqItem[] = [
  {
    id: 'faq-roast-freshness',
    categoryLabel: 'Coffee Orders',
    question: 'How fresh are NOKAM coffees roasted before dispatch?',
    answer:
      'All NOKAM coffees are roasted in small batches and shipped as whole beans to preserve volatile aromatics. For filter roasts such as NOKAM No.01 and Seasonal Filter Lot, we recommend resting 5 to 10 days after roasting; espresso expressions shine best 10 to 14 days post-roast.',
  },
  {
    id: 'faq-bag-sizes',
    categoryLabel: 'Products',
    question: 'Which bag weights and formats are offered in the Shop?',
    answer:
      'Core roasts—including NOKAM No.01, No.02, No.03, and Studio Espresso Blend—are available in both 250g and 1kg whole-bean bags. Limited single-lot releases such as NOKAM House Reserve and Seasonal Filter Lot are packed exclusively in 250g whole-bean bags.',
  },
  {
    id: 'faq-shipping-cadence',
    categoryLabel: 'Shipping',
    question: 'How are shipping rates and order details confirmed?',
    answer:
      'Shipping rates and delivery options are calculated prior to final checkout based on order weight and destination. In this interactive storefront preview, items remain saved in your Shopping Bag while payment and fulfillment backends are not yet connected.',
  },
  {
    id: 'faq-choosing-roast',
    categoryLabel: 'Products',
    question: 'Which coffee should I choose for pour-over versus espresso?',
    answer:
      'For clean, expressive pour-over and Kalita brews, start with NOKAM No.01, NOKAM House Reserve, or Seasonal Filter Lot. For syrupy straight espresso or textured milk beverages, NOKAM No.02, NOKAM No.03, and Studio Espresso Blend are calibrated for sweetness and balance.',
  },
  {
    id: 'faq-wholesale',
    categoryLabel: 'Wholesale',
    question: 'How can cafés or hospitality partners inquire about wholesale?',
    answer:
      'Choose Wholesale & Partnerships as your subject in the contact form above and share a brief note on your concept, espresso or filter bar setup, and approximate weekly coffee needs so our team can align sample pairings.',
  },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** اعتبارسنجی کامل فیلدهای فرم تماس برای جلوگیری از ارسال فرم خالی یا نامعتبر */
export function validateContactForm(
  values: ContactFormValues
): ContactFormErrors {
  const errors: ContactFormErrors = {};

  const trimmedName = values.fullName.trim();
  if (!trimmedName) {
    errors.fullName = 'Please enter your full name.';
  } else if (trimmedName.length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  }

  const trimmedEmail = values.email.trim();
  if (!trimmedEmail) {
    errors.email = 'Please enter your email address.';
  } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
    errors.email =
      'Please enter a valid email address (for example, name@domain.com).';
  }

  if (!values.subject) {
    errors.subject = 'Please choose a subject for your inquiry.';
  }

  const trimmedMessage = values.message.trim();
  if (!trimmedMessage) {
    errors.message = 'Please enter a message before submitting.';
  } else if (trimmedMessage.length < 10) {
    errors.message = 'Please provide a brief message (at least 10 characters).';
  }

  return errors;
}
