import {
  FEATURED_COFFEES,
  FEATURED_SECTION_COPY,
} from '../data/featuredCoffees';
import { CoffeeCard } from './CoffeeCard';

/**
 * بخش «قهوه‌های منتخب» (فاز دوم) که بلافاصله زیر بخش هیرو قرار می‌گیرد.
 * این بخش هویت بصری آرام و ادیتوریال NOKAM را با سه کارت هم‌تراز ادامه می‌دهد.
 */
export function FeaturedCoffeesSection() {
  return (
    <section
      id="featured-coffees"
      className="nokam-featured"
      aria-labelledby="nokam-featured-heading"
    >
      <div className="nokam-container">
        {/* هدر ادیتوریال بخش مجموعه منتخب هم‌راستا با محور چپ هیرو */}
        <header className="nokam-featured__header">
          <p className="nokam-featured__eyebrow">{FEATURED_SECTION_COPY.eyebrow}</p>
          <h2 id="nokam-featured-heading" className="nokam-featured__heading">
            {FEATURED_SECTION_COPY.heading}
          </h2>
          <p className="nokam-featured__supporting">
            {FEATURED_SECTION_COPY.supportingText}
          </p>
        </header>

        {/* گرید سه‌ستونه محصولات منتخب (یک‌ستونه در موبایل، سه‌ستونه در تبلت و دسکتاپ) */}
        <div className="nokam-featured__grid">
          {FEATURED_COFFEES.map((coffee) => (
            <CoffeeCard key={coffee.id} coffee={coffee} />
          ))}
        </div>
      </div>
    </section>
  );
}
