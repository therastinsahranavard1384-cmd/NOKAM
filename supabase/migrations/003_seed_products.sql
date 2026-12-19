-- ============================================================================
-- NOKAM Coffee Roasters — Migration 003: Initial Product & Variant Seed
-- Source of truth: src/data/shopCoffees.ts (6 products, exact editorial copy & prices)
-- Phase 2.1 Seed Safety:
--   - Uses ON CONFLICT DO NOTHING for both products and product_variants so
--     rerunning migrations in production NEVER overwrites live prices, SKUs,
--     images, descriptions, activation flags, or stock quantities.
--   - Variant seeding selects existing products directly from public.products
--     (matching slug or legacy_key) so variant insertion still succeeds even
--     when products already existed prior to this run.
-- ============================================================================

INSERT INTO public.products (
  legacy_key,
  name,
  slug,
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
  is_active
)
VALUES
  (
    'nokam-no-01',
    'NOKAM No.01',
    'nokam-no-01',
    'Delicate and bright, roasted gently to preserve clean aroma and subtle natural clarity.',
    'Roasted on a gentle light curve to keep delicate aromatics intact. Grown at high elevation in Yirgacheffe and cleanly washed, No.01 opens with crisp citrus brightness and floral lift before settling into a silky, honeyed finish suited to slow morning pour-overs.',
    'Filter',
    ARRAY['Filter']::TEXT[],
    'Light Roast',
    'Yirgacheffe, Ethiopia',
    'Washed',
    ARRAY['Bergamot', 'White Peach', 'Blossom Honey']::TEXT[],
    'Pour-Over · AeroPress',
    1,
    'nokam_no_01_light.webp',
    'Minimalist matte ivory NOKAM No.01 Light Roast coffee pouch resting on travertine stone beside roasted beans in warm sunlight',
    true
  ),
  (
    'nokam-no-02',
    'NOKAM No.02',
    'nokam-no-02',
    'Balanced and composed, developed for quiet sweetness and an effortless everyday cup.',
    'Our versatile house medium profile, sourced from smallholder lots in Huila and developed evenly for natural sweetness and round texture. Structured enough for balanced espresso extraction while remaining clean and approachable through drip or immersion brews.',
    'Filter',
    ARRAY['Filter', 'Espresso']::TEXT[],
    'Medium Roast',
    'Huila, Colombia',
    'Washed',
    ARRAY['Toasted Almond', 'Caramel', 'Milk Chocolate']::TEXT[],
    'Pour-Over · Espresso · French Press',
    2,
    'nokam_no_02_medium.webp',
    'Minimalist matte sand-kraft NOKAM No.02 Medium Roast coffee pouch standing on travertine stone beside roasted beans in warm sunlight',
    true
  ),
  (
    'nokam-no-03',
    'NOKAM No.03',
    'nokam-no-03',
    'Deep and velvety, roasted slowly for a rounded body and a warm, lingering finish.',
    'Developed with extended caramelization and gentle airflow control for rich texture without harsh bitterness. Extracts with dense crema as straight espresso and holds its warm chocolate and roasted nut depth cleanly through steamed milk.',
    'Espresso',
    ARRAY['Espresso']::TEXT[],
    'Dark Roast',
    'Sul de Minas, Brazil & Aceh, Sumatra',
    'Natural & Wet-Hulled',
    ARRAY['Dark Cacao', 'Roasted Hazelnut', 'Molasses']::TEXT[],
    'Espresso · Moka Pot · Milk Drinks',
    3,
    'nokam_no_03_dark.webp',
    'Minimalist matte charcoal-espresso NOKAM No.03 Dark Roast coffee pouch standing on travertine stone beside roasted beans in warm sunlight',
    true
  ),
  (
    'nokam-house-reserve',
    'NOKAM House Reserve',
    'nokam-house-reserve',
    'Signature seasonal release with silky body, stone-fruit sweetness, and crisp finish.',
    'Curated in small lots from high-altitude micro-mills in Tarrazú for drinkers who enjoy nuance alongside daily drinkability. Honey-processed and roasted just past light development to unlock velvety sweetness, ripe orchard fruit, and a long tea-like aftertaste.',
    'Specialty',
    ARRAY['Specialty', 'Filter']::TEXT[],
    'Light-Medium Roast',
    'Tarrazú, Costa Rica',
    'Yellow Honey',
    ARRAY['Apricot', 'Raw Cane Sugar', 'Oolong']::TEXT[],
    'Pour-Over · Chemex · Batch Brew',
    4,
    'nokam_hero_packaging.webp',
    'Minimalist matte cream NOKAM Coffee Roasters embossed reserve pouch on travertine stone beside a ceramic cup of roasted beans',
    true
  ),
  (
    'nokam-velvet-espresso',
    'Studio Espresso Blend',
    'nokam-velvet-espresso',
    'Composed specifically for syrupy extraction, caramel sweetness, and low-acid balance.',
    'Calibrated for modern home and bar espresso setups. Combines natural Brazilian sweetness with washed Guatemalan structure so shots pull consistently syrupy, sweet, and composed across 1:2 ratios.',
    'Espresso',
    ARRAY['Espresso']::TEXT[],
    'Medium-Dark Roast',
    'Cerrado Mineiro, Brazil & Huehuetenango, Guatemala',
    'Natural & Washed',
    ARRAY['Bittersweet Cacao', 'Dried Fig', 'Brown Butter']::TEXT[],
    'Espresso · Ristretto · Flat White',
    5,
    'nokam_guide_espresso.webp',
    'Golden espresso extracting from a matte black bottomless portafilter into a speckled cream ceramic cup on travertine stone',
    true
  ),
  (
    'nokam-clarity-lot',
    'Seasonal Filter Lot',
    'nokam-clarity-lot',
    'Expressive micro-lot roasted for delicate floral aromatics and sparkling clarity.',
    'A limited Kenyan filter expression highlighted for transparent terroir character and clean sweetness. Double-washed on raised drying beds and roasted lightly for slow gooseneck pours when you want vibrant clarity without sharp edges.',
    'Specialty',
    ARRAY['Specialty', 'Filter']::TEXT[],
    'Light Roast',
    'Nyeri, Kenya',
    'Double Washed',
    ARRAY['Mandarin Zest', 'Jasmine', 'Red Currant']::TEXT[],
    'V60 · Kalita Wave · Immersion',
    6,
    'nokam_guide_pourover.webp',
    'Gooseneck kettle pouring hot water slowly into a glass pour-over dripper on a travertine counter in soft natural daylight',
    true
  )
ON CONFLICT DO NOTHING;

INSERT INTO public.product_variants (
  product_id,
  weight,
  weight_full_label,
  price,
  stock,
  sku,
  is_active
)
SELECT
  p.id,
  v.weight,
  v.weight_full_label,
  v.price,
  v.stock,
  v.sku,
  true
FROM (
  VALUES
    ('nokam-no-01', '250g', '250g Whole Bean', 22.00::NUMERIC(10, 2), 25, 'NOK-NO01-250G'),
    ('nokam-no-01', '1kg',  '1kg Whole Bean',  76.00::NUMERIC(10, 2), 15, 'NOK-NO01-1KG'),
    ('nokam-no-02', '250g', '250g Whole Bean', 21.00::NUMERIC(10, 2), 25, 'NOK-NO02-250G'),
    ('nokam-no-02', '1kg',  '1kg Whole Bean',  72.00::NUMERIC(10, 2), 15, 'NOK-NO02-1KG'),
    ('nokam-no-03', '250g', '250g Whole Bean', 22.00::NUMERIC(10, 2), 25, 'NOK-NO03-250G'),
    ('nokam-no-03', '1kg',  '1kg Whole Bean',  76.00::NUMERIC(10, 2), 15, 'NOK-NO03-1KG'),
    ('nokam-house-reserve', '250g', '250g Whole Bean', 28.00::NUMERIC(10, 2), 12, 'NOK-HRES-250G'),
    ('nokam-velvet-espresso', '250g', '250g Whole Bean', 24.00::NUMERIC(10, 2), 25, 'NOK-STUDIO-250G'),
    ('nokam-velvet-espresso', '1kg',  '1kg Whole Bean',  82.00::NUMERIC(10, 2), 15, 'NOK-STUDIO-1KG'),
    ('nokam-clarity-lot', '250g', '250g Whole Bean', 26.00::NUMERIC(10, 2), 12, 'NOK-CLAR-250G')
) AS v(product_key, weight, weight_full_label, price, stock, sku)
JOIN LATERAL (
  SELECT id
  FROM public.products
  WHERE slug = v.product_key OR legacy_key = v.product_key
  ORDER BY (slug = v.product_key) DESC
  LIMIT 1
) AS p ON true
ON CONFLICT DO NOTHING;
