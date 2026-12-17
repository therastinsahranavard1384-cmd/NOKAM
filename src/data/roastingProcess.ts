import roastingSceneImage from '../assets/images/nokam_roasting_scene.webp';
import roastingSceneMobileImage from '../assets/images/nokam_roasting_scene_sm.webp';

/**
 * داده‌های بخش فرآیند برشته‌کاری (Roasting Process — فاز پنجم).
 * متن‌ها به‌صورت روایت آموزشی و تاییدشده نوشته شده‌اند و هیچ ادعای غیرمستندی
 * درباره تاریخچه تاسیس، دستگاه‌های اختصاصی، تامین‌کنندگان یا گواهی‌های برند ندارند.
 */

/** ساختار داده هر مرحله در تایم‌لاین فرآیند برشته‌کاری */
export interface RoastingStage {
  id: string;
  number: string;
  title: string;
  description: string;
}

/** متن‌های تاییدشده هدر و تصویر بخش Roasting Process */
export const ROASTING_COPY = {
  eyebrow: 'THE ART OF ROASTING',
  heading: 'The craft behind every roast.',
  supportingText:
    'Roasting is where careful attention meets the character of coffee. Every stage contributes to the experience in your cup.',
  imageSrc: roastingSceneImage,
  imageSrcMobile: roastingSceneMobileImage,
  imageAlt:
    'Freshly roasted coffee beans cooling inside a matte charcoal and brushed bronze tray with gentle steam rising in warm sunlit roastery light',
} as const;

/** توالی سه‌مرحله‌ای ادیتوریال در فرآیند برشته‌کاری */
export const ROASTING_STAGES: readonly RoastingStage[] = [
  {
    id: 'preparation',
    number: '01',
    title: 'The Preparation',
    description:
      'Every roast begins with careful preparation and an understanding of the coffee being worked with.',
  },
  {
    id: 'roasting',
    number: '02',
    title: 'The Roasting',
    description:
      'Heat and time work together to transform green coffee beans and develop their distinctive character.',
  },
  {
    id: 'final-character',
    number: '03',
    title: 'The Final Character',
    description:
      'The roasting process shapes the aroma, flavor, and overall experience of the coffee in your cup.',
  },
];
