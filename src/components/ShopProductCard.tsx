import { useEffect, useRef, useState } from 'react';
import { Check, Coffee } from 'lucide-react';
import { formatPrice, type ShopProduct } from '../data/shopCoffees';

/** مشخصات ورودی کارت محصول در صفحه فروشگاه */
interface ShopProductCardProps {
  product: ShopProduct;
  headingLevel?: 'h2' | 'h3';
  onSelectProduct: (product: ShopProduct) => void;
  onAddToBag: (product: ShopProduct) => void;
}

/**
 * کارت محصول فروشگاه NOKAM با نسبت تصویر ۳:۴، اطلاعات تمیز بدون بج‌های اضافه،
 * قیمت هم‌عرض و دکمه عملیاتی Add to Bag با بازخورد لحظه‌ای.
 */
export function ShopProductCard({
  product,
  headingLevel = 'h2',
  onSelectProduct,
  onAddToBag,
}: ShopProductCardProps) {
  const [imageError, setImageError] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const feedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const handleAddClick = () => {
    onAddToBag(product);
    setJustAdded(true);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setJustAdded(false);
    }, 1500);
  };

  const HeadingTag = headingLevel;

  const productHref = `#shop/${product.slug}`;

  const handleNavigateProduct = (
    event: React.MouseEvent<HTMLAnchorElement>
  ) => {
    event.preventDefault();
    onSelectProduct(product);
  };

  return (
    <article className="nokam-shop-card">
      <a
        href={productHref}
        className="nokam-shop-card__media-btn"
        aria-label={`View details for ${product.name}`}
        onClick={handleNavigateProduct}
      >
        <div className="nokam-shop-card__media">
          {!imageError ? (
            <img
              src={product.imageSrc}
              alt={product.imageAlt}
              width={750}
              height={1004}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="nokam-shop-card__image"
              onError={() => setImageError(true)}
            />
          ) : (
            <div
              className="nokam-coffee-card__fallback"
              role="img"
              aria-label={`${product.name} packaging placeholder`}
            >
              <Coffee size={24} strokeWidth={1.4} aria-hidden="true" />
              <span className="nokam-coffee-card__fallback-title">
                {product.name}
              </span>
            </div>
          )}
        </div>
      </a>

      <div className="nokam-shop-card__body">
        <p className="nokam-shop-card__meta">
          <span>{product.roastLevel}</span>
          <span aria-hidden="true">·</span>
          <span>{product.primaryCategory}</span>
        </p>

        <HeadingTag className="nokam-shop-card__title">
          <a
            href={productHref}
            className="nokam-shop-card__title-btn"
            onClick={handleNavigateProduct}
          >
            {product.name}
          </a>
        </HeadingTag>

        <p className="nokam-shop-card__description">{product.shortDescription}</p>

        <div className="nokam-shop-card__footer">
          <div className="nokam-shop-card__pricing">
            <span className="nokam-shop-card__price">
              {formatPrice(product.price)}
            </span>
            <span className="nokam-shop-card__weight">{product.weight}</span>
          </div>

          <button
            type="button"
            className={`nokam-btn nokam-shop-card__add ${
              justAdded ? 'nokam-shop-card__add--added' : 'nokam-btn--primary'
            }`}
            aria-label={`Add ${product.name} to bag`}
            onClick={handleAddClick}
          >
            {justAdded ? (
              <>
                <Check size={15} strokeWidth={1.9} aria-hidden="true" />
                <span>Added</span>
              </>
            ) : (
              <span>Add to Bag</span>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
