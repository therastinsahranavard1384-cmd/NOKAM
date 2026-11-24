import { useEffect, useRef } from 'react';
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
  const sectionRef = useRef<HTMLElement | null>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    if (!('IntersectionObserver' in window)) {
      return;
    }

    const cards = cardRefs.current.filter(
      (node): node is HTMLElement => node !== null
    );
    if (cards.length === 0) {
      return;
    }

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const focusQuery = window.matchMedia(
      '(max-width: 599px) and (hover: none) and (pointer: coarse)'
    );

    let revealObserver: IntersectionObserver | null = null;
    let sectionObserver: IntersectionObserver | null = null;
    let isSectionVisible = false;
    let isScrollListening = false;
    let rafId: number | null = null;
    let activeCard: HTMLElement | null = null;

    const revealAllCards = () => {
      revealObserver?.disconnect();
      revealObserver = null;
      for (const card of cards) {
        card.classList.remove('nokam-card--reveal-pending');
        card.classList.add('nokam-card--revealed');
      }
    };

    if (!motionQuery.matches) {
      revealObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (
              entry.isIntersecting ||
              entry.boundingClientRect.top < window.innerHeight
            ) {
              const card = entry.target as HTMLElement;
              card.classList.remove('nokam-card--reveal-pending');
              card.classList.add('nokam-card--revealed');
              revealObserver?.unobserve(card);
            }
          }
        },
        {
          rootMargin: '0px 0px -32px 0px',
          threshold: 0.08,
        }
      );

      for (const card of cards) {
        const rect = card.getBoundingClientRect();
        if (rect.top < window.innerHeight - 24) {
          card.classList.remove('nokam-card--reveal-pending');
          card.classList.add('nokam-card--revealed');
        } else {
          card.classList.add('nokam-card--reveal-pending');
          revealObserver.observe(card);
        }
      }
    }

    const clearViewportFocus = () => {
      if (activeCard) {
        activeCard.classList.remove('nokam-card--viewport-focus');
        activeCard = null;
      }
      for (const card of cards) {
        card.classList.remove('nokam-card--viewport-focus');
      }
    };

    const updateViewportFocus = () => {
      if (motionQuery.matches || !focusQuery.matches || !isSectionVisible) {
        clearViewportFocus();
        return;
      }

      const viewportHeight = window.innerHeight || 1;
      const viewportCenter = viewportHeight * 0.5;
      const bandTop = viewportHeight * 0.12;
      const bandBottom = viewportHeight * 0.88;

      let closestCard: HTMLElement | null = null;
      let smallestDistance = Infinity;

      for (const card of cards) {
        const rect = card.getBoundingClientRect();
        if (rect.bottom <= bandTop || rect.top >= bandBottom) {
          continue;
        }
        const distance = Math.abs(rect.top + rect.height * 0.5 - viewportCenter);
        if (distance < smallestDistance) {
          smallestDistance = distance;
          closestCard = card;
        }
      }

      if (closestCard !== activeCard) {
        activeCard?.classList.remove('nokam-card--viewport-focus');
        closestCard?.classList.add('nokam-card--viewport-focus');
        activeCard = closestCard;
      }
    };

    const handleScroll = () => {
      if (rafId !== null) {
        return;
      }
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        updateViewportFocus();
      });
    };

    const cancelScheduledFrame = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const syncFocusTracking = () => {
      const shouldTrack =
        isSectionVisible && focusQuery.matches && !motionQuery.matches;

      if (shouldTrack && !isScrollListening) {
        window.addEventListener('scroll', handleScroll, { passive: true });
        isScrollListening = true;
        updateViewportFocus();
      } else if (!shouldTrack && isScrollListening) {
        window.removeEventListener('scroll', handleScroll);
        isScrollListening = false;
        cancelScheduledFrame();
        clearViewportFocus();
      } else if (!shouldTrack) {
        clearViewportFocus();
      }
    };

    if (sectionRef.current) {
      sectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) {
            return;
          }
          isSectionVisible = entry.isIntersecting;
          syncFocusTracking();
        },
        {
          rootMargin: '40px 0px',
          threshold: 0,
        }
      );
      sectionObserver.observe(sectionRef.current);
    }

    const handleMotionChange = () => {
      if (motionQuery.matches) {
        revealAllCards();
      }
      syncFocusTracking();
    };

    const handleFocusChange = () => {
      syncFocusTracking();
    };

    motionQuery.addEventListener('change', handleMotionChange);
    focusQuery.addEventListener('change', handleFocusChange);

    return () => {
      revealObserver?.disconnect();
      sectionObserver?.disconnect();
      if (isScrollListening) {
        window.removeEventListener('scroll', handleScroll);
      }
      cancelScheduledFrame();
      clearViewportFocus();
      for (const card of cards) {
        card.classList.remove('nokam-card--reveal-pending');
      }
      motionQuery.removeEventListener('change', handleMotionChange);
      focusQuery.removeEventListener('change', handleFocusChange);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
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
          {COFFEE_GUIDE_METHODS.map((method, index) => (
            <BrewGuideCard
              key={method.id}
              method={method}
              cardRef={(node) => {
                cardRefs.current[index] = node;
              }}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
