import espressoGuideImage from '../assets/images/nokam_guide_espresso.webp';
import frenchPressGuideImage from '../assets/images/nokam_guide_french_press.webp';
import pourOverGuideImage from '../assets/images/nokam_guide_pourover.webp';

/**
 * داده‌های بخش راهنمای دم‌آوری (Coffee Guide — فاز چهارم).
 * شامل سه روش دم‌آوری بدون مسیر جعلی، قیمت، مشخصات فنی تاییدنشده یا ادعاهای غیرمستند.
 */

/** ساختار داده هر کارت روش دم‌آوری */
export interface CoffeeGuideMethod {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  imageSrc: string;
  imageAlt: string;
}

/** متن‌های تاییدشده هدر بخش Coffee Guide */
export const COFFEE_GUIDE_COPY = {
  eyebrow: 'THE BREWING GUIDE',
  heading: 'Find your way to a better cup.',
  supportingText:
    'Every brewing method brings a different experience. Explore the methods and discover what works for your daily ritual.',
} as const;

/** لیست سه‌گانه روش‌های دم‌آوری با تصاویر مستقل و هماهنگ با هویت بصری NOKAM */
export const COFFEE_GUIDE_METHODS: readonly CoffeeGuideMethod[] = [
  {
    id: 'pour-over',
    name: 'Pour Over',
    subtitle: 'V60',
    description:
      'A manual brewing method that offers control over extraction and a clean, expressive cup.',
    imageSrc: pourOverGuideImage,
    imageAlt:
      'Matte black gooseneck kettle pouring hot water into a ribbed glass V60 pour-over dripper resting on a travertine counter in soft morning light',
  },
  {
    id: 'french-press',
    name: 'French Press',
    subtitle: 'IMMERSION BREWING',
    description:
      'A simple immersion method that produces a rich-bodied cup with a distinctive texture.',
    imageSrc: frenchPressGuideImage,
    imageAlt:
      'Minimalist glass and dark matte French press beside a warm stoneware coffee mug and roasted beans on travertine stone in morning sunlight',
  },
  {
    id: 'espresso',
    name: 'Espresso',
    subtitle: 'PRESSURE BREWING',
    description:
      'A concentrated coffee brewed under pressure, known for its intense flavor and rich texture.',
    imageSrc: espressoGuideImage,
    imageAlt:
      'Fresh golden-crema espresso extracting from a matte black bottomless portafilter into a speckled cream ceramic cup on a travertine tray',
  },
];
