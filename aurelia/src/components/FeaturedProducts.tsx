import {ArrowRight} from 'lucide-react';
import {Link} from 'react-router-dom';
import {products} from '../data/products';
import {ProductCard} from './ProductCard';
import {Reveal} from './Reveal';

export function FeaturedProducts() {
  const featured = products.slice(0, 8);

  return (
    <section className="section featured" id="featured">
      <div className="container">
        <Reveal className="section-head section-head--row">
          <div>
            <p className="eyebrow">Most wanted</p>
            <h2 className="section-title">Our Most Loved Pieces</h2>
          </div>
          <Link to="/shop" className="text-link">
            View all jewelry <ArrowRight size={14} strokeWidth={1.4} />
          </Link>
        </Reveal>

        <div className="product-grid">
          {featured.map((product, index) => (
            <Reveal key={product.id} delay={index * 60}>
              <ProductCard product={product} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
