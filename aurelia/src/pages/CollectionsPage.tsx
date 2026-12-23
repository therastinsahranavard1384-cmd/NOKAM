import {ArrowRight} from 'lucide-react';
import {Link} from 'react-router-dom';
import {Reveal} from '../components/Reveal';
import {categories} from '../data/categories';
import {img} from '../lib/images';

const collections = [
  {
    eyebrow: 'Signature',
    title: 'The AURELIA Collection',
    copy: 'The pieces that define us — sculptural signets, trace-chain pendants and hoops drawn from the architecture of Florence. Designed to be layered, made to be lived in.',
    image: img('cat-collection'),
    to: '/shop?category=collection',
  },
  {
    eyebrow: 'Bridal',
    title: 'Wedding & Éternelle',
    copy: 'Eternity bands and pearl drops for the day itself and every day after. Complimentary engraving and resizing on every bridal order.',
    image: img('cat-wedding'),
    to: '/shop?category=wedding',
  },
  {
    eyebrow: 'Gifting',
    title: 'Gifts Under $800',
    copy: 'A curated edit of pieces that arrive ready to give — ivory box, silk ribbon, and a hand-written note in your words.',
    image: img('cat-gifts'),
    to: '/shop?category=gifts',
  },
];

export function CollectionsPage() {
  return (
    <>
      <section className="page-band">
        <div className="container">
          <p className="eyebrow">Curated edits</p>
          <h1 className="page-title">Collections</h1>
          <p className="page-lede">
            Three ways into the house — the signature edit, the bridal atelier, and the gift
            drawer we are asked for most often.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container collection-list">
          {collections.map((collection, index) => (
            <Reveal key={collection.title} delay={index * 80}>
              <article className={`collection-row${index % 2 === 1 ? ' collection-row--flip' : ''}`}>
                <div className="collection-row__media">
                  <img src={collection.image} alt={collection.title} loading="lazy" />
                </div>
                <div className="collection-row__copy">
                  <p className="eyebrow">{collection.eyebrow}</p>
                  <h2 className="section-title">{collection.title}</h2>
                  <p>{collection.copy}</p>
                  <Link to={collection.to} className="btn btn--outline">
                    Discover <ArrowRight size={14} strokeWidth={1.4} />
                  </Link>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="section categories categories--tight">
        <div className="container">
          <Reveal className="section-head section-head--center">
            <p className="eyebrow">Or browse by</p>
            <h2 className="section-title">Every Category</h2>
          </Reveal>
          <Reveal>
            <ul className="category-row">
              {categories.map((category) => (
                <li key={category.id}>
                  <Link to={`/shop?category=${category.id}`} className="category">
                    <span className="category__ring">
                      <img src={category.image} alt={`${category.label} — ${category.blurb}`} loading="lazy" />
                    </span>
                    <span className="category__label">{category.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>
    </>
  );
}
