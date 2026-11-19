import {
  COFFEE_GUIDE_COPY,
  COFFEE_GUIDE_METHODS,
} from '../data/coffeeGuide';
import { BrewGuideCard } from './BrewGuideCard';

/**
 * بخش «راهنمای دم‌آوری» (Coffee Guide) که بلافاصله بعد از بخش فلسفه قهوه قرار می‌گیرد.
 * این بخش سه روش اصلی دم‌آوری را با چیدمان متعادل، تایپوگرافی ادیتوریال و تصاویر هماهنگ معرفی می‌کند.
 */
export function CoffeeGuideSection() {
  return (
    <section
      id="coffee-guide"
      className="nokam-guide"
      aria-labelledby="nokam-guide-heading"
    >
      <div className="nokam-container">
        {/* هدر ادیتوریال بخش راهنمای دم‌آوری هم‌راستا با محور چپ صفحه */}
        <header className="nokam-guide__header">
          <p className="nokam-guide__eyebrow">{COFFEE_GUIDE_COPY.eyebrow}</p>
          <h2 id="nokam-guide-heading" className="nokam-guide__heading">
            {COFFEE_GUIDE_COPY.heading}
          </h2>
          <p className="nokam-guide__supporting">
            {COFFEE_GUIDE_COPY.supportingText}
          </p>
        </header>

        {/* گرید سه‌ستونه متعادل کارت‌های روش دم‌آوری */}
        <div className="nokam-guide__grid">
          {COFFEE_GUIDE_METHODS.map((method) => (
            <BrewGuideCard key={method.id} method={method} />
          ))}
        </div>
      </div>
    </section>
  );
}
