import { Suspense, lazy, useMemo, useState } from 'react';
import { ArrowRight, Coffee } from 'lucide-react';
import {
  JOURNAL_ARTICLES,
  JOURNAL_CATEGORIES,
  JOURNAL_HERO_COPY,
  type JournalArticle,
  type JournalCategory,
} from '../data/journalArticles';
import { RouteFallback } from './RouteFallback';

const JournalArticleView = lazy(() =>
  import('./JournalArticleView').then((m) => ({ default: m.JournalArticleView }))
);

/** مشخصات ورودی صفحه اصلی ژورنال NOKAM */
interface JournalPageProps {
  selectedArticleId: string | null;
  onSelectArticleId: (id: string | null) => void;
}

/**
 * صفحه فرود ادیتوریال ژورنال NOKAM Coffee Roasters:
 * شامل بخش هیرو «The Journal»، فیلتر دسته‌بندی مقالات، مقاله ویژه (Featured Story)،
 * گرید ریسپانسیو مقالات و صفحه اختصاصی مطالعه هر مقاله.
 */
export function JournalPage({
  selectedArticleId,
  onSelectArticleId,
}: JournalPageProps) {
  const [activeCategory, setActiveCategory] =
    useState<JournalCategory>('All Stories');
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});

  const selectedArticle = useMemo(
    () =>
      selectedArticleId
        ? JOURNAL_ARTICLES.find((item) => item.id === selectedArticleId) ?? null
        : null,
    [selectedArticleId]
  );

  const featuredArticle = useMemo(
    () =>
      JOURNAL_ARTICLES.find((article) => article.featured) ??
      JOURNAL_ARTICLES[0],
    []
  );

  const visibleArticles = useMemo(() => {
    if (activeCategory === 'All Stories') {
      return JOURNAL_ARTICLES.filter(
        (article) => article.id !== featuredArticle.id
      );
    }
    return JOURNAL_ARTICLES.filter(
      (article) => article.category === activeCategory
    );
  }, [activeCategory, featuredArticle.id]);

  const totalMatchingCount =
    activeCategory === 'All Stories'
      ? JOURNAL_ARTICLES.length
      : visibleArticles.length;

  const scrollToTop = () => {
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  const handleOpenArticle = (article: JournalArticle) => {
    onSelectArticleId(article.id);
    scrollToTop();
  };

  const handleBackToJournal = (category?: JournalCategory) => {
    if (category) {
      setActiveCategory(category);
    }
    onSelectArticleId(null);
    scrollToTop();
  };

  const markImageError = (id: string) => {
    setImageErrors((prev) => ({ ...prev, [id]: true }));
  };

  if (selectedArticle) {
    return (
      <Suspense fallback={<RouteFallback label="Loading article" />}>
        <JournalArticleView
          article={selectedArticle}
          onBackToJournal={handleBackToJournal}
          onSelectArticle={handleOpenArticle}
        />
      </Suspense>
    );
  }

  return (
    <section
      id="journal"
      className="nokam-journal"
      aria-labelledby="nokam-journal-heading"
    >
      <div className="nokam-container">
        {/* سرصفحه ادیتوریال ژورنال */}
        <header className="nokam-journal__header">
          <p className="nokam-journal__eyebrow">{JOURNAL_HERO_COPY.eyebrow}</p>
          <h1 id="nokam-journal-heading" className="nokam-journal__heading">
            {JOURNAL_HERO_COPY.title}
          </h1>
          <p className="nokam-journal__supporting">
            {JOURNAL_HERO_COPY.supportingText}
          </p>
        </header>

        {/* نوار فیلتر دسته‌بندی مقالات */}
        <div className="nokam-journal__controls">
          <div
            className="nokam-shop__filters"
            role="group"
            aria-label="Filter journal stories by category"
          >
            {JOURNAL_CATEGORIES.map((category) => {
              const isSelected = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  className={`nokam-shop__filter-btn ${
                    isSelected ? 'nokam-shop__filter-btn--active' : ''
                  }`}
                  aria-pressed={isSelected}
                  onClick={() => setActiveCategory(category)}
                >
                  {category}
                </button>
              );
            })}
          </div>

          <span className="nokam-journal__count" aria-live="polite">
            {totalMatchingCount}{' '}
            {totalMatchingCount === 1 ? 'story' : 'stories'}
          </span>
        </div>

        {/* مقاله ویژه (در نمای All Stories) */}
        {activeCategory === 'All Stories' && featuredArticle && (
          <article
            className="nokam-journal-featured"
            aria-labelledby="nokam-journal-featured-title"
          >
            <a
              href={`#journal/${featuredArticle.slug}`}
              className="nokam-journal-featured__media-btn"
              aria-label={`Read featured article: ${featuredArticle.title}`}
              onClick={(event) => {
                event.preventDefault();
                handleOpenArticle(featuredArticle);
              }}
            >
              <div className="nokam-journal-featured__media">
                {!imageErrors[`featured-${featuredArticle.id}`] ? (
                  <img
                    src={featuredArticle.coverImageSrc}
                    srcSet={featuredArticle.coverImageSrcSet}
                    sizes="(max-width: 900px) 100vw, 680px"
                    alt={featuredArticle.coverImageAlt}
                    width={1280}
                    height={800}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="nokam-journal-featured__image"
                    onError={() =>
                      markImageError(`featured-${featuredArticle.id}`)
                    }
                  />
                ) : (
                  <div
                    className="nokam-coffee-card__fallback"
                    role="img"
                    aria-label={`${featuredArticle.title} cover placeholder`}
                  >
                    <Coffee size={28} strokeWidth={1.35} aria-hidden="true" />
                    <span>FEATURED ESSAY</span>
                  </div>
                )}
              </div>
            </a>

            <div className="nokam-journal-featured__content">
              <p className="nokam-journal-featured__meta">
                <span>Featured Story</span>
                <span aria-hidden="true">·</span>
                <span>{featuredArticle.category}</span>
                <span aria-hidden="true">·</span>
                <span>{featuredArticle.readTime}</span>
              </p>

              <h2
                id="nokam-journal-featured-title"
                className="nokam-journal-featured__title"
              >
                <a
                  href={`#journal/${featuredArticle.slug}`}
                  className="nokam-journal-featured__title-btn"
                  onClick={(event) => {
                    event.preventDefault();
                    handleOpenArticle(featuredArticle);
                  }}
                >
                  {featuredArticle.title}
                </a>
              </h2>

              <p className="nokam-journal-featured__excerpt">
                {featuredArticle.excerpt}
              </p>

              <p className="nokam-journal-featured__byline">
                By {featuredArticle.author.name} ·{' '}
                <span>{featuredArticle.publishedAt}</span>
              </p>

              <div className="nokam-journal-featured__actions">
                <a
                  href={`#journal/${featuredArticle.slug}`}
                  className="nokam-btn nokam-btn--primary"
                  onClick={(event) => {
                    event.preventDefault();
                    handleOpenArticle(featuredArticle);
                  }}
                >
                  <span>Read Essay</span>
                  <ArrowRight
                    size={16}
                    strokeWidth={1.65}
                    aria-hidden="true"
                  />
                </a>
              </div>
            </div>
          </article>
        )}

        {/* گرید مقالات ژورنال */}
        {visibleArticles.length > 0 && (
          <div className="nokam-journal__section">
            {activeCategory === 'All Stories' && (
              <h2 className="nokam-journal__section-title">
                Latest Dispatches & Guides
              </h2>
            )}

            <div
              className={`nokam-journal__grid ${
                visibleArticles.length === 1 ? 'nokam-journal__grid--one' : ''
              }`}
            >
              {visibleArticles.map((article) => {
                const articleHref = `#journal/${article.slug}`;
                const handleOpenCardArticle = (
                  event: React.MouseEvent<HTMLAnchorElement>
                ) => {
                  event.preventDefault();
                  handleOpenArticle(article);
                };

                return (
                  <article key={article.id} className="nokam-journal-card">
                    <a
                      href={articleHref}
                      className="nokam-journal-card__media-btn"
                      aria-label={`Read ${article.title}`}
                      onClick={handleOpenCardArticle}
                    >
                      <div className="nokam-journal-card__media">
                        {!imageErrors[article.id] ? (
                          <img
                            src={article.coverImageSrc}
                            srcSet={article.coverImageSrcSet}
                            sizes="(max-width: 767px) 100vw, 420px"
                            alt={article.coverImageAlt}
                            width={840}
                            height={630}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="nokam-journal-card__image"
                            onError={() => markImageError(article.id)}
                          />
                        ) : (
                          <div
                            className="nokam-coffee-card__fallback"
                            role="img"
                            aria-label={`${article.title} cover placeholder`}
                          >
                            <Coffee
                              size={24}
                              strokeWidth={1.35}
                              aria-hidden="true"
                            />
                            <span>NOKAM JOURNAL</span>
                          </div>
                        )}
                      </div>
                    </a>

                    <div className="nokam-journal-card__body">
                      <p className="nokam-journal-card__meta">
                        <span>{article.category}</span>
                        <span aria-hidden="true">·</span>
                        <time dateTime={article.publishedAt}>
                          {article.publishedAt}
                        </time>
                        <span aria-hidden="true">·</span>
                        <span>{article.readTime}</span>
                      </p>

                      <h3 className="nokam-journal-card__title">
                        <a
                          href={articleHref}
                          className="nokam-journal-card__title-btn"
                          onClick={handleOpenCardArticle}
                        >
                          {article.title}
                        </a>
                      </h3>

                      <p className="nokam-journal-card__excerpt">
                        {article.excerpt}
                      </p>

                      <div className="nokam-journal-card__footer">
                        <span className="nokam-journal-card__author">
                          {article.author.name}
                        </span>

                        <a
                          href={articleHref}
                          className="nokam-journal-card__read"
                          onClick={handleOpenCardArticle}
                        >
                          <span>Read Essay</span>
                          <ArrowRight
                            size={14}
                            strokeWidth={1.7}
                            aria-hidden="true"
                          />
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
