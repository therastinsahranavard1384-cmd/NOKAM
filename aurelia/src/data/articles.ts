import {img} from '../lib/images';

export type Article = {
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  readTime: string;
  category: string;
  image: string;
  body: string[];
};

export const articles: Article[] = [
  {
    slug: 'the-quiet-art-of-layering',
    title: 'The Quiet Art of Layering',
    excerpt:
      'Three chains, one story. How to build a neckline that feels collected over a lifetime rather than bought in an afternoon.',
    date: 'November 18, 2026',
    readTime: '4 min read',
    category: 'Styling',
    image: img('ig1'),
    body: [
      'Layering is not accumulation. It is editing — choosing three pieces that speak to one another without repeating themselves.',
      'Begin with the shortest chain, the one that sits just below the collarbone, and let it be the most delicate of the three. The middle layer carries the weight: a pendant, a locket, a stone. The longest chain should fall clean and unadorned, giving the eye somewhere to rest.',
      'Keep the metals in conversation. Gold against gold, or gold against a single strand of pearls — never more than two voices in the room. And leave one piece off. The space you leave is what makes the others look considered.',
    ],
  },
  {
    slug: 'how-to-choose-a-wedding-band',
    title: 'How to Choose a Wedding Band',
    excerpt:
      'Comfort, contour and carat: the three decisions that matter, and the many that do not.',
    date: 'October 30, 2026',
    readTime: '6 min read',
    category: 'Wedding',
    image: img('banner-wedding'),
    body: [
      'A wedding band is the piece you will wear more than any other, so it should be chosen with the hand in mind before the eye. Start with the contour: a straight band sits beautifully beside a solitaire, while a curved band hugs a cluster setting.',
      'Width changes everything. Two millimetres reads as delicate and modern; three feels traditional; anything above four begins to feel like a statement. Try each against your engagement ring in daylight, not showroom light.',
      'Finally, consider the metal honestly. White gold will need re-rhodium plating once a year; yellow gold ages into a warmer tone; platinum stays exactly as it began. None is better — only truer to how you want the ring to look in twenty years.',
    ],
  },
  {
    slug: 'inside-the-atelier',
    title: 'Inside the Atelier',
    excerpt:
      'Twelve hands, four benches, one hundred and forty hours. A morning with the goldsmiths who make every AURELIA piece.',
    date: 'October 2, 2026',
    readTime: '5 min read',
    category: 'Craft',
    image: img('story-craft'),
    body: [
      'The atelier is quieter than you would expect. There is the tick of a loupe being set down, the low hiss of a torch, and the particular sound of a file drawn across gold — soft, patient, almost rhythmic.',
      'Every AURELIA piece begins as wax and ends as a promise. Between those two points are casting, filing, setting, polishing and a final inspection under ten times magnification, where a single grain of polishing compound is enough to send a piece back to the bench.',
      'We keep the benches small on purpose. Four goldsmiths, no production line, and the same hand finishing a piece from start to end. It is slower. It is also the only way we know to make jewelry that outlives us.',
    ],
  },
];
