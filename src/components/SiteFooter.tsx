import { useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Info } from 'lucide-react';
import {
  FOOTER_BOTTOM_COPY,
  FOOTER_BRAND_COPY,
  FOOTER_EXPLORE_ITEMS,
  FOOTER_INFO_ITEMS,
  FOOTER_NEWSLETTER_COPY,
  type FooterNavLink,
} from '../data/footer';

/** مشخصات ورودی کامپوننت فوتر */
interface SiteFooterProps {
  /** هنگام باز بودن منوی موبایل یا سبد خرید برای حبس فوکوس، فوتر موقتاً inert می‌شود */
  isInert?: boolean;
  activeTargetId?:
    | 'top'
    | 'shop'
    | 'our-story'
    | 'journal'
    | 'contact'
    | 'account'
    | 'bag';
  onNavigateTarget?: (
    targetId:
      | 'top'
      | 'shop'
      | 'our-story'
      | 'journal'
      | 'contact'
      | 'account'
      | 'bag'
      | 'coffee-guide'
      | 'coffee-philosophy'
  ) => void;
}

/** الگوی ساده و استاندارد برای اعتبارسنجی اولیه فرمت ایمیل در سمت کلاینت */
const BASIC_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * کامپوننت فوتر ادیتوریال NOKAM Coffee Roasters.
 * شامل هویت برند، ستون‌های Explore و Information، فرم دمو خبرنامه و نوار کپی‌رایت است.
 */
export function SiteFooter({
  isInert = false,
  activeTargetId,
  onNavigateTarget,
}: SiteFooterProps) {
  // مقدار ورودی ایمیل و وضعیت پیام بازخورد فرم دمو خبرنامه
  const [email, setEmail] = useState('');
  const [feedback, setFeedback] = useState<{
    type: 'error' | 'demo';
    text: string;
  } | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);

  /** اسکرول نرم به بخش موجود صفحه یا انتقال به صفحه فروشگاه با احترام به کاهش حرکت کاربر */
  const handleSectionAnchorClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    item: FooterNavLink
  ) => {
    if (!item.targetId) {
      return;
    }

    event.preventDefault();
    if (onNavigateTarget) {
      onNavigateTarget(item.targetId);
      return;
    }

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const behavior: ScrollBehavior = prefersReducedMotion ? 'auto' : 'smooth';

    // در صورت انتخاب Home یا لوگو، صفحه به ابتدای بالا برمی‌گردد
    if (item.targetId === 'top') {
      window.scrollTo({ top: 0, behavior });
      return;
    }

    const targetElement = document.getElementById(item.targetId);
    targetElement?.scrollIntoView({ behavior, block: 'start' });
  };

  /** اعتبارسنجی پایه فرم دمو خبرنامه و نمایش پیام شفاف عدم اتصال به سرور */
  const handleNewsletterSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setFeedback({
        type: 'error',
        text: FOOTER_NEWSLETTER_COPY.emptyError,
      });
      emailInputRef.current?.focus();
      return;
    }

    // بررسی فرمت اولیه ایمیل پیش از نمایش پیام دمو
    if (!BASIC_EMAIL_PATTERN.test(trimmedEmail)) {
      setFeedback({
        type: 'error',
        text: FOOTER_NEWSLETTER_COPY.validationError,
      });
      emailInputRef.current?.focus();
      return;
    }

    // نمایش توضیح شفاف دمو بودن فرم بدون ارسال اطلاعات به بک‌اند
    setFeedback({
      type: 'demo',
      text: FOOTER_NEWSLETTER_COPY.demoNotice,
    });
    setEmail('');
  };

  /** رندر یک آیتم ستون ناوبری فوتر: لینک واقعی برای بخش موجود یا متن غیرفعال برای موارد فاقد صفحه */
  const renderFooterItem = (item: FooterNavLink) => {
    const isActive = Boolean(
      item.targetId && activeTargetId && item.targetId === activeTargetId
    );
    return (
      <li key={item.id}>
        {item.targetId && item.href ? (
          <a
            href={item.href}
            className={`nokam-footer__link ${
              isActive ? 'nokam-footer__link--active' : ''
            }`}
            aria-current={isActive ? 'page' : undefined}
            onClick={(e) => handleSectionAnchorClick(e, item)}
          >
            {item.label}
          </a>
        ) : (
          <span
            className="nokam-footer__placeholder"
            title="Page not available in this preview"
          >
            {item.label}
          </span>
        )}
      </li>
    );
  };

  return (
    <footer
      className="nokam-footer"
      aria-label="Site footer"
      inert={isInert || undefined}
    >
      <div className="nokam-container">
        <div className="nokam-footer__grid">
          {/* ستون اول: هویت برند و جمله پشتیبان */}
          <div className="nokam-footer__brand-col">
            <a
              href="#top"
              className="nokam-brand"
              aria-label="NOKAM Coffee Roasters — Back to top"
              onClick={(e) =>
                handleSectionAnchorClick(e, FOOTER_EXPLORE_ITEMS[0])
              }
            >
              <span className="nokam-brand__title">
                {FOOTER_BRAND_COPY.title}
              </span>
              <span className="nokam-brand__subtitle">
                {FOOTER_BRAND_COPY.subtitle}
              </span>
            </a>
            <p className="nokam-footer__tagline">
              {FOOTER_BRAND_COPY.supportingText}
            </p>
          </div>

          {/* ستون دوم: Explore */}
          <nav className="nokam-footer__nav-col" aria-label="Explore">
            <h2 className="nokam-footer__col-title">Explore</h2>
            <ul className="nokam-footer__list">
              {FOOTER_EXPLORE_ITEMS.map(renderFooterItem)}
            </ul>
          </nav>

          {/* ستون سوم: Information */}
          <nav className="nokam-footer__nav-col" aria-label="Information">
            <h2 className="nokam-footer__col-title">Information</h2>
            <ul className="nokam-footer__list">
              {FOOTER_INFO_ITEMS.map(renderFooterItem)}
            </ul>
          </nav>

          {/* ستون چهارم: فرم دمو خبرنامه */}
          <div className="nokam-footer__newsletter-col">
            <p className="nokam-footer__col-title">
              {FOOTER_NEWSLETTER_COPY.eyebrow}
            </p>
            <h2 className="nokam-footer__newsletter-heading">
              {FOOTER_NEWSLETTER_COPY.heading}
            </h2>
            <p className="nokam-footer__newsletter-copy">
              {FOOTER_NEWSLETTER_COPY.supportingText}
            </p>

            <form
              className="nokam-footer__form"
              onSubmit={handleNewsletterSubmit}
              noValidate
            >
              <label htmlFor="nokam-newsletter-email" className="nokam-sr-only">
                Email address
              </label>
              <input
                ref={emailInputRef}
                id="nokam-newsletter-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (feedback) {
                    setFeedback(null);
                  }
                }}
                placeholder={FOOTER_NEWSLETTER_COPY.emailPlaceholder}
                aria-invalid={feedback?.type === 'error' ? true : undefined}
                aria-describedby={
                  feedback ? 'nokam-newsletter-feedback' : undefined
                }
                className="nokam-footer__input"
              />
              <button
                type="submit"
                className="nokam-btn nokam-btn--primary nokam-footer__submit"
              >
                {FOOTER_NEWSLETTER_COPY.buttonLabel}
              </button>
            </form>

            {/* پیام بازخورد اعتبارسنجی یا اطلاع‌رسانی دمو خبرنامه */}
            {feedback && (
              <div
                id="nokam-newsletter-feedback"
                role={feedback.type === 'error' ? 'alert' : 'status'}
                aria-live="polite"
                className={`nokam-footer__feedback nokam-footer__feedback--${feedback.type}`}
              >
                {feedback.type === 'error' ? (
                  <AlertCircle size={15} strokeWidth={1.7} aria-hidden="true" />
                ) : (
                  <Info size={15} strokeWidth={1.7} aria-hidden="true" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}
          </div>
        </div>

        {/* نوار پایین فوتر: کپی‌رایت و لینک‌های حقوقی غیرفعال */}
        <div className="nokam-footer__bottom">
          <p className="nokam-footer__copyright">
            {FOOTER_BOTTOM_COPY.copyright}
          </p>
          <ul className="nokam-footer__legal" aria-label="Legal">
            {FOOTER_BOTTOM_COPY.legalItems.map((item) => (
              <li key={item.id}>
                <span
                  className="nokam-footer__placeholder nokam-footer__placeholder--legal"
                  title="Legal page not available in this preview"
                >
                  {item.label}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
