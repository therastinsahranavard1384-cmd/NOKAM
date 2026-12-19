import houseReserveImage from '../assets/images/nokam_hero_packaging.webp';
import espressoGuideImage from '../assets/images/nokam_guide_espresso.webp';
import pourOverGuideImage from '../assets/images/nokam_guide_pourover.webp';
import no01LightImage from '../assets/images/nokam_no_01_light.webp';
import no02MediumImage from '../assets/images/nokam_no_02_medium.webp';
import no03DarkImage from '../assets/images/nokam_no_03_dark.webp';

/** دسته‌بندی‌های فیلتر فروشگاه NOKAM */
export type ShopCategory = 'All Coffee' | 'Espresso' | 'Filter' | 'Specialty';

/** گزینه‌های مرتب‌سازی محصولات فروشگاه */
export type ShopSortOption = 'featured' | 'price-asc' | 'price-desc';

/** وزن‌های قابل انتخاب برای بسته‌بندی قهوه */
export type CoffeeWeightLabel = '250g' | '1kg';

/** مشخصات هر گزینه وزن و قیمت متناظر آن */
export interface CoffeeWeightOption {
  label: CoffeeWeightLabel;
  fullLabel: string;
  price: number;
  variantId?: string;
  sku?: string;
  stock?: number;
  isActive?: boolean;
}

/** ساختار هر ردیف محصول داخل سبد خرید (تفکیک‌شده بر اساس محصول و وزن بسته) */
export interface BagItem {
  product: ShopProduct;
  weightOption: CoffeeWeightOption;
  quantity: number;
}

/** شناسه یکتا برای هر ترکیب محصول و وزن */
export function getBagItemKey(
  productId: string,
  weightLabel: CoffeeWeightLabel
): string {
  return `${productId}:${weightLabel}`;
}

/** ساختار کامل داده هر محصول در صفحه فروشگاه و صفحه جزئیات محصول */
export interface ShopProduct {
  id: string;
  slug: string;
  dbProductId?: string;
  isActive?: boolean;
  name: string;
  roastLevel: string;
  origin: string;
  processingMethod: string;
  primaryCategory: Exclude<ShopCategory, 'All Coffee'>;
  categories: readonly Exclude<ShopCategory, 'All Coffee'>[];
  shortDescription: string;
  fullDescription: string;
  tastingNotes: readonly string[];
  price: number;
  weight: string;
  weightOptions: readonly CoffeeWeightOption[];
  brewRecommendation: string;
  featuredRank: number;
  imageSrc: string;
  imageAlt: string;
}

/** فهرست تب‌های دسته‌بندی قابل انتخاب در فروشگاه */
export const SHOP_CATEGORIES: readonly ShopCategory[] = [
  'All Coffee',
  'Espresso',
  'Filter',
  'Specialty',
];

/** گزینه‌های مرتب‌سازی نمایش محصولات */
export const SHOP_SORT_OPTIONS: readonly {
  value: ShopSortOption;
  label: string;
}[] = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
];

/** متن‌های سرصفحه صفحه فروشگاه */
export const SHOP_HEADER_COPY = {
  eyebrow: 'THE ROASTERY SHOP',
  heading: 'Small-batch coffee roasted for everyday rituals.',
  supportingText:
    'Explore our current roasts across filter, espresso, and limited specialty releases—crafted for clarity, balance, and quiet sweetness.',
} as const;

/** کاتالوگ محصولات فروشگاه NOKAM */
export const SHOP_PRODUCTS: readonly ShopProduct[] = [
  {
    id: 'nokam-no-01',
    slug: 'nokam-no-01',
    name: 'NOKAM No.01',
    roastLevel: 'Light Roast',
    origin: 'Yirgacheffe, Ethiopia',
    processingMethod: 'Washed',
    primaryCategory: 'Filter',
    categories: ['Filter'],
    shortDescription:
      'Delicate and bright, roasted gently to preserve clean aroma and subtle natural clarity.',
    fullDescription:
      'Roasted on a gentle light curve to keep delicate aromatics intact. Grown at high elevation in Yirgacheffe and cleanly washed, No.01 opens with crisp citrus brightness and floral lift before settling into a silky, honeyed finish suited to slow morning pour-overs.',
    tastingNotes: ['Bergamot', 'White Peach', 'Blossom Honey'],
    price: 22,
    weight: '250g Whole Bean',
    weightOptions: [
      { label: '250g', fullLabel: '250g Whole Bean', price: 22 },
      { label: '1kg', fullLabel: '1kg Whole Bean', price: 76 },
    ],
    brewRecommendation: 'Pour-Over · AeroPress',
    featuredRank: 1,
    imageSrc: no01LightImage,
    imageAlt:
      'Minimalist matte ivory NOKAM No.01 Light Roast coffee pouch resting on travertine stone beside roasted beans in warm sunlight',
  },
  {
    id: 'nokam-no-02',
    slug: 'nokam-no-02',
    name: 'NOKAM No.02',
    roastLevel: 'Medium Roast',
    origin: 'Huila, Colombia',
    processingMethod: 'Washed',
    primaryCategory: 'Filter',
    categories: ['Filter', 'Espresso'],
    shortDescription:
      'Balanced and composed, developed for quiet sweetness and an effortless everyday cup.',
    fullDescription:
      'Our versatile house medium profile, sourced from smallholder lots in Huila and developed evenly for natural sweetness and round texture. Structured enough for balanced espresso extraction while remaining clean and approachable through drip or immersion brews.',
    tastingNotes: ['Toasted Almond', 'Caramel', 'Milk Chocolate'],
    price: 21,
    weight: '250g Whole Bean',
    weightOptions: [
      { label: '250g', fullLabel: '250g Whole Bean', price: 21 },
      { label: '1kg', fullLabel: '1kg Whole Bean', price: 72 },
    ],
    brewRecommendation: 'Pour-Over · Espresso · French Press',
    featuredRank: 2,
    imageSrc: no02MediumImage,
    imageAlt:
      'Minimalist matte sand-kraft NOKAM No.02 Medium Roast coffee pouch standing on travertine stone beside roasted beans in warm sunlight',
  },
  {
    id: 'nokam-no-03',
    slug: 'nokam-no-03',
    name: 'NOKAM No.03',
    roastLevel: 'Dark Roast',
    origin: 'Sul de Minas, Brazil & Aceh, Sumatra',
    processingMethod: 'Natural & Wet-Hulled',
    primaryCategory: 'Espresso',
    categories: ['Espresso'],
    shortDescription:
      'Deep and velvety, roasted slowly for a rounded body and a warm, lingering finish.',
    fullDescription:
      'Developed with extended caramelization and gentle airflow control for rich texture without harsh bitterness. Extracts with dense crema as straight espresso and holds its warm chocolate and roasted nut depth cleanly through steamed milk.',
    tastingNotes: ['Dark Cacao', 'Roasted Hazelnut', 'Molasses'],
    price: 22,
    weight: '250g Whole Bean',
    weightOptions: [
      { label: '250g', fullLabel: '250g Whole Bean', price: 22 },
      { label: '1kg', fullLabel: '1kg Whole Bean', price: 76 },
    ],
    brewRecommendation: 'Espresso · Moka Pot · Milk Drinks',
    featuredRank: 3,
    imageSrc: no03DarkImage,
    imageAlt:
      'Minimalist matte charcoal-espresso NOKAM No.03 Dark Roast coffee pouch standing on travertine stone beside roasted beans in warm sunlight',
  },
  {
    id: 'nokam-house-reserve',
    slug: 'nokam-house-reserve',
    name: 'NOKAM House Reserve',
    roastLevel: 'Light-Medium Roast',
    origin: 'Tarrazú, Costa Rica',
    processingMethod: 'Yellow Honey',
    primaryCategory: 'Specialty',
    categories: ['Specialty', 'Filter'],
    shortDescription:
      'Signature seasonal release with silky body, stone-fruit sweetness, and crisp finish.',
    fullDescription:
      'Curated in small lots from high-altitude micro-mills in Tarrazú for drinkers who enjoy nuance alongside daily drinkability. Honey-processed and roasted just past light development to unlock velvety sweetness, ripe orchard fruit, and a long tea-like aftertaste.',
    tastingNotes: ['Apricot', 'Raw Cane Sugar', 'Oolong'],
    price: 28,
    weight: '250g Whole Bean',
    weightOptions: [
      { label: '250g', fullLabel: '250g Whole Bean', price: 28 },
    ],
    brewRecommendation: 'Pour-Over · Chemex · Batch Brew',
    featuredRank: 4,
    imageSrc: houseReserveImage,
    imageAlt:
      'Minimalist matte cream NOKAM Coffee Roasters embossed reserve pouch on travertine stone beside a ceramic cup of roasted beans',
  },
  {
    id: 'nokam-velvet-espresso',
    slug: 'nokam-velvet-espresso',
    name: 'Studio Espresso Blend',
    roastLevel: 'Medium-Dark Roast',
    origin: 'Cerrado Mineiro, Brazil & Huehuetenango, Guatemala',
    processingMethod: 'Natural & Washed',
    primaryCategory: 'Espresso',
    categories: ['Espresso'],
    shortDescription:
      'Composed specifically for syrupy extraction, caramel sweetness, and low-acid balance.',
    fullDescription:
      'Calibrated for modern home and bar espresso setups. Combines natural Brazilian sweetness with washed Guatemalan structure so shots pull consistently syrupy, sweet, and composed across 1:2 ratios.',
    tastingNotes: ['Bittersweet Cacao', 'Dried Fig', 'Brown Butter'],
    price: 24,
    weight: '250g Whole Bean',
    weightOptions: [
      { label: '250g', fullLabel: '250g Whole Bean', price: 24 },
      { label: '1kg', fullLabel: '1kg Whole Bean', price: 82 },
    ],
    brewRecommendation: 'Espresso · Ristretto · Flat White',
    featuredRank: 5,
    imageSrc: espressoGuideImage,
    imageAlt:
      'Golden espresso extracting from a matte black bottomless portafilter into a speckled cream ceramic cup on travertine stone',
  },
  {
    id: 'nokam-clarity-lot',
    slug: 'nokam-clarity-lot',
    name: 'Seasonal Filter Lot',
    roastLevel: 'Light Roast',
    origin: 'Nyeri, Kenya',
    processingMethod: 'Double Washed',
    primaryCategory: 'Specialty',
    categories: ['Specialty', 'Filter'],
    shortDescription:
      'Expressive micro-lot roasted for delicate floral aromatics and sparkling clarity.',
    fullDescription:
      'A limited Kenyan filter expression highlighted for transparent terroir character and clean sweetness. Double-washed on raised drying beds and roasted lightly for slow gooseneck pours when you want vibrant clarity without sharp edges.',
    tastingNotes: ['Mandarin Zest', 'Jasmine', 'Red Currant'],
    price: 26,
    weight: '250g Whole Bean',
    weightOptions: [
      { label: '250g', fullLabel: '250g Whole Bean', price: 26 },
    ],
    brewRecommendation: 'V60 · Kalita Wave · Immersion',
    featuredRank: 6,
    imageSrc: pourOverGuideImage,
    imageAlt:
      'Gooseneck kettle pouring hot water slowly into a glass pour-over dripper on a travertine counter in soft natural daylight',
  },
];

/** انتخاب محصولات مرتبط با اولویت هم‌دسته‌بودن و حذف محصول فعلی */
export function getRelatedShopProducts(
  currentProduct: ShopProduct,
  limit = 3
): ShopProduct[] {
  const candidates = SHOP_PRODUCTS.filter(
    (candidate) => candidate.id !== currentProduct.id
  );

  const scored = [...candidates].sort((a, b) => {
    const aSamePrimary = a.primaryCategory === currentProduct.primaryCategory ? 1 : 0;
    const bSamePrimary = b.primaryCategory === currentProduct.primaryCategory ? 1 : 0;
    if (aSamePrimary !== bSamePrimary) {
      return bSamePrimary - aSamePrimary;
    }

    const aShared = a.categories.some((cat) =>
      currentProduct.categories.includes(cat)
    )
      ? 1
      : 0;
    const bShared = b.categories.some((cat) =>
      currentProduct.categories.includes(cat)
    )
      ? 1
      : 0;
    if (aShared !== bShared) {
      return bShared - aShared;
    }

    return a.featuredRank - b.featuredRank;
  });

  return scored.slice(0, limit);
}

/** جستجوی آنی در محصولات واقعی NOKAM بر اساس نام، دسته‌بندی، خاستگاه، درجه رُست و نت‌های طعمی */
export function searchShopProducts(query: string): ShopProduct[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return [];
  }

  const tokens = normalized.split(/\s+/).filter(Boolean);

  return SHOP_PRODUCTS.filter((product) => {
    const searchableFields = [
      product.name,
      product.primaryCategory,
      ...product.categories,
      product.origin,
      product.roastLevel,
      ...product.tastingNotes,
    ].map((field) => field.toLowerCase());

    return tokens.every((token) =>
      searchableFields.some((field) => field.includes(token))
    );
  });
}

/** قالب‌بندی یکپارچه قیمت دلاری با اعداد هم‌عرض */
export function formatPrice(amount: number): string {
  return `$${amount.toFixed(2)}`;
}
