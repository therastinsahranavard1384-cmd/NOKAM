import { useState } from 'react';
import { Coffee } from 'lucide-react';
import type { FeaturedCoffee } from '../data/featuredCoffees';

/** مشخصات ورودی کارت محصول منتخب */
interface CoffeeCardProps {
  coffee: FeaturedCoffee;
  cardRef?: (node: HTMLElement | null) => void;
}

/**
 * کارت قابل استفاده مجدد برای نمایش هر محصول قهوه در بخش مجموعه منتخب.
 * شامل قاب تصویر ۳:۴ با Fallback، درجه رُست، نام محصول و توضیح کوتاه بدون قیمت یا دکمه سبد خرید است.
 */
export function CoffeeCard({ coffee, cardRef }: CoffeeCardProps) {
  // ردیابی خطای بارگذاری تصویر برای نمایش کادر جایگزین تمیز به‌جای قاب شکسته
  const [imageError, setImageError] = useState(false);

  return (
    <article ref={cardRef} className="nokam-coffee-card">
      {/* قاب تصویر ۳:۴ بسته‌بندی قهوه همراه با کادر جایگزین در صورت خطای بارگذاری */}
      <div className="nokam-coffee-card__media">
        {!imageError ? (
          <img
            src={coffee.imageSrc}
            alt={coffee.imageAlt}
            width={750}
            height={1004}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="nokam-coffee-card__image"
            onError={() => setImageError(true)}
          />
        ) : (
          <div
            className="nokam-coffee-card__fallback"
            role="img"
            aria-label={`${coffee.name} packaging placeholder`}
          >
            <Coffee size={24} strokeWidth={1.4} aria-hidden="true" />
            <span className="nokam-coffee-card__fallback-title">{coffee.name}</span>
          </div>
        )}
      </div>

      {/* مشخصات متنی محصول: درجه رُست، نام و توضیح کوتاه */}
      <div className="nokam-coffee-card__body">
        <p className="nokam-coffee-card__roast">{coffee.roastLevel}</p>
        <h3 className="nokam-coffee-card__title">{coffee.name}</h3>
        <p className="nokam-coffee-card__description">{coffee.description}</p>
      </div>
    </article>
  );
}
