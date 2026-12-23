import {ArrowLeft, Heart, Minus, Plus, Truck} from 'lucide-react';
import {useMemo, useState} from 'react';
import {Link, useParams} from 'react-router-dom';
import {ProductCard} from '../components/ProductCard';
import {Reveal} from '../components/Reveal';
import {Stars} from '../components/Stars';
import {useStore} from '../context/StoreContext';
import {categoryLabel} from '../data/categories';
import {productBySlug, relatedProducts} from '../data/products';
import {discountPercent, money} from '../lib/format';
import {NotFoundPage} from './NotFoundPage';

export function ProductPage() {
  const {slug} = useParams();
  const product = useMemo(() => (slug ? productBySlug(slug) : undefined), [slug]);
  const {addToCart, toggleWishlist, isWished} = useStore();
  const [qty, setQty] = useState(1);
  const [active, setActive] = useState(0);

  if (!product) return <NotFoundPage />;

  const wished = isWished(product.id);
  const discount = discountPercent(product.price, product.compareAtPrice);
  const related = relatedProducts(product);
  const gallery = product.gallery.filter(Boolean);

  const details = [
    {label: 'Material', value: product.material},
    {label: 'Stones', value: product.stone},
    {label: 'Weight', value: product.weight},
    {label: 'Dimensions', value: product.dimensions},
    {label: 'Made in', value: 'Florence, Italy'},
    {label: 'Care', value: 'Store in the pouch provided · avoid perfume and water'},
  ];

  return (
    <>
      <div className="container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link to="/shop">
            <ArrowLeft size={13} strokeWidth={1.4} /> Shop
          </Link>
          <span aria-hidden="true">/</span>
          <Link to={`/shop?category=${product.category}`}>{categoryLabel(product.category)}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{product.name}</span>
        </nav>
      </div>

      <section className="pdp">
        <div className="container pdp__grid">
          <div className="pdp__gallery">
            <div className="pdp__hero">
              <img src={gallery[active]} alt={`${product.name} — ${product.material}`} />
              {discount !== null && <span className="badge badge--sale pdp__badge">−{discount}%</span>}
            </div>
            <ul className="pdp__thumbs">
              {gallery.map((src, index) => (
                <li key={src}>
                  <button
                    type="button"
                    className={index === active ? 'is-active' : ''}
                    onClick={() => setActive(index)}
                    aria-label={`View image ${index + 1} of ${product.name}`}
                    aria-pressed={index === active}
                  >
                    <img src={src} alt="" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="pdp__info">
            <p className="eyebrow">{categoryLabel(product.category)}</p>
            <h1 className="pdp__title">{product.name}</h1>
            <div className="pdp__rating">
              <Stars rating={product.rating} reviews={product.reviews} size={13} />
            </div>

            <p className="pdp__price">
              <span>{money(product.price)}</span>
              {product.compareAtPrice && <s>{money(product.compareAtPrice)}</s>}
              {discount !== null && <em>Save {discount}%</em>}
            </p>

            <p className="pdp__description">{product.description}</p>

            <div className="pdp__actions">
              <div className="qty qty--lg">
                <button
                  type="button"
                  onClick={() => setQty((value) => Math.max(1, value - 1))}
                  aria-label="Decrease quantity"
                >
                  <Minus size={13} strokeWidth={1.6} />
                </button>
                <span aria-live="polite">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((value) => Math.min(20, value + 1))}
                  aria-label="Increase quantity"
                >
                  <Plus size={13} strokeWidth={1.6} />
                </button>
              </div>

              <button type="button" className="btn btn--gold btn--grow" onClick={() => addToCart(product, qty)}>
                Add to bag — {money(product.price * qty)}
              </button>

              <button
                type="button"
                className={`btn btn--icon${wished ? ' is-active' : ''}`}
                onClick={() => toggleWishlist(product.id)}
                aria-pressed={wished}
                aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'}
              >
                <Heart size={17} strokeWidth={1.4} fill={wished ? 'currentColor' : 'none'} />
              </button>
            </div>

            <p className="pdp__ship">
              <Truck size={15} strokeWidth={1.3} /> Complimentary shipping and returns.
              Arrives in our signature ivory box.
            </p>

            <dl className="pdp__details">
              {details.map((detail) => (
                <div key={detail.label}>
                  <dt>{detail.label}</dt>
                  <dd>{detail.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section className="section related">
        <div className="container">
          <Reveal className="section-head section-head--row">
            <div>
              <p className="eyebrow">Complete the story</p>
              <h2 className="section-title">You may also love</h2>
            </div>
            <Link to="/shop" className="text-link">
              View all jewelry
            </Link>
          </Reveal>
          <div className="product-grid">
            {related.map((item, index) => (
              <Reveal key={item.id} delay={index * 60}>
                <ProductCard product={item} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
