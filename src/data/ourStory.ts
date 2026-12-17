import cuppingTableImg from '../assets/images/journal_cupping_table_1797259224909.webp';
import cuppingTableSmImg from '../assets/images/journal_cupping_table_1797259224909_sm.webp';
import ethiopiaOriginsImg from '../assets/images/journal_ethiopia_origins_1797259222518.webp';
import ethiopiaOriginsSmImg from '../assets/images/journal_ethiopia_origins_1797259222518_sm.webp';
import roasteryTrayImg from '../assets/images/journal_roastery_tray_1797259224652.webp';
import roasteryTraySmImg from '../assets/images/journal_roastery_tray_1797259224652_sm.webp';
import waterCeremonyImg from '../assets/images/journal_water_ceremony_1797259224771.webp';
import waterCeremonySmImg from '../assets/images/journal_water_ceremony_1797259224771_sm.webp';
import philosophyPouroverImg from '../assets/images/nokam_philosophy_pourover.webp';
import roastingSceneImg from '../assets/images/nokam_roasting_scene.webp';

export interface StoryImageAsset {
  id: string;
  src: string;
  srcSet?: string;
  sizes?: string;
  alt: string;
  width: number;
  height: number;
  caption: string;
  figureLabel: string;
}

export interface StoryPillar {
  id: string;
  index: string;
  kicker: string;
  title: string;
  summary: string;
  detail: string;
}

export const OUR_STORY_HERO = {
  eyebrow: 'OUR STORY',
  heading: 'Coffee shaped by patience, restraint, and quiet care.',
  lead: 'NOKAM Coffee Roasters began with a simple conviction: great coffee rarely needs spectacle. When green lots are chosen thoughtfully and roasted with restraint, every cup speaks clearly on its own.',
  image: {
    id: 'story-hero-ceremony',
    src: waterCeremonyImg,
    srcSet: `${waterCeremonySmImg} 720w, ${waterCeremonyImg} 1200w`,
    sizes: '(max-width: 900px) 100vw, 620px',
    alt: 'Minimalist pour-over coffee bar in honed travertine and oak with matte black kettle and ceramic carafe',
    width: 1200,
    height: 900,
    caption:
      'Unhurried pour-over service on warm oak and honed travertine — letting clarity lead the cup.',
    figureLabel: 'Fig. 01',
  } satisfies StoryImageAsset,
} as const;

export const OUR_STORY_NARRATIVE = {
  eyebrow: 'THE BEGINNING',
  heading: 'An unhurried approach to daily coffee.',
  leadParagraph:
    'Specialty coffee is often framed as either a hurried morning utility or an intimidating technical performance. NOKAM was built around a quieter middle ground—roasting coffees that reward careful manual brewing just as naturally as they anchor an ordinary morning.',
  bodyParagraphs: [
    'Rather than chasing novelty for its own sake, our focus stays on sweetness, balance, and sensory transparency. From the way we taste incoming samples on the cupping table to the patience we give each roast after drop, every decision is made for what settles into your cup.',
    'Each seasonal offering carries its own quiet rhythm—from bright, floral washed highlands to comforting, chocolate-driven roasts meant for daily espresso or morning press.',
  ],
  pullQuote:
    'Good coffee begins long before the first sip—in how we listen to the harvest, respect the roast, and leave room for nuance.',
  image: {
    id: 'story-narrative-pourover',
    src: philosophyPouroverImg,
    alt: 'Gooseneck kettle pouring hot water in a steady spiral into a ribbed glass coffee dripper over stoneware',
    width: 1200,
    height: 800,
    caption:
      'Steady kettle flow and clean ceramic vessel reveal the natural sweetness developed in the drum.',
    figureLabel: 'Fig. 02',
  } satisfies StoryImageAsset,
} as const;

export const OUR_STORY_PILLARS_HEADER = {
  eyebrow: 'CRAFT & PRINCIPLES',
  heading: 'Four commitments behind every roast.',
  supportingText:
    'Every bag that leaves our roastery follows the same unhurried discipline—from green evaluation to final tasting.',
} as const;

export const OUR_STORY_PILLARS: readonly StoryPillar[] = [
  {
    id: 'philosophy',
    index: '01',
    kicker: '01 / PHILOSOPHY',
    title: 'Our Philosophy',
    summary:
      'We treat coffee as a daily craft worth slowing down for—guided by clarity, sensory honesty, and intentional simplicity.',
    detail:
      'Good brewing does not require complication. We aim to strip away noise so the aroma, texture, and warmth of each cup feel calm, grounded, and repeatable at home.',
  },
  {
    id: 'selection',
    index: '02',
    kicker: '02 / COFFEE SELECTION',
    title: 'Coffee Selection',
    summary:
      'Every lot enters our lineup only after repeated blind cuppings that evaluate clean sweetness, structure, and distinct origin character.',
    detail:
      'We look for coffees with natural vibrancy and clean finishes rather than fleeting trends—selecting small seasonal lots and dependable blends that hold their clarity from the first aroma to the cool sip.',
  },
  {
    id: 'roasting',
    index: '03',
    kicker: '03 / ROASTING APPROACH',
    title: 'Roasting Approach',
    summary:
      'Small batches roasted with gentle thermal momentum, balancing developed caramel sweetness with delicate floral and fruit aromatics.',
    detail:
      'By moderating heat steadily through first crack and avoiding aggressive high-heat finishes, we protect fragile aromatics while building balanced body across light, medium, and dark profiles.',
  },
  {
    id: 'quality',
    index: '04',
    kicker: '04 / COMMITMENT TO QUALITY',
    title: 'Commitment to Quality',
    summary:
      'Measured preparation, post-roast cupping verification, and whole-bean resting ensure consistency before any coffee is packed.',
    detail:
      'We check green moisture and density before roasting, cup each production batch blind once rested, and share clear brew guidance so every bag performs reliably on your counter.',
  },
] as const;

export const OUR_STORY_GALLERY = {
  eyebrow: 'INSIDE THE ROASTERY',
  heading: 'From harvest table to cooling tray.',
  supportingText:
    'A glimpse into the tactile routines that shape our coffee—careful selection at origin, disciplined sensory review, and patient roasting.',
  primaryImage: {
    id: 'story-gallery-roastery-scene',
    src: roastingSceneImg,
    alt: 'Freshly roasted whole coffee beans cooling in a brushed steel and brass tray inside a calm roastery',
    width: 1200,
    height: 800,
    caption:
      'Cooling immediately after drop preserves clean aromatics and prevents lingering roast bitterness.',
    figureLabel: 'Fig. 03',
  } satisfies StoryImageAsset,
  secondaryImages: [
    {
      id: 'story-gallery-cupping',
      src: cuppingTableImg,
      srcSet: `${cuppingTableSmImg} 720w, ${cuppingTableImg} 1200w`,
      sizes: '(max-width: 767px) 100vw, 380px',
      alt: 'Porcelain cupping bowls and wooden sample trays arranged on a honed stone table for quality evaluation',
      width: 1000,
      height: 750,
      caption:
        'Blind cupping tables verify sweetness, balance, and clean finish across every batch.',
      figureLabel: 'Fig. 04',
    },
    {
      id: 'story-gallery-origins',
      src: ethiopiaOriginsImg,
      srcSet: `${ethiopiaOriginsSmImg} 720w, ${ethiopiaOriginsImg} 1376w`,
      sizes: '(max-width: 767px) 100vw, 380px',
      alt: 'Ripe crimson coffee cherries harvested onto raised drying beds in misty highland terraces',
      width: 1000,
      height: 750,
      caption:
        'Selective harvesting and patient raised-bed drying establish clarity long before roasting begins.',
      figureLabel: 'Fig. 05',
    },
    {
      id: 'story-gallery-tray',
      src: roasteryTrayImg,
      srcSet: `${roasteryTraySmImg} 720w, ${roasteryTrayImg} 1200w`,
      sizes: '(max-width: 767px) 100vw, 380px',
      alt: 'Close view of roasted whole coffee beans resting in a dark cast-iron cooling tray',
      width: 1000,
      height: 750,
      caption:
        'Resting whole-bean batches allows volatile gases to settle cleanly prior to grinding.',
      figureLabel: 'Fig. 06',
    },
  ] as readonly StoryImageAsset[],
} as const;

export const OUR_STORY_CTA = {
  eyebrow: 'CONTINUE EXPLORING',
  heading: 'Experience NOKAM in the cup.',
  supportingText:
    'Explore our current seasonal roasts in the Shop, or spend time with our longer essays on brewing, origins, and roast discipline in The Journal.',
  primaryLabel: 'Explore the Shop',
  secondaryLabel: 'Read The Journal',
} as const;
