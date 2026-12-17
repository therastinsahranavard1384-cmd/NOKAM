import ethiopiaOriginsImg from '../assets/images/journal_ethiopia_origins_1797259222518.webp';
import ethiopiaOriginsSmImg from '../assets/images/journal_ethiopia_origins_1797259222518_sm.webp';
import cuppingTableImg from '../assets/images/journal_cupping_table_1797259224909.webp';
import cuppingTableSmImg from '../assets/images/journal_cupping_table_1797259224909_sm.webp';
import roasteryTrayImg from '../assets/images/journal_roastery_tray_1797259224652.webp';
import roasteryTraySmImg from '../assets/images/journal_roastery_tray_1797259224652_sm.webp';
import waterCeremonyImg from '../assets/images/journal_water_ceremony_1797259224771.webp';
import waterCeremonySmImg from '../assets/images/journal_water_ceremony_1797259224771_sm.webp';
import espressoGuideImg from '../assets/images/nokam_guide_espresso.webp';
import pourOverGuideImg from '../assets/images/nokam_guide_pourover.webp';
import philosophyPouroverImg from '../assets/images/nokam_philosophy_pourover.webp';
import philosophyPouroverSmImg from '../assets/images/nokam_philosophy_pourover_sm.webp';
import roastingSceneImg from '../assets/images/nokam_roasting_scene.webp';

/** دسته‌بندی‌های قابل فیلتر بخش ژورنال NOKAM */
export type JournalTopicCategory =
  | 'Coffee Culture'
  | 'Brewing Guides'
  | 'Origins & Farms'
  | 'Behind the Roastery';

export type JournalCategory = 'All Stories' | JournalTopicCategory;

export interface JournalArticleAuthor {
  name: string;
  role: string;
}

export interface JournalArticleFigure {
  imageSrc: string;
  imageSrcSet?: string;
  imageAlt: string;
  caption: string;
}

export interface JournalArticleSection {
  heading: string;
  paragraphs: readonly string[];
  figure?: JournalArticleFigure;
}

export interface JournalArticle {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  category: JournalTopicCategory;
  publishedAt: string;
  readTime: string;
  author: JournalArticleAuthor;
  featured: boolean;
  coverImageSrc: string;
  coverImageSrcSet?: string;
  coverImageAlt: string;
  excerpt: string;
  leadParagraph: string;
  pullQuote: string;
  sections: readonly JournalArticleSection[];
}

export const JOURNAL_HERO_COPY = {
  eyebrow: 'NOKAM JOURNAL',
  title: 'The Journal',
  supportingText:
    'Essays, origin dispatches, and brewing notes on craft, clarity, and the quiet discipline behind every roast.',
} as const;

export const JOURNAL_CATEGORIES: readonly JournalCategory[] = [
  'All Stories',
  'Coffee Culture',
  'Brewing Guides',
  'Origins & Farms',
  'Behind the Roastery',
];

/**
 * پنج مقاله اصیل و ادیتوریال اختصاصی NOKAM Coffee Roasters
 * با تصویربرداری متناسب و ساختار چندبخشی برای مطالعه عمیق.
 */
export const JOURNAL_ARTICLES: readonly JournalArticle[] = [
  {
    id: 'reading-the-harvest-in-mist-and-altitude',
    slug: 'reading-the-harvest-in-mist-and-altitude',
    title: 'Reading the Harvest in Mist and Altitude',
    subtitle:
      'Inside high-elevation heirloom plots in Gedeb and Yirgacheffe, where cool mountain nights slow cherry maturation and sharpen floral sweetness.',
    category: 'Origins & Farms',
    publishedAt: 'December 8, 2026',
    readTime: '6 min read',
    author: {
      name: 'Nadia Al-Mansoor',
      role: 'Green Coffee Buyer',
    },
    featured: true,
    coverImageSrc: ethiopiaOriginsImg,
    coverImageSrcSet: `${ethiopiaOriginsSmImg} 720w, ${ethiopiaOriginsImg} 1376w`,
    coverImageAlt:
      'Hand-picking ripe crimson coffee cherries beside raised wooden drying beds in misty Ethiopian highlands at dawn',
    excerpt:
      'At 2,100 meters above sea level, patience is written into every cherry. We trace how slow ripening shapes bergamot aromatics and jasmine clarity in our winter lots.',
    leadParagraph:
      'Morning arrives slowly along the terraced slopes south of Yirgacheffe. Before sunlight clears the ridgeline, mist still rests between broad enset leaves and heirloom coffee trees heavy with crimson fruit. When producers walk these narrow paths with woven baskets at dawn, they are selecting only the cherries that have crossed a quiet threshold of ripeness—when natural sugars and organic acids settle into effortless balance.',
    pullQuote:
      'Altitude does not merely add acidity; it buys the cherry time to build sweetness slowly beneath cool mountain nights.',
    sections: [
      {
        heading: 'Selective Picking Above Two Thousand Meters',
        paragraphs: [
          'In Gedeb and neighboring highland kebeles, coffee grows largely beneath native shade canopy rather than open industrial rows. Cooler temperatures stretch the flowering-to-harvest cycle by nearly a month compared with lower valleys. Rather than harvesting entire branches in a single pass, pickers return to the same trees three or four times across December and January.',
          'Leaving pale or under-ripe fruit on the branch may slow daily basket counts, yet even five percent unripe cherries in a washing tank noticeably flattens the cup. Sweetness, stone-fruit juiciness, and lingering florals begin in that unhurried discipline on the hillside.',
        ],
        figure: {
          imageSrc: cuppingTableImg,
          imageSrcSet: `${cuppingTableSmImg} 720w, ${cuppingTableImg} 1200w`,
          imageAlt:
            'White porcelain cupping bowls and wooden bean sample trays arranged across a sunlit honed travertine cupping table',
          caption:
            'Fig. 1 — Side-by-side day-lot tables in our cupping room distinguish harvest passes picked days apart on the same hillside.',
        },
      },
      {
        heading: 'Clean Water, Raised Beds, and Resting Parchment',
        paragraphs: [
          'Once delivered to the washing station, cherries are sorted by hand and submerged in spring-fed fermentation channels before moving onto raised mesh beds. Here, airflow matters as much as afternoon sun: thin parchment layers turned every hour dry evenly over twelve to fourteen days without trapping phenolic warmth.',
          'At NOKAM, we cup pre-shipment samples alongside spot arrivals several weeks later to confirm moisture stability before planning our roast curve. High-grown Ethiopian lots reward light, attentive heat transfer—just enough energy to reveal bergamot blossom and honeyed nectarine without muting their transparency.',
        ],
      },
    ],
  },
  {
    id: 'water-chemistry-and-pour-over-geometry',
    slug: 'water-chemistry-and-pour-over-geometry',
    title: 'Water Chemistry and the Quiet Geometry of Pour-Over',
    subtitle:
      'Why mineral balance, kettle stability, and gentle agitation reshape cup sweetness far more reliably than chasing finer grinds.',
    category: 'Brewing Guides',
    publishedAt: 'November 24, 2026',
    readTime: '5 min read',
    author: {
      name: 'Tomasz Kowalski',
      role: 'Head of Quality & Brewing',
    },
    featured: false,
    coverImageSrc: waterCeremonyImg,
    coverImageSrcSet: `${waterCeremonySmImg} 720w, ${waterCeremonyImg} 1200w`,
    coverImageAlt:
      'Minimalist pale oak and travertine pour-over bar with glass dripper, stoneware cups, and morning window shadows',
    excerpt:
      'Ninety-eight percent of your morning filter cup is water. Adjusting alkalinity and pouring in calm concentric rings unlocks texture without bitterness.',
    leadParagraph:
      'When a filter brew tastes flat, sour, or unexpectedly dry, most home brewers immediately reach for the grinder dial. Yet before changing particle size by a single click, two quieter variables govern almost everything happening inside the cone: the dissolved minerals in your kettle and the kinetic restraint of your pour.',
    pullQuote:
      'Great filter coffee should taste effortless—sweet at first sip, structured in the middle, and dry cleanly on the finish.',
    sections: [
      {
        heading: 'The Invisible Architecture of Brew Water',
        paragraphs: [
          'Water carries flavor compounds out of roasted coffee cellulose. Magnesium ions excel at binding bright fruit esters and delicate florals, while calcium highlights creamy body. Meanwhile, carbonate hardness—alkalinity—acts as a buffer against acidity. Too much alkalinity neutralizes sparkling citrus and leaves a chalky aftertaste; too little exposes sharp vinegar-like edges.',
          'Aim for soft, lightly buffered water around 45 to 65 ppm total hardness and roughly 25 to 35 ppm alkalinity. Even a simple remineralized recipe turns a washed Kenyan or Ethiopian coffee from muted to crystalline within a single brew.',
        ],
        figure: {
          imageSrc: pourOverGuideImg,
          imageAlt:
            'Gooseneck kettle pouring hot water slowly in concentric circles into a glass dripper on travertine stone',
          caption:
            'Fig. 2 — Low-turbulence center and spiral pours keep the coffee bed level without driving fine particles into the paper filter.',
        },
      },
      {
        heading: 'Three Calm Pours Instead of Constant Turbulence',
        paragraphs: [
          'Start with 15 grams of coffee ground to medium-fine sea salt consistency and 250 grams of water at 93°C. Pour 45 grams evenly to saturate the bed for a forty-second bloom, giving trapped roast gases room to escape cleanly.',
          'Follow with two slow, steady pours—bringing the scale to 150 grams by 1:15 and finishing at 250 grams around 1:55—while holding the spout close to the slurry surface. Letting the bed drain naturally between 2:45 and 3:05 yields repeatable sweetness day after day.',
        ],
      },
    ],
  },
  {
    id: 'first-crack-and-the-discipline-of-restraint',
    slug: 'first-crack-and-the-discipline-of-restraint',
    title: 'First Crack and the Discipline of Restraint',
    subtitle:
      'Listening to drum momentum, airflow shifts, and why dropping a roast ten seconds earlier preserves a coffee’s true terroir.',
    category: 'Behind the Roastery',
    publishedAt: 'November 10, 2026',
    readTime: '7 min read',
    author: {
      name: 'Soren Lindqvist',
      role: 'Head Roaster',
    },
    featured: false,
    coverImageSrc: roasteryTrayImg,
    coverImageSrcSet: `${roasteryTraySmImg} 720w, ${roasteryTrayImg} 1200w`,
    coverImageAlt:
      'Freshly roasted whole coffee beans cooling in a brushed brass and cast iron drum roaster cooling tray in sunlit studio',
    excerpt:
      'Roasting is less about imposing a house signature than clearing away raw chaff and moisture so origin character can speak without roast smoke.',
    leadParagraph:
      'Inside the roastery at seven in the morning, before street noise reaches the windows, a cast-iron drum hums at a steady cadence. Every batch begins with data on density, moisture content, and ambient humidity—but once beans cross into Maillard browning and approach first crack, telemetry merely confirms what ears and trier spoons tell us in real time.',
    pullQuote:
      'Ten seconds past first crack can decide whether a Colombian lot tastes like poached pear or generic caramel.',
    sections: [
      {
        heading: 'Managing Thermal Momentum Before Color Turns',
        paragraphs: [
          'Many roasters treat light roasting as simply dropping early, yet rushing heat early or stalling at the end leaves beans underdeveloped at the core—tasting grassy, thin, or astringent when brewed. True clarity requires steady internal energy early in the drying phase followed by tapering gas reductions well before audible cracking begins.',
          'We monitor Rate of Rise as a declining ribbon rather than chasing dramatic spikes. When heat falls smoothly into first crack, cell walls expand gently without scorching delicate surface oils.',
        ],
        figure: {
          imageSrc: roastingSceneImg,
          imageAlt:
            'Artisan roaster inspecting whole roasted beans on a metal trier in natural studio light inside the NOKAM roastery',
          caption:
            'Fig. 3 — Checking aroma and bean surface expansion on the trier moments after first crack settles.',
        },
      },
      {
        heading: 'Resting Before Evaluation',
        paragraphs: [
          'Coffee fresh from the cooling tray is restless. Carbon dioxide formed during roasting actively resists even water saturation for several days, masking sweetness beneath prickly carbonic bite.',
          'We cup production batches twenty-four hours post-roast to verify consistency, then recommend five to ten days of rest for filter coffees and ten to fourteen days for espresso blends before sealing your first dial-in.',
        ],
      },
    ],
  },
  {
    id: 'the-architecture-of-morning-rituals',
    slug: 'the-architecture-of-morning-rituals',
    title: 'The Architecture of Morning Rituals',
    subtitle:
      'In praise of unhurried mornings, warm stoneware, and treating ten quiet minutes with filter coffee as a daily anchor.',
    category: 'Coffee Culture',
    publishedAt: 'October 28, 2026',
    readTime: '4 min read',
    author: {
      name: 'Elena Moretti',
      role: 'Editorial Director',
    },
    featured: false,
    coverImageSrc: philosophyPouroverImg,
    coverImageSrcSet: `${philosophyPouroverSmImg} 720w, ${philosophyPouroverImg} 1200w`,
    coverImageAlt:
      'Handcrafted stoneware coffee carafe and ceramic cups resting in warm morning sunlight on raw travertine counter',
    excerpt:
      'Before calendars open and notifications arrive, grinding fresh coffee by hand offers a rare boundary between sleep and the day ahead.',
    leadParagraph:
      'Modern hospitality often reduces coffee to speed—a paper cup passed across a counter between trains. Yet across Kyoto’s quiet kissaten, Copenhagen’s neighborhood bakeries, and sunlit home kitchens everywhere, another rhythm endures: coffee valued precisely because it asks you to stand still for four unhurried minutes.',
    pullQuote:
      'The cup itself matters deeply, yet what lingers longest is the calm attention required to brew it well.',
    sections: [
      {
        heading: 'Tactile Objects That Invite Care',
        paragraphs: [
          'Objects shape pace. When you warm a stoneware carafe with rinse water, smell dry grounds rising out of a freshly milled dose, and watch steam curl through morning light, preparation shifts from chore to sensory cue.',
          'That tactile honesty guides every choice at NOKAM—from understated packaging printed on matte textured stock to brew guides written without jargon. Nothing on the counter needs to shout when every element works quietly.',
        ],
        figure: {
          imageSrc: waterCeremonyImg,
          imageSrcSet: `${waterCeremonySmImg} 720w, ${waterCeremonyImg} 1200w`,
          imageAlt:
            'Calm oak and limestone coffee tasting counter bathed in soft morning window light with handmade ceramic vessels',
          caption:
            'Fig. 4 — Natural stone, pale timber, and unglazed stoneware anchor a quiet daily brew station.',
        },
      },
      {
        heading: 'Savoring the Temperature Curve',
        paragraphs: [
          'Notice how a thoughtfully roasted filter coffee changes as it cools across ten minutes. Served too hot, heat dulls our perception of sweetness; as the cup rests toward sixty degrees Celsius, subtle orchard fruits, cocoa nibs, and floral finishes come gently into focus.',
        ],
      },
    ],
  },
  {
    id: 'between-honey-processing-and-washed-clarity',
    slug: 'between-honey-processing-and-washed-clarity',
    title: 'Between Honey Processing and Washed Clarity',
    subtitle:
      'How mucilage retention in Costa Rica’s Tarrazú micro-mills bridges crystalline structure with lingering stone-fruit sweetness.',
    category: 'Origins & Farms',
    publishedAt: 'October 12, 2026',
    readTime: '5 min read',
    author: {
      name: 'Nadia Al-Mansoor',
      role: 'Green Coffee Buyer',
    },
    featured: false,
    coverImageSrc: cuppingTableImg,
    coverImageSrcSet: `${cuppingTableSmImg} 720w, ${cuppingTableImg} 1200w`,
    coverImageAlt:
      'Curated cupping session comparing Costa Rican honey-processed and washed single-origin coffee samples on stone',
    excerpt:
      'Inside small family micro-mills in Tarrazú, calibrated mucilage drying yields velvety cane-sugar body while keeping washed elegance intact.',
    leadParagraph:
      'Spend an afternoon on a cupping table comparing washed and honey-processed lots from the same Tarrazú hillside, and the magic of post-harvest craft becomes unmistakable. Same elevation, same cultivar, same harvest week—yet leaving a whisper of golden fruit mucilage on the parchment shifts the cup from crisp citrus tea toward warm apricot nectar and oolong silk.',
    pullQuote:
      'Honey processing is a study in restraint: enough fruit sugar to deepen texture, without crossing into heavy ferment.',
    sections: [
      {
        heading: 'Why Micro-Mills Transformed Central American Craft',
        paragraphs: [
          'Over the past fifteen years, smallholder families across Tarrazú invested in compact eco-pulpers and raised greenhouse drying tables so harvests no longer vanished into anonymous regional blends. Controlling water use and shade turning at lot scale allowed producers to preserve delicate Caturra and Villa Sarchí sweetness cleanly.',
          'In Yellow Honey lots like those featured in our NOKAM House Reserve, roughly half of the sticky mucilage stays intact after pulping, drying evenly under filtered valley light until parchment gleams pale amber.',
        ],
        figure: {
          imageSrc: espressoGuideImg,
          imageAlt:
            'Syrupy honey-processed espresso extracting smoothly into a cream ceramic cup on travertine stone',
          caption:
            'Fig. 5 — Honey-processed sweetness carries gracefully into both bright filter brews and syrupy modern espresso.',
        },
      },
      {
        heading: 'Why We Reach for These Lots Year-Round',
        paragraphs: [
          'While dramatic experimental fermentations grab brief attention, honey-processed micro-lots win loyalty in the daily cup. They bridge preferences effortlessly—clean enough for morning V60 rituals, yet rounded enough to pull syrupy, caramel-sweet espresso shots without sharp acidity.',
        ],
      },
    ],
  },
];

/** انتخاب مقالات مرتبط بر اساس هم‌دسته‌بودن و حذف مقاله فعلی */
export function getRelatedJournalArticles(
  currentArticle: JournalArticle,
  limit = 3
): JournalArticle[] {
  const candidates = JOURNAL_ARTICLES.filter(
    (candidate) => candidate.id !== currentArticle.id
  );

  const scored = [...candidates].sort((a, b) => {
    const aSameCategory = a.category === currentArticle.category ? 1 : 0;
    const bSameCategory = b.category === currentArticle.category ? 1 : 0;
    return bSameCategory - aSameCategory;
  });

  return scored.slice(0, limit);
}
