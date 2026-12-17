import philosophyPouroverImage from '../assets/images/nokam_philosophy_pourover.webp';
import philosophyPouroverMobileImage from '../assets/images/nokam_philosophy_pourover_sm.webp';

/**
 * داده‌های بخش فلسفه قهوه (Coffee Philosophy — فاز سوم).
 * تمامی متن‌ها مطابق بریف تاییدشده برند و بدون هیچ ادعای غیرمستند (تاریخ تاسیس، مزرعه یا گواهی) نوشته شده‌اند.
 */

export const PHILOSOPHY_COPY = {
  eyebrow: 'OUR PHILOSOPHY',
  heading: 'Good coffee begins long before the first sip.',
  supportingText:
    'We believe great coffee is shaped by thoughtful choices, attention to detail, and an appreciation for the everyday ritual of brewing.',
  ctaLabel: 'Discover Our Philosophy',
  imageSrc: philosophyPouroverImage,
  imageSrcMobile: philosophyPouroverMobileImage,
  imageAlt:
    'Pour-over coffee brewing with a matte black gooseneck kettle pouring hot water into a ribbed glass dripper over a warm stoneware cup in soft natural window light',
} as const;
