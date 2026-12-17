import { useState } from 'react';
import { ArrowRight, Coffee } from 'lucide-react';
import {
  OUR_STORY_CTA,
  OUR_STORY_GALLERY,
  OUR_STORY_HERO,
  OUR_STORY_NARRATIVE,
  OUR_STORY_PILLARS,
  OUR_STORY_PILLARS_HEADER,
  type StoryImageAsset,
} from '../data/ourStory';

/** مشخصات ورودی صفحه اختصاصی Our Story */
interface OurStoryPageProps {
  onGoHome: () => void;
  onOpenShop: () => void;
  onOpenJournal: () => void;
}

/**
 * صفحه ادیتوریال اختصاصی «داستان ما» (Our Story):
 * شامل بخش هیرو فلسفه برند، روایت شکل‌گیری رویکرد NOKAM، چهار ستون اصلی
 * (فلسفه، انتخاب دانه، روش برشته‌کاری و تعهد به کیفیت)، گالری بصری رُستری و فراخوان پایانی به Shop و Journal.
 */
export function OurStoryPage({
  onGoHome,
  onOpenShop,
  onOpenJournal,
}: OurStoryPageProps) {
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});

  const markImageError = (id: string) => {
    setImageErrors((prev) => ({ ...prev, [id]: true }));
  };

  const scrollToSection = (sectionId: string) => {
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const target = document.getElementById(sectionId);
    target?.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  const renderStoryFigure = (
    asset: StoryImageAsset,
    frameClassName: string,
    imageClassName: string,
    loading: 'eager' | 'lazy' = 'lazy'
  ) => (
    <figure className="nokam-story__figure">
      <div className={frameClassName}>
        {!imageErrors[asset.id] ? (
          <img
            src={asset.src}
            srcSet={asset.srcSet}
            sizes={asset.sizes}
            alt={asset.alt}
            width={asset.width}
            height={asset.height}
            loading={loading}
            decoding="async"
            referrerPolicy="no-referrer"
            className={imageClassName}
            onError={() => markImageError(asset.id)}
          />
        ) : (
          <div
            className="nokam-coffee-card__fallback"
            role="img"
            aria-label={`${asset.figureLabel} image placeholder`}
          >
            <Coffee size={26} strokeWidth={1.35} aria-hidden="true" />
            <span>{asset.figureLabel}</span>
          </div>
        )}
      </div>
      <figcaption className="nokam-story__caption">
        <span className="nokam-story__figure-label">{asset.figureLabel}</span>
        <span aria-hidden="true"> — </span>
        <span>{asset.caption}</span>
      </figcaption>
    </figure>
  );

  return (
    <article
      id="our-story"
      className="nokam-story"
      aria-labelledby="nokam-story-heading"
    >
      <div className="nokam-container">
        {/* مسیر بازگشت ادیتوریال */}
        <div className="nokam-pdp__topbar">
          <nav className="nokam-pdp__breadcrumb" aria-label="Breadcrumb">
            <a
              href="#top"
              className="nokam-pdp__breadcrumb-link"
              onClick={(event) => {
                event.preventDefault();
                onGoHome();
              }}
            >
              Home
            </a>
            <span className="nokam-pdp__breadcrumb-sep" aria-hidden="true">
              /
            </span>
            <span className="nokam-pdp__breadcrumb-current" aria-current="page">
              Our Story
            </span>
          </nav>
        </div>

        {/* بخش اول: هیرو ادیتوریال معرفی فلسفه NOKAM */}
        <header className="nokam-story-hero">
          <div className="nokam-story-hero__content">
            <p className="nokam-story__eyebrow">{OUR_STORY_HERO.eyebrow}</p>
            <h1 id="nokam-story-heading" className="nokam-story-hero__heading">
              {OUR_STORY_HERO.heading}
            </h1>
            <p className="nokam-story-hero__lead">{OUR_STORY_HERO.lead}</p>

            {/* فهرست پرش سریع به بخش‌های روایت */}
            <nav
              className="nokam-story-hero__index"
              aria-label="Our Story sections"
            >
              <a
                href="#story-narrative"
                className="nokam-story-hero__index-link"
                onClick={(event) => {
                  event.preventDefault();
                  scrollToSection('story-narrative');
                }}
              >
                01 / Narrative
              </a>
              <span aria-hidden="true">·</span>
              <a
                href="#story-pillars"
                className="nokam-story-hero__index-link"
                onClick={(event) => {
                  event.preventDefault();
                  scrollToSection('story-pillars');
                }}
              >
                02 / Philosophy &amp; Craft
              </a>
              <span aria-hidden="true">·</span>
              <a
                href="#story-roastery"
                className="nokam-story-hero__index-link"
                onClick={(event) => {
                  event.preventDefault();
                  scrollToSection('story-roastery');
                }}
              >
                03 / The Roastery
              </a>
            </nav>
          </div>

          <div className="nokam-story-hero__media">
            {renderStoryFigure(
              OUR_STORY_HERO.image,
              'nokam-story-hero__frame',
              'nokam-story-hero__image',
              'eager'
            )}
          </div>
        </header>

        {/* بخش دوم: روایت برند همراه با تصویر آیین دم‌آوری */}
        <section
          id="story-narrative"
          className="nokam-story-narrative"
          aria-labelledby="nokam-story-narrative-heading"
        >
          <div className="nokam-story-narrative__media">
            {renderStoryFigure(
              OUR_STORY_NARRATIVE.image,
              'nokam-story-narrative__frame',
              'nokam-story-narrative__image'
            )}
          </div>

          <div className="nokam-story-narrative__content">
            <p className="nokam-story__eyebrow">
              {OUR_STORY_NARRATIVE.eyebrow}
            </p>
            <h2
              id="nokam-story-narrative-heading"
              className="nokam-story__section-heading"
            >
              {OUR_STORY_NARRATIVE.heading}
            </h2>

            <p className="nokam-story-narrative__lead">
              {OUR_STORY_NARRATIVE.leadParagraph}
            </p>

            {OUR_STORY_NARRATIVE.bodyParagraphs.map((paragraph, index) => (
              <p key={index} className="nokam-story-narrative__paragraph">
                {paragraph}
              </p>
            ))}

            <blockquote className="nokam-story-narrative__quote">
              <p>“{OUR_STORY_NARRATIVE.pullQuote}”</p>
            </blockquote>
          </div>
        </section>

        {/* بخش سوم: چهار ستون تخصصی (فلسفه، انتخاب قهوه، روش برشته‌کاری، تعهد به کیفیت) */}
        <section
          id="story-pillars"
          className="nokam-story-pillars"
          aria-labelledby="nokam-story-pillars-heading"
        >
          <header className="nokam-story-pillars__header">
            <p className="nokam-story__eyebrow">
              {OUR_STORY_PILLARS_HEADER.eyebrow}
            </p>
            <h2
              id="nokam-story-pillars-heading"
              className="nokam-story__section-heading"
            >
              {OUR_STORY_PILLARS_HEADER.heading}
            </h2>
            <p className="nokam-story-pillars__supporting">
              {OUR_STORY_PILLARS_HEADER.supportingText}
            </p>
          </header>

          <div className="nokam-story-pillars__grid">
            {OUR_STORY_PILLARS.map((pillar) => (
              <section
                key={pillar.id}
                aria-labelledby={`nokam-pillar-${pillar.id}`}
                className="nokam-story-pillar"
              >
                <p className="nokam-story-pillar__kicker">{pillar.kicker}</p>
                <h3
                  id={`nokam-pillar-${pillar.id}`}
                  className="nokam-story-pillar__title"
                >
                  {pillar.title}
                </h3>
                <p className="nokam-story-pillar__summary">{pillar.summary}</p>
                <p className="nokam-story-pillar__detail">{pillar.detail}</p>
              </section>
            ))}
          </div>
        </section>

        {/* بخش چهارم: گالری بصری ادیتوریال از رویکرد رُست و ارزیابی کیفیت */}
        <section
          id="story-roastery"
          className="nokam-story-gallery"
          aria-labelledby="nokam-story-gallery-heading"
        >
          <header className="nokam-story-gallery__header">
            <p className="nokam-story__eyebrow">{OUR_STORY_GALLERY.eyebrow}</p>
            <h2
              id="nokam-story-gallery-heading"
              className="nokam-story__section-heading"
            >
              {OUR_STORY_GALLERY.heading}
            </h2>
            <p className="nokam-story-gallery__supporting">
              {OUR_STORY_GALLERY.supportingText}
            </p>
          </header>

          <div className="nokam-story-gallery__primary">
            {renderStoryFigure(
              OUR_STORY_GALLERY.primaryImage,
              'nokam-story-gallery__primary-frame',
              'nokam-story-gallery__image'
            )}
          </div>

          <div className="nokam-story-gallery__grid">
            {OUR_STORY_GALLERY.secondaryImages.map((image) => (
              <div key={image.id} className="nokam-story-gallery__item">
                {renderStoryFigure(
                  image,
                  'nokam-story-gallery__item-frame',
                  'nokam-story-gallery__image'
                )}
              </div>
            ))}
          </div>
        </section>

        {/* بخش پنجم: دعوت پایانی به فروشگاه یا ژورنال */}
        <section
          className="nokam-story-cta"
          aria-labelledby="nokam-story-cta-heading"
        >
          <div className="nokam-story-cta__inner">
            <p className="nokam-story__eyebrow">{OUR_STORY_CTA.eyebrow}</p>
            <h2
              id="nokam-story-cta-heading"
              className="nokam-story-cta__heading"
            >
              {OUR_STORY_CTA.heading}
            </h2>
            <p className="nokam-story-cta__copy">
              {OUR_STORY_CTA.supportingText}
            </p>

            <div className="nokam-story-cta__actions">
              <a
                href="#shop"
                className="nokam-btn nokam-btn--primary"
                onClick={(event) => {
                  event.preventDefault();
                  onOpenShop();
                }}
              >
                <span>{OUR_STORY_CTA.primaryLabel}</span>
                <ArrowRight size={16} strokeWidth={1.65} aria-hidden="true" />
              </a>

              <a
                href="#journal"
                className="nokam-btn nokam-btn--secondary"
                onClick={(event) => {
                  event.preventDefault();
                  onOpenJournal();
                }}
              >
                <span>{OUR_STORY_CTA.secondaryLabel}</span>
              </a>
            </div>
          </div>
        </section>
      </div>
    </article>
  );
}
