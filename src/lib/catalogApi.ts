import { supabase } from './supabaseClient';
import {
  SHOP_PRODUCTS,
  type CoffeeWeightLabel,
  type CoffeeWeightOption,
  type ShopCategory,
  type ShopProduct,
} from '../data/shopCoffees';

/**
 * پل اتصال کاتالوگ فروشگاه به جداول public.products و public.product_variants در Supabase.
 * تصاویر محلی بهینه Vite از SHOP_PRODUCTS بازیابی می‌شوند، اما شناسه‌های UUID،
 * قیمت‌ها، موجودی و وضعیت فعال/غیرفعال منحصراً از دیتابیس خوانده می‌شوند.
 */

interface ProductVariantRow {
  id: string;
  product_id: string;
  weight: string;
  weight_full_label: string;
  price: number | string;
  stock: number;
  sku: string;
  is_active: boolean;
}

interface ProductRow {
  id: string;
  legacy_key: string | null;
  slug: string;
  name: string;
  short_description: string;
  description: string;
  category: string;
  categories: string[];
  roast_level: string;
  origin: string;
  processing_method: string;
  tasting_notes: string[];
  brew_recommendation: string;
  featured_rank: number;
  image_url: string;
  image_alt: string;
  is_active: boolean;
  product_variants: ProductVariantRow[] | null;
}

export interface CatalogVariantLookup {
  product: ShopProduct;
  weightOption: CoffeeWeightOption;
}

export interface LiveCatalogIndex {
  products: ShopProduct[];
  byVariantId: Map<string, CatalogVariantLookup>;
  byKeyAndWeight: Map<string, CatalogVariantLookup>;
}

const VALID_CATEGORIES = new Set<Exclude<ShopCategory, 'All Coffee'>>([
  'Espresso',
  'Filter',
  'Specialty',
]);

function normalizeWeightLabel(weight: string): CoffeeWeightLabel | null {
  if (weight === '250g' || weight === '1kg') {
    return weight;
  }
  return null;
}

function findStaticProductMatch(row: ProductRow): ShopProduct | undefined {
  return SHOP_PRODUCTS.find(
    (item) =>
      item.slug === row.slug ||
      (row.legacy_key ? item.id === row.legacy_key : false) ||
      item.id === row.slug
  );
}

/** دریافت کاتالوگ زنده محصولات و واریانت‌های فعال از Supabase */
export async function fetchLiveCatalog(): Promise<
  { ok: true; catalog: LiveCatalogIndex } | { ok: false; error: string }
> {
  if (!supabase) {
    return {
      ok: false,
      error: 'Catalog connection is unavailable because Supabase is not configured.',
    };
  }

  try {
    const { data, error } = await supabase
      .from('products')
      .select(
        `
        id,
        legacy_key,
        slug,
        name,
        short_description,
        description,
        category,
        categories,
        roast_level,
        origin,
        processing_method,
        tasting_notes,
        brew_recommendation,
        featured_rank,
        image_url,
        image_alt,
        is_active,
        product_variants (
          id,
          product_id,
          weight,
          weight_full_label,
          price,
          stock,
          sku,
          is_active
        )
      `
      )
      .eq('is_active', true)
      .order('featured_rank', { ascending: true });

    if (error || !data) {
      return {
        ok: false,
        error: 'Unable to load the live coffee catalog right now.',
      };
    }

    const products: ShopProduct[] = [];
    const byVariantId = new Map<string, CatalogVariantLookup>();
    const byKeyAndWeight = new Map<string, CatalogVariantLookup>();

    for (const raw of data as ProductRow[]) {
      const staticMatch = findStaticProductMatch(raw);
      const activeVariants = (raw.product_variants ?? [])
        .filter((variant) => variant.is_active)
        .map((variant): CoffeeWeightOption | null => {
          const weightLabel = normalizeWeightLabel(variant.weight);
          const numericPrice = Number(variant.price);
          if (!weightLabel || !Number.isFinite(numericPrice) || numericPrice <= 0) {
            return null;
          }
          return {
            label: weightLabel,
            fullLabel: variant.weight_full_label,
            price: numericPrice,
            variantId: variant.id,
            sku: variant.sku,
            stock: Math.max(0, Number(variant.stock) || 0),
            isActive: variant.is_active,
          };
        })
        .filter((option): option is CoffeeWeightOption => option !== null)
        .sort((a, b) => a.price - b.price);

      if (activeVariants.length === 0) {
        continue;
      }

      const primaryCategory = VALID_CATEGORIES.has(
        raw.category as Exclude<ShopCategory, 'All Coffee'>
      )
        ? (raw.category as Exclude<ShopCategory, 'All Coffee'>)
        : staticMatch?.primaryCategory ?? 'Filter';

      const categories = raw.categories.filter((cat): cat is Exclude<ShopCategory, 'All Coffee'> =>
        VALID_CATEGORIES.has(cat as Exclude<ShopCategory, 'All Coffee'>)
      );

      const product: ShopProduct = {
        id: raw.legacy_key ?? raw.slug,
        slug: raw.slug,
        dbProductId: raw.id,
        isActive: raw.is_active,
        name: raw.name,
        roastLevel: raw.roast_level,
        origin: raw.origin,
        processingMethod: raw.processing_method,
        primaryCategory,
        categories: categories.length > 0 ? categories : [primaryCategory],
        shortDescription: raw.short_description,
        fullDescription: raw.description,
        tastingNotes: raw.tasting_notes,
        price: activeVariants[0].price,
        weight: activeVariants[0].fullLabel,
        weightOptions: activeVariants,
        brewRecommendation: raw.brew_recommendation,
        featuredRank: raw.featured_rank,
        imageSrc: staticMatch?.imageSrc ?? '',
        imageAlt: raw.image_alt,
      };

      products.push(product);

      for (const option of activeVariants) {
        const entry: CatalogVariantLookup = { product, weightOption: option };
        if (option.variantId) {
          byVariantId.set(option.variantId, entry);
        }
        byKeyAndWeight.set(`${product.id}:${option.label}`, entry);
        byKeyAndWeight.set(`${product.slug}:${option.label}`, entry);
      }
    }

    return {
      ok: true,
      catalog: {
        products,
        byVariantId,
        byKeyAndWeight,
      },
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to reach the catalog service. Please check your connection.',
    };
  }
}
