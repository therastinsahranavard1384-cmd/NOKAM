import no01LightImage from '../assets/images/nokam_no_01_light.webp';
import no02MediumImage from '../assets/images/nokam_no_02_medium.webp';
import no03DarkImage from '../assets/images/nokam_no_03_dark.webp';

/**
 * داده‌های بخش قهوه‌های منتخب (فاز دوم: Featured Coffees).
 * متن‌ها بدون ادعای منشأ، مزرعه، گواهی، امتیاز یا قیمت ساختگی نوشته شده‌اند
 * و آماده اتصال به محصولات ووکامرس یا CMS در فازهای بعدی هستند.
 */

/** ساختار داده هر محصول منتخب در صفحه اصلی */
export interface FeaturedCoffee {
  id: string;
  name: string;
  roastLevel: string;
  description: string;
  imageSrc: string;
  imageAlt: string;
}

/** متن‌های تاییدشده هدر بخش Featured Coffees */
export const FEATURED_SECTION_COPY = {
  eyebrow: 'THE COLLECTION',
  heading: 'A selection worth slowing down for.',
  supportingText: 'Three expressions of coffee, thoughtfully presented.',
} as const;

/** لیست سه‌گانه محصولات منتخب NOKAM در سه پروفیل رُست */
export const FEATURED_COFFEES: readonly FeaturedCoffee[] = [
  {
    id: 'nokam-no-01',
    name: 'NOKAM No.01',
    roastLevel: 'Light Roast',
    description:
      'Delicate and bright, roasted gently to preserve clean aroma and subtle natural clarity.',
    imageSrc: no01LightImage,
    imageAlt:
      'Minimalist matte ivory NOKAM No.01 Light Roast coffee pouch resting on travertine stone beside roasted beans in warm sunlight',
  },
  {
    id: 'nokam-no-02',
    name: 'NOKAM No.02',
    roastLevel: 'Medium Roast',
    description:
      'Balanced and composed, developed for quiet sweetness and an effortless everyday cup.',
    imageSrc: no02MediumImage,
    imageAlt:
      'Minimalist matte sand-kraft NOKAM No.02 Medium Roast coffee pouch standing on travertine stone beside roasted beans in warm sunlight',
  },
  {
    id: 'nokam-no-03',
    name: 'NOKAM No.03',
    roastLevel: 'Dark Roast',
    description:
      'Deep and velvety, roasted slowly for a rounded body and a warm, lingering finish.',
    imageSrc: no03DarkImage,
    imageAlt:
      'Minimalist matte charcoal-espresso NOKAM No.03 Dark Roast coffee pouch standing on travertine stone beside roasted beans in warm sunlight',
  },
];
