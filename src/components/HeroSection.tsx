import { useEffect, useRef, useState } from 'react';
import { Coffee } from 'lucide-react';
import heroDesktopImage from '../assets/images/nokam_hero_packaging.webp';
import heroMobileImage from '../assets/images/nokam_hero_packaging_sm.webp';
import { HERO_COPY } from '../data/navigation';
import type { PreviewNoticePayload } from './SiteHeader';

/** مشخصات ورودی کامپوننت بخش هیرو */
interface HeroSectionProps {
  onTriggerPreviewNotice: (notice: PreviewNoticePayload) => void;
}

/** مسیرهای نسخه دسکتاپ و موبایل تصویر بسته‌بندی NOKAM با فرمت WebP */
const HERO_IMAGE_DESKTOP_PATH = heroDesktopImage;
const HERO_IMAGE_MOBILE_PATH = heroMobileImage;

/**
 * بخش هیرو با چیدمان ادیتوریال دو ستونه (متن و دکمه‌ها در چپ، تصویر بسته‌بندی در راست).
 * تمام متن‌ها مطابق بریف تاییدشده برند و بدون اطلاعات ساختگی پیاده‌سازی شده‌اند.
 */
export function HeroSection({ onTriggerPreviewNotice }: HeroSectionProps) {
  // ردیابی خطای بارگذاری تصویر برای نمایش کادر جایگزین تمیز به‌جای تصویر شکسته
  const [imageError, setImageError] = useState(false);
  // ارجاع به سکشن هیرو و قاب تصویر برای کنترل دید، پارالاکس ۶۰ فریم‌برثانیه و بهینه‌سازی خارج از دید
  const sectionRef = useRef<HTMLElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const reducedMotionRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);
  const isHeroVisibleRef = useRef(true);

  // هماهنگ‌سازی کاهش حرکت، توقف انیمیشن بی‌نهایت خارج از ویوپورت و پارالاکس ملایم اسکرول در موبایل
  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const touchQuery = window.matchMedia('(hover: none) and (pointer: coarse)');
    let isScrollListening = false;

    reducedMotionRef.current = motionQuery.matches;

    const resetMotionVars = () => {
      if (!frameRef.current) {
        return;
      }
      frameRef.current.style.setProperty('--nokam-pan-x', '0px');
      frameRef.current.style.setProperty('--nokam-pan-y', '0px');
      frameRef.current.style.setProperty('--nokam-tilt-x', '0deg');
      frameRef.current.style.setProperty('--nokam-tilt-y', '0deg');
      frameRef.current.style.setProperty('--nokam-glow-x', '50%');
      frameRef.current.style.setProperty('--nokam-glow-y', '35%');
      frameRef.current.style.setProperty('--nokam-glow-opacity', '0');
    };

    const cancelScheduledFrame = () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };

    const updateMobileScrollVars = () => {
      if (
        !frameRef.current ||
        reducedMotionRef.current ||
        !touchQuery.matches ||
        !isHeroVisibleRef.current
      ) {
        return;
      }

      const rect = frameRef.current.getBoundingClientRect();
      const viewportHeight = window.innerHeight || 1;
      const rawOffset =
        (rect.top + rect.height * 0.5 - viewportHeight * 0.5) / viewportHeight;
      const clampedOffset = Math.max(-1, Math.min(1, rawOffset));

      // جابه‌جایی عمودی ظریف و محدود (حداکثر ۸± پیکسل) همراه با هاله نور ملایم حین اسکرول موبایل
      const panY = -clampedOffset * 8;
      const scrollRatio = Math.max(0, Math.min(1, (1 - clampedOffset) * 0.5));
      const glowX = 44 + scrollRatio * 12;
      const glowY = 26 + scrollRatio * 34;
      const glowOpacity = Math.max(
        0,
        Math.min(0.75, 0.25 + (1 - Math.abs(clampedOffset)) * 0.45)
      );

      frameRef.current.style.setProperty('--nokam-pan-x', '0px');
      frameRef.current.style.setProperty('--nokam-pan-y', `${panY.toFixed(2)}px`);
      frameRef.current.style.setProperty('--nokam-tilt-x', '0deg');
      frameRef.current.style.setProperty('--nokam-tilt-y', '0deg');
      frameRef.current.style.setProperty('--nokam-glow-x', `${glowX.toFixed(1)}%`);
      frameRef.current.style.setProperty('--nokam-glow-y', `${glowY.toFixed(1)}%`);
      frameRef.current.style.setProperty('--nokam-glow-opacity', glowOpacity.toFixed(2));
    };

    const handleScroll = () => {
      if (rafIdRef.current !== null) {
        return;
      }
      rafIdRef.current = window.requestAnimationFrame(() => {
        rafIdRef.current = null;
        updateMobileScrollVars();
      });
    };

    const syncScrollListener = () => {
      const shouldListen =
        isHeroVisibleRef.current && touchQuery.matches && !reducedMotionRef.current;

      if (shouldListen && !isScrollListening) {
        window.addEventListener('scroll', handleScroll, { passive: true });
        isScrollListening = true;
        updateMobileScrollVars();
      } else if (!shouldListen && isScrollListening) {
        window.removeEventListener('scroll', handleScroll);
        isScrollListening = false;
        cancelScheduledFrame();
      }

      if (reducedMotionRef.current || !touchQuery.matches) {
        resetMotionVars();
      }
    };

    const handleMotionChange = () => {
      reducedMotionRef.current = motionQuery.matches;
      syncScrollListener();
    };

    const handleTouchChange = () => {
      syncScrollListener();
    };

    let observer: IntersectionObserver | null = null;
    if ('IntersectionObserver' in window && sectionRef.current) {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) {
            return;
          }
          isHeroVisibleRef.current = entry.isIntersecting;
          sectionRef.current?.classList.toggle(
            'nokam-hero--offscreen',
            !entry.isIntersecting
          );
          syncScrollListener();
        },
        {
          rootMargin: '50px 0px',
          threshold: 0,
        }
      );
      observer.observe(sectionRef.current);
    }

    if (reducedMotionRef.current) {
      resetMotionVars();
    } else {
      syncScrollListener();
    }

    motionQuery.addEventListener('change', handleMotionChange);
    touchQuery.addEventListener('change', handleTouchChange);

    return () => {
      observer?.disconnect();
      if (isScrollListening) {
        window.removeEventListener('scroll', handleScroll);
      }
      cancelScheduledFrame();
      motionQuery.removeEventListener('change', handleMotionChange);
      touchQuery.removeEventListener('change', handleTouchChange);
    };
  }, []);

  /**
   * به‌روزرسانی مختصات پارالاکس، زاویه ملایم سه‌بعدی و هاله نور هنگام حرکت موس روی کادر در دسکتاپ.
   * در نمایشگرهای لمسی یا هنگام فعال بودن کاهش حرکت (prefers-reduced-motion) اجرا نمی‌شود.
   */
  const handleFramePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || !frameRef.current || reducedMotionRef.current) {
      return;
    }

    const rect = frameRef.current.getBoundingClientRect();
    const normX = (event.clientX - rect.left) / rect.width - 0.5; // بازه -0.5 تا 0.5
    const normY = (event.clientY - rect.top) / rect.height - 0.5;

    // جابه‌جایی محسوس و نرم تصویر (حداکثر ۱۲± پیکسل) همراه با چرخش بسیار ظریف قاب (حداکثر ۳.۵± درجه)
    frameRef.current.style.setProperty('--nokam-pan-x', `${(-normX * 24).toFixed(2)}px`);
    frameRef.current.style.setProperty('--nokam-pan-y', `${(-normY * 24).toFixed(2)}px`);
    frameRef.current.style.setProperty('--nokam-tilt-x', `${(-normY * 7).toFixed(2)}deg`);
    frameRef.current.style.setProperty('--nokam-tilt-y', `${(normX * 7).toFixed(2)}deg`);
    frameRef.current.style.setProperty('--nokam-glow-x', `${((normX + 0.5) * 100).toFixed(1)}%`);
    frameRef.current.style.setProperty('--nokam-glow-y', `${((normY + 0.5) * 100).toFixed(1)}%`);
  };

  /** بازگرداندن نرم تصویر و زاویه قاب به حالت تراز پس از خروج موس */
  const handleFramePointerLeave = () => {
    if (!frameRef.current) {
      return;
    }
    frameRef.current.style.setProperty('--nokam-pan-x', '0px');
    frameRef.current.style.setProperty('--nokam-pan-y', '0px');
    frameRef.current.style.setProperty('--nokam-tilt-x', '0deg');
    frameRef.current.style.setProperty('--nokam-tilt-y', '0deg');
  };

  /** اسکرول نرم به بخش هدف در صفحه (با احترام به تنظیم کاهش حرکت سیستم) */
  const scrollToSection = (
    event: React.MouseEvent<HTMLAnchorElement>,
    sectionId: string,
    fallbackNotice: PreviewNoticePayload
  ) => {
    event.preventDefault();
    const targetSection = document.getElementById(sectionId);
    if (!targetSection) {
      onTriggerPreviewNotice(fallbackNotice);
      return;
    }

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    targetSection.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  /** اسکرول نرم به بخش قهوه‌های منتخب هنگام کلیک روی Explore Coffee */
  const handleExploreClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    scrollToSection(event, 'featured-coffees', {
      title: 'Featured Coffees',
      message: 'Featured Coffees section is not available on this view.',
    });
  };

  /** اسکرول نرم به بخش فلسفه قهوه هنگام کلیک روی Our Story */
  const handleStoryClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    scrollToSection(event, 'coffee-philosophy', {
      title: 'Our Story — Upcoming Section',
      message:
        'The Our Story page is planned for a later phase of the NOKAM Coffee Roasters website.',
    });
  };

  return (
    <section
      ref={sectionRef}
      className="nokam-hero"
      aria-labelledby="nokam-hero-heading"
    >
      <div className="nokam-container nokam-hero__grid">
        {/* ستون چپ: سلسله‌مراتب تایپوگرافی و دو دکمه فراخوان */}
        <div className="nokam-hero__content">
          <p className="nokam-hero__eyebrow">{HERO_COPY.eyebrow}</p>
          <h1 id="nokam-hero-heading" className="nokam-hero__headline">
            {HERO_COPY.headline}
          </h1>
          <p className="nokam-hero__copy">{HERO_COPY.supportingText}</p>

          <div className="nokam-hero__actions">
            <a
              href="#featured-coffees"
              className="nokam-btn nokam-btn--primary"
              onClick={handleExploreClick}
            >
              {HERO_COPY.primaryCta}
            </a>
            <a
              href="#coffee-philosophy"
              className="nokam-btn nokam-btn--secondary"
              onClick={handleStoryClick}
            >
              {HERO_COPY.secondaryCta}
            </a>
          </div>
        </div>

        {/* ستون راست: ویترین عمودی ۳:۴ بسته‌بندی با عمق تعاملی و کادر جایگزین */}
        <div className="nokam-hero__visual">
          <div
            ref={frameRef}
            className="nokam-hero__frame"
            onPointerMove={handleFramePointerMove}
            onPointerLeave={handleFramePointerLeave}
          >
            {!imageError ? (
              <div className="nokam-hero__media">
                {/* انتخاب نسخه سبک‌تر WebP در موبایل (< 768px) و نسخه باکیفیت دسکتاپ با حفظ بارگذاری فوری LCP */}
                <picture className="nokam-picture">
                  <source
                    media="(max-width: 767px)"
                    srcSet={HERO_IMAGE_MOBILE_PATH}
                    type="image/webp"
                    width={600}
                    height={804}
                  />
                  <img
                    src={HERO_IMAGE_DESKTOP_PATH}
                    alt="Minimalist matte cream NOKAM Coffee Roasters pouch standing on travertine stone beside roasted coffee beans in warm daylight"
                    width={896}
                    height={1200}
                    className="nokam-hero__image"
                    referrerPolicy="no-referrer"
                    fetchPriority="high"
                    onError={() => setImageError(true)}
                  />
                </picture>
              </div>
            ) : (
              <div
                className="nokam-hero__fallback"
                role="img"
                aria-label="NOKAM Coffee Roasters packaging placeholder"
              >
                <Coffee size={28} strokeWidth={1.4} aria-hidden="true" />
                <span className="nokam-hero__fallback-title">NOKAM Coffee Roasters</span>
                <span className="nokam-hero__fallback-note">
                  Editorial packaging visual placeholder.
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
