/**
 * فهرست سبک متادیتای مسیرهای ژورنال برای مسیریابی و عنوان تب مرورگر
 * بدون بارگذاری متن کامل مقالات و تصاویر در باندل اولیه صفحه اصلی.
 */
export interface JournalRouteMeta {
  id: string;
  slug: string;
  title: string;
  description: string;
}

export const JOURNAL_ROUTE_META: readonly JournalRouteMeta[] = [
  {
    id: 'reading-the-harvest-in-mist-and-altitude',
    slug: 'reading-the-harvest-in-mist-and-altitude',
    title: 'Reading the Harvest in Mist and Altitude',
    description:
      'Field notes on high-elevation coffee harvests in Ethiopia, gentle washed fermentation, and how altitude shapes clarity in the cup.',
  },
  {
    id: 'water-chemistry-and-pour-over-geometry',
    slug: 'water-chemistry-and-pour-over-geometry',
    title: 'Water Chemistry and the Quiet Geometry of Pour-Over',
    description:
      'Practical notes on mineral balance, alkalinity buffering, and low-turbulence pour-over geometry for sweeter, cleaner filter coffee at NOKAM.',
  },
  {
    id: 'first-crack-and-the-discipline-of-restraint',
    slug: 'first-crack-and-the-discipline-of-restraint',
    title: 'First Crack and the Discipline of Restraint',
    description:
      'Inside the NOKAM roasting curve: balancing airflow, charge temperature, and development time to preserve terroir clarity.',
  },
  {
    id: 'the-architecture-of-morning-rituals',
    slug: 'the-architecture-of-morning-rituals',
    title: 'The Architecture of Morning Rituals',
    description:
      'Reflections on slow morning brewing, tactile ceramics, and turning daily filter preparation into a calm, intentional ritual.',
  },
  {
    id: 'between-honey-processing-and-washed-clarity',
    slug: 'between-honey-processing-and-washed-clarity',
    title: 'Between Honey Processing and Washed Clarity',
    description:
      'How Costa Rican honey-processed micro-lots in Tarrazú balance crystalline washed clarity with lingering stone-fruit sweetness at NOKAM Coffee Roasters.',
  },
] as const;
