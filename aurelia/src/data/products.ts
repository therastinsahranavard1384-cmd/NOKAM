import {img} from '../lib/images';

export type CategoryId =
  | 'rings'
  | 'necklaces'
  | 'earrings'
  | 'bracelets'
  | 'wedding'
  | 'collection'
  | 'gifts';

export type Product = {
  id: string;
  slug: string;
  name: string;
  category: CategoryId;
  tags: CategoryId[];
  price: number;
  compareAtPrice?: number;
  image: string;
  hoverImage: string;
  gallery: string[];
  badge?: string;
  rating: number;
  reviews: number;
  material: string;
  stone: string;
  weight: string;
  dimensions: string;
  description: string;
};

const product = (p: Product): Product => p;

export const products: Product[] = [
  product({
    id: 'p1',
    slug: 'solene-signet-ring',
    name: 'Solene Signet Ring',
    category: 'rings',
    tags: ['rings', 'collection'],
    price: 480,
    compareAtPrice: 560,
    image: img('p1'),
    hoverImage: img('p1-alt'),
    gallery: [img('p1'), img('p1-alt'), img('ig6')],
    badge: 'Bestseller',
    rating: 4.9,
    reviews: 128,
    material: '18k recycled gold vermeil',
    stone: 'Hand-set white topaz',
    weight: '4.2 g',
    dimensions: 'Face 11 × 9 mm · Band 2.4 mm',
    description:
      'An heirloom in the making. A softly domed signet, hand-finished until it catches the light like still water — worn alone or stacked with the pieces you already love.',
  }),
  product({
    id: 'p2',
    slug: 'etoile-diamond-pendant',
    name: 'Étoile Diamond Pendant',
    category: 'necklaces',
    tags: ['necklaces', 'collection', 'gifts'],
    price: 640,
    image: img('p2'),
    hoverImage: img('p2-alt'),
    gallery: [img('p2'), img('p2-alt'), img('ig5')],
    rating: 5,
    reviews: 214,
    material: '18k recycled gold',
    stone: '0.10 ct conflict-free diamond',
    weight: '2.1 g',
    dimensions: 'Chain 42 cm + 3 cm extender · Pendant 7 mm',
    description:
      'A single brilliant star suspended on the finest trace chain. Designed to sit at the collarbone and move with you — the piece our clients reach for every single day.',
  }),
  product({
    id: 'p3',
    slug: 'lumiere-pearl-strand',
    name: 'Lumière Pearl Strand',
    category: 'necklaces',
    tags: ['necklaces', 'gifts', 'collection'],
    price: 890,
    compareAtPrice: 990,
    image: img('p3'),
    hoverImage: img('p3-alt'),
    gallery: [img('p3'), img('p3-alt'), img('ig4')],
    rating: 4.8,
    reviews: 96,
    material: 'Hand-knotted silk · 14k gold clasp',
    stone: 'Graduated Akoya pearls',
    weight: '18.4 g',
    dimensions: '44 cm · Pearl 6–8 mm',
    description:
      'Thirty-two hand-selected Akoya pearls, knotted on silk and closed with a sculpted gold clasp. Luminous, quiet, and impossibly flattering against the skin.',
  }),
  product({
    id: 'p4',
    slug: 'celeste-hoop-earrings',
    name: 'Celeste Hoop Earrings',
    category: 'earrings',
    tags: ['earrings', 'collection'],
    price: 320,
    image: img('p4'),
    hoverImage: img('p4-alt'),
    gallery: [img('p4'), img('p4-alt'), img('ig3')],
    badge: 'New',
    rating: 4.9,
    reviews: 302,
    material: '18k recycled gold vermeil',
    stone: '—',
    weight: '3.6 g the pair',
    dimensions: 'Outer diameter 32 mm · Tube 2.2 mm',
    description:
      'The hoop, refined to its purest line. Light enough to forget you are wearing them, polished to a mirror finish that flatters every complexion.',
  }),
  product({
    id: 'p5',
    slug: 'verona-tennis-bracelet',
    name: 'Verona Tennis Bracelet',
    category: 'bracelets',
    tags: ['bracelets', 'collection'],
    price: 1250,
    compareAtPrice: 1450,
    image: img('p5'),
    hoverImage: img('p5-alt'),
    gallery: [img('p5'), img('p5-alt'), img('p9-alt')],
    badge: 'Limited',
    rating: 5,
    reviews: 74,
    material: '18k recycled gold',
    stone: '1.10 ct lab-grown diamonds',
    weight: '9.8 g',
    dimensions: '17 cm · Double safety clasp',
    description:
      'A continuous line of light around the wrist. Each stone is hand-set in our atelier so the bracelet drapes like silk and catches every movement.',
  }),
  product({
    id: 'p6',
    slug: 'seraphine-twist-hoops',
    name: 'Seraphine Twist Hoops',
    category: 'earrings',
    tags: ['earrings', 'gifts'],
    price: 395,
    image: img('p6'),
    hoverImage: img('p6-alt'),
    gallery: [img('p6'), img('p6-alt'), img('ig1')],
    rating: 4.7,
    reviews: 141,
    material: '18k recycled gold vermeil',
    stone: '—',
    weight: '2.8 g the pair',
    dimensions: 'Outer diameter 24 mm · Tube 2 mm',
    description:
      'Two strands of gold twisted like rope — an architectural little sculpture for the ear, inspired by the balustrades of an old Roman courtyard.',
  }),
  product({
    id: 'p7',
    slug: 'amara-dome-ring',
    name: 'Amara Dome Ring',
    category: 'rings',
    tags: ['rings', 'gifts'],
    price: 520,
    image: img('p7'),
    hoverImage: img('p7-alt'),
    gallery: [img('p7'), img('p7-alt'), img('p1-alt')],
    rating: 4.8,
    reviews: 88,
    material: '18k recycled gold vermeil',
    stone: '—',
    weight: '5.1 g',
    dimensions: 'Band 6 mm · High-polish dome',
    description:
      'A bold, seamless band with a soft reflective curve. Substantial on the hand yet effortless to wear from morning meetings to late dinners.',
  }),
  product({
    id: 'p8',
    slug: 'eternelle-eternity-band',
    name: 'Éternelle Eternity Band',
    category: 'wedding',
    tags: ['wedding', 'collection'],
    price: 1680,
    image: img('p8'),
    hoverImage: img('p8-alt'),
    gallery: [img('p8'), img('p8-alt'), img('banner-wedding')],
    rating: 5,
    reviews: 57,
    material: '18k recycled white gold',
    stone: '0.75 ct conflict-free diamonds',
    weight: '3.4 g',
    dimensions: 'Band 2.6 mm · Sizes 44–62',
    description:
      'A ring that says everything without a word. Stones set edge to edge so the light never stops — made to be worn beside the ring you already said yes to.',
  }),
  product({
    id: 'p9',
    slug: 'marquise-charm-bracelet',
    name: 'Marquise Charm Bracelet',
    category: 'bracelets',
    tags: ['bracelets', 'gifts'],
    price: 610,
    compareAtPrice: 690,
    image: img('p9'),
    hoverImage: img('p9-alt'),
    gallery: [img('p9'), img('p9-alt'), img('ig2')],
    rating: 4.8,
    reviews: 63,
    material: '18k recycled gold vermeil',
    stone: 'Mother-of-pearl marquise',
    weight: '6.2 g',
    dimensions: '16–19 cm adjustable',
    description:
      'A delicate cable chain carrying a single marquise charm that flickers as you move. Layer it with the Verona, or let it speak for itself.',
  }),
  product({
    id: 'p10',
    slug: 'solenne-emerald-ring',
    name: 'Solenne Emerald Ring',
    category: 'rings',
    tags: ['rings', 'collection'],
    price: 2240,
    image: img('p10'),
    hoverImage: img('p10-alt'),
    gallery: [img('p10'), img('p10-alt'), img('p7-alt')],
    badge: 'Atelier',
    rating: 5,
    reviews: 41,
    material: '18k recycled gold',
    stone: '1.2 ct Colombian emerald',
    weight: '4.9 g',
    dimensions: 'Centre stone 7 × 5 mm · Band 2 mm',
    description:
      'One exceptional stone, chosen by hand from a single Colombian parcel and set in a whisper of gold. Every emerald is unique — yours will be the only one like it.',
  }),
  product({
    id: 'p11',
    slug: 'noor-pearl-drop-earrings',
    name: 'Noor Pearl Drop Earrings',
    category: 'earrings',
    tags: ['earrings', 'wedding', 'gifts'],
    price: 430,
    image: img('p11'),
    hoverImage: img('p11-alt'),
    gallery: [img('p11'), img('p11-alt'), img('ig4')],
    rating: 4.9,
    reviews: 119,
    material: '14k recycled gold',
    stone: 'Freshwater baroque pearls',
    weight: '4.4 g the pair',
    dimensions: 'Drop 28 mm · Pearl 9 mm',
    description:
      'Baroque pearls, each one different, suspended from a fine gold thread. Softly luminous — the quiet bridal choice that still feels like you.',
  }),
  product({
    id: 'p12',
    slug: 'aurelia-heritage-locket',
    name: 'Aurelia Heritage Locket',
    category: 'necklaces',
    tags: ['necklaces', 'gifts', 'collection'],
    price: 720,
    compareAtPrice: 820,
    image: img('p12'),
    hoverImage: img('p12-alt'),
    gallery: [img('p12'), img('p12-alt'), img('ig5')],
    badge: 'Engravable',
    rating: 4.9,
    reviews: 102,
    material: '18k recycled gold vermeil',
    stone: '—',
    weight: '5.6 g',
    dimensions: 'Chain 45 cm · Locket 16 mm',
    description:
      'An oval locket with a satin interior, made to hold what matters. Complimentary hand-engraving of up to twelve characters, inside or out.',
  }),
];

export const productBySlug = (slug: string): Product | undefined =>
  products.find((p) => p.slug === slug);

export const relatedProducts = (current: Product, count = 4): Product[] => {
  const sameCategory = products.filter((p) => p.id !== current.id && p.category === current.category);
  const rest = products.filter((p) => p.id !== current.id && p.category !== current.category);
  return [...sameCategory, ...rest].slice(0, count);
};

export const inCategory = (p: Product, category: CategoryId): boolean => {
  if (category === 'collection' || category === 'gifts' || category === 'wedding') {
    return p.tags.includes(category);
  }
  return p.category === category;
};
