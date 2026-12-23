import {Link} from 'react-router-dom';
import {categories} from '../data/categories';
import {Reveal} from './Reveal';

export function CategoryCircles() {
  return (
    <section className="section categories" id="categories">
      <div className="container">
        <Reveal className="section-head section-head--center">
          <p className="eyebrow">Shop by category</p>
          <h2 className="section-title">Find Your Perfect Piece</h2>
          <p className="section-lede">
            Explore our collections, each composed of pieces made to be worn every day and
            remembered for a lifetime.
          </p>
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
  );
}
