import {Heart} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useStore} from '../context/StoreContext';
import {categoryLabel} from '../data/categories';
import type {Product} from '../data/products';
import {discountPercent, money} from '../lib/format';
import {Stars} from './Stars';

export function ProductCard({product}: {product: Product}) {
  const {addToCart, toggleWishlist, isWished} = useStore();
  const wished = isWished(product.id);
  const discount = discountPercent(product.price, product.compareAtPrice);
  const href = `/product/${product.slug}`;

  return (
    <article className="product-card">
      <div className="product-card__media">
        <Link to={href} className="product-card__link" aria-label={`View ${product.name}`}>
          <img
            className="product-card__img"
            src={product.image}
            alt={`${product.name} — ${product.material} with ${product.stone}`}
            loading="lazy"
          />
          <img
            className="product-card__img product-card__img--hover"
            src={product.hoverImage}
            alt=""
            aria-hidden="true"
            loading="lazy"
          />
        </Link>

        <div className="product-card__badges">
          {product.badge && <span className="badge">{product.badge}</span>}
          {discount !== null && <span className="badge badge--sale">−{discount}%</span>}
        </div>

        <button
          type="button"
          className={`wish-btn${wished ? ' is-active' : ''}`}
          onClick={() => toggleWishlist(product.id)}
          aria-pressed={wished}
          aria-label={wished ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
        >
          <Heart size={16} strokeWidth={1.4} fill={wished ? 'currentColor' : 'none'} />
        </button>

        <button type="button" className="product-card__quick" onClick={() => addToCart(product)}>
          Add to bag
        </button>
      </div>

      <div className="product-card__body">
        <p className="product-card__cat">{categoryLabel(product.category)}</p>
        <h3 className="product-card__name">
          <Link to={href}>{product.name}</Link>
        </h3>
        <p className="product-card__price">
          <span>{money(product.price)}</span>
          {product.compareAtPrice && <s>{money(product.compareAtPrice)}</s>}
        </p>
        <Stars rating={product.rating} reviews={product.reviews} />
      </div>
    </article>
  );
}
