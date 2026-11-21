import { useState } from 'react';
import { ArrowRight, Coffee } from 'lucide-react';
import { PHILOSOPHY_COPY } from '../data/philosophy';
import type { PreviewNoticePayload } from './SiteHeader';

/** مشخصات ورودی کامپوننت بخش فلسفه قهوه */
interface CoffeePhilosophySectionProps {
  onTriggerPreviewNotice: (notice: PreviewNoticePayload) => void;
}

/**
 * بخش «فلسفه قهوه» (Coffee Philosophy) که بلافاصله بعد از بخش قهوه‌های منتخب قرار می‌گیرد.
 * این بخش با چیدمان دو ستونه نامتقارن (تصویر بزرگ در چپ و متن ادیتوریال در راست)
 * ریتم بصری صفحه را در ادامه هیرو و مجموعه منتخب متعادل می‌کند.
 */
export function CoffeePhilosophySection({
  onTriggerPreviewNotice,
}: CoffeePhilosophySectionProps) {
  // ردیابی خطای بارگذاری تصویر برای نمایش کادر جایگزین تمیز به‌جای تصویر شکسته
  const [imageError, setImageError] = useState(false);

  /** نمایش پیام شفاف محدوده فعلی هنگام کلیک روی دکمه فلسفه برند تا زمان ساخت صفحه داخلی */
  const handleDiscoverClick = () => {
    onTriggerPreviewNotice({
      title: PHILOSOPHY_COPY.noticeTitle,
      message: PHILOSOPHY_COPY.noticeMessage,
    });
  };

  return (
    <section
      id="coffee-philosophy"
      className="nokam-philosophy"
      aria-labelledby="nokam-philosophy-heading"
    >
      <div className="nokam-container nokam-philosophy__grid">
        {/* ستون چپ: تصویر بزرگ ادیتوریال آیین دم‌آوری قهوه با کادر هماهنگ و Fallback */}
        <div className="nokam-philosophy__media">
          {!imageError ? (
            /* در موبایل (< 640px) نسخه سبک WebP بارگذاری می‌شود؛ تبلت (۷۶۸px) و دسکتاپ نسخه ۱۲۰۰×۸۰۰ را می‌گیرند */
            <picture className="nokam-picture">
              <source
                media="(max-width: 639px)"
                srcSet={PHILOSOPHY_COPY.imageSrcMobile}
                type="image/webp"
                width={720}
                height={480}
              />
              <img
                src={PHILOSOPHY_COPY.imageSrc}
                alt={PHILOSOPHY_COPY.imageAlt}
                width={1200}
                height={800}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="nokam-philosophy__image"
                onError={() => setImageError(true)}
              />
            </picture>
          ) : (
            <div
              className="nokam-philosophy__fallback"
              role="img"
              aria-label="NOKAM pour-over coffee brewing placeholder"
            >
              <Coffee size={28} strokeWidth={1.4} aria-hidden="true" />
              <span className="nokam-philosophy__fallback-title">
                NOKAM Coffee Roasters
              </span>
              <span className="nokam-philosophy__fallback-note">
                Editorial brewing visual placeholder.
              </span>
            </div>
          )}
        </div>

        {/* ستون راست: پیام اصلی برند، متن توضیحی و دکمه فراخوان ادیتوریال */}
        <div className="nokam-philosophy__content">
          <p className="nokam-philosophy__eyebrow">{PHILOSOPHY_COPY.eyebrow}</p>
          <h2 id="nokam-philosophy-heading" className="nokam-philosophy__heading">
            {PHILOSOPHY_COPY.heading}
          </h2>
          <p className="nokam-philosophy__copy">{PHILOSOPHY_COPY.supportingText}</p>
          <div className="nokam-philosophy__actions">
            <button
              type="button"
              className="nokam-btn nokam-btn--secondary nokam-philosophy__cta"
              onClick={handleDiscoverClick}
            >
              <span>{PHILOSOPHY_COPY.ctaLabel}</span>
              <ArrowRight
                size={16}
                strokeWidth={1.6}
                className="nokam-philosophy__cta-icon"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
