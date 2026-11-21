import { useState } from 'react';
import { Coffee } from 'lucide-react';
import { ROASTING_COPY, ROASTING_STAGES } from '../data/roastingProcess';

/**
 * بخش «فرآیند برشته‌کاری» (Roasting Process) که بلافاصله بعد از Coffee Guide قرار می‌گیرد.
 * این بخش به‌جای گرید کارت‌های سه‌تایی، از توالی تایم‌لاین ادیتوریال شماره‌گذاری‌شده (۰۱ تا ۰۳)
 * در کنار یک تصویر بزرگ عمودی برشته‌کاری استفاده می‌کند تا ریتم صفحه متمایز و متعادل بماند.
 */
export function RoastingProcessSection() {
  // ردیابی خطای بارگذاری تصویر برای نمایش کادر جایگزین تمیز به‌جای تصویر شکسته
  const [imageError, setImageError] = useState(false);

  return (
    <section
      id="roasting-process"
      className="nokam-roasting"
      aria-labelledby="nokam-roasting-heading"
    >
      <div className="nokam-container">
        {/* هدر ادیتوریال بخش برشته‌کاری هم‌راستا با محور چپ صفحه */}
        <header className="nokam-roasting__header">
          <p className="nokam-roasting__eyebrow">{ROASTING_COPY.eyebrow}</p>
          <h2 id="nokam-roasting-heading" className="nokam-roasting__heading">
            {ROASTING_COPY.heading}
          </h2>
          <p className="nokam-roasting__supporting">
            {ROASTING_COPY.supportingText}
          </p>
        </header>

        {/* چیدمان دو ستونه: توالی مراحل برشته‌کاری در چپ و تصویر شاخص در راست */}
        <div className="nokam-roasting__layout">
          {/* فهرست ترتیبی مراحل سه‌گانه برشته‌کاری (۰۱ تا ۰۳) */}
          <ol className="nokam-roasting__timeline">
            {ROASTING_STAGES.map((stage) => (
              <li key={stage.id} className="nokam-roasting__stage">
                <span className="nokam-roasting__step" aria-hidden="true">
                  {stage.number}
                </span>
                <div className="nokam-roasting__stage-body">
                  <h3 className="nokam-roasting__stage-title">{stage.title}</h3>
                  <p className="nokam-roasting__stage-copy">
                    {stage.description}
                  </p>
                </div>
              </li>
            ))}
          </ol>

          {/* قاب تصویر عمودی ۳:۴ صحنه برشته‌کاری همراه با کادر جایگزین */}
          <div className="nokam-roasting__media">
            {!imageError ? (
              /* انتخاب نسخه موبایل WebP زیر ۷۶۸px و نسخه کامل دسکتاپ از ۷۶۸px به بالا */
              <picture className="nokam-picture">
                <source
                  media="(max-width: 767px)"
                  srcSet={ROASTING_COPY.imageSrcMobile}
                  type="image/webp"
                  width={600}
                  height={804}
                />
                <img
                  src={ROASTING_COPY.imageSrc}
                  alt={ROASTING_COPY.imageAlt}
                  width={896}
                  height={1200}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="nokam-roasting__image"
                  onError={() => setImageError(true)}
                />
              </picture>
            ) : (
              <div
                className="nokam-roasting__fallback"
                role="img"
                aria-label="NOKAM coffee roasting scene placeholder"
              >
                <Coffee size={28} strokeWidth={1.4} aria-hidden="true" />
                <span className="nokam-roasting__fallback-title">
                  NOKAM Roasting Craft
                </span>
                <span className="nokam-roasting__fallback-note">
                  Editorial roasting visual placeholder.
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
