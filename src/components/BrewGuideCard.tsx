import { useState } from 'react';
import { Coffee } from 'lucide-react';
import type { CoffeeGuideMethod } from '../data/coffeeGuide';

/** مشخصات ورودی کارت راهنمای دم‌آوری */
interface BrewGuideCardProps {
  method: CoffeeGuideMethod;
  cardRef?: (node: HTMLElement | null) => void;
}

/**
 * کارت قابل استفاده مجدد برای معرفی هر روش دم‌آوری در بخش Coffee Guide.
 * در این فاز صرفاً اطلاع‌رسانی است و بدون لینک جعلی یا مسیر ناتمام پیاده‌سازی شده است.
 */
export function BrewGuideCard({ method, cardRef }: BrewGuideCardProps) {
  // ردیابی خطای بارگذاری تصویر برای نمایش کادر جایگزین تمیز به‌جای قاب شکسته
  const [imageError, setImageError] = useState(false);

  return (
    <article ref={cardRef} className="nokam-guide-card">
      {/* قاب تصویر ۴:۳ روش دم‌آوری همراه با کادر جایگزین در صورت خطای بارگذاری */}
      <div className="nokam-guide-card__media">
        {!imageError ? (
          <img
            src={method.imageSrc}
            alt={method.imageAlt}
            width={900}
            height={672}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="nokam-guide-card__image"
            onError={() => setImageError(true)}
          />
        ) : (
          <div
            className="nokam-guide-card__fallback"
            role="img"
            aria-label={`${method.name} brewing guide placeholder`}
          >
            <Coffee size={24} strokeWidth={1.4} aria-hidden="true" />
            <span className="nokam-guide-card__fallback-title">{method.name}</span>
          </div>
        )}
      </div>

      {/* بدنه متنی کارت شامل زیرعنوان، عنوان روش دم‌آوری و توضیح کوتاه */}
      <div className="nokam-guide-card__body">
        <p className="nokam-guide-card__subtitle">{method.subtitle}</p>
        <h3 className="nokam-guide-card__title">{method.name}</h3>
        <p className="nokam-guide-card__description">{method.description}</p>
      </div>
    </article>
  );
}
