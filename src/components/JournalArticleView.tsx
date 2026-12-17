import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Coffee } from 'lucide-react';
import {
  getRelatedJournalArticles,
  type JournalArticle,
  type JournalCategory,
} from '../data/journalArticles';

/** مشخصات ورودی صفحه اختصاصی خواندن مقاله ژورنال */
interface JournalArticleViewProps {
  article: JournalArticle;
  onBackToJournal: (category?: JournalCategory) => void;
  onSelectArticle: (article: JournalArticle) => void;
}

/**
 * نمای اختصاصی مقاله ژورنال NOKAM Coffee Roasters:
 * شامل بردکرامب بازگشت به ژورنال، تصویر کاور عریض، عنوان و زیرعنوان، متادیتای نویسنده و دسته‌بندی،
 * بدنه ادیتوریال چندبخشی با تصاویر درون‌متنی و بخش مقالات مرتبط در پایان صفحه.
 */
export function JournalArticleView({
  article,
  onBackToJournal,
  onSelectArticle,
}: JournalArticleViewProps) {
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});
  const relatedArticles = getRelatedJournalArticles(article, 3);

  useEffect(() => {
    setImageErrors({});
  }, [article.id]);

  const markImageError = (key: string) => {
    setImageErrors((prev) => ({ ...prev, [key]: true }));
  };

  return (
    <article
      id="journal-article"
      className="nokam-article"
      aria-labelledby="nokam-article-title"
    >
      <div className="nokam-container">
        {/* بردکرامب ظریف برای بازگشت به صفحه ژورنال یا دسته‌بندی مرتبط */}
        <div className="nokam-pdp__topbar">
          <nav className="nokam-pdp__breadcrumb" aria-label="Breadcrumb">
            <ol className="nokam-pdp__breadcrumb-list">
              <li className="nokam-pdp__breadcrumb-item">
                <a
                  href="#journal"
                  className="nokam-pdp__breadcrumb-link"
                  onClick={(event) => {
                    event.preventDefault();
                    onBackToJournal('All Stories');
                  }}
                >
                  Journal
                </a>
              </li>
              <li className="nokam-pdp__breadcrumb-sep" aria-hidden="true">
                /
              </li>
              <li className="nokam-pdp__breadcrumb-item">
                <a
                  href="#journal"
                  className="nokam-pdp__breadcrumb-link"
                  onClick={(event) => {
                    event.preventDefault();
                    onBackToJournal(article.category);
                  }}
                >
                  {article.category}
                </a>
              </li>
              <li className="nokam-pdp__breadcrumb-sep" aria-hidden="true">
                /
              </li>
              <li className="nokam-pdp__breadcrumb-item">
                <span
                  className="nokam-pdp__breadcrumb-current"
                  aria-current="page"
                >
                  {article.title}
                </span>
              </li>
            </ol>
          </nav>
        </div>

        {/* سرصفحه مقاله: دسته‌بندی، تاریخ، عنوان، زیرعنوان و مشخصات نویسنده */}
        <header className="nokam-article__header">
          <p className="nokam-article__meta">
            <span className="nokam-article__category">{article.category}</span>
            <span aria-hidden="true">·</span>
            <time dateTime={article.publishedAt}>{article.publishedAt}</time>
            <span aria-hidden="true">·</span>
            <span>{article.readTime}</span>
          </p>

          <h1 id="nokam-article-title" className="nokam-article__title">
            {article.title}
          </h1>

          <p className="nokam-article__subtitle">{article.subtitle}</p>

          <div className="nokam-article__byline">
            <span className="nokam-article__author-name">
              By {article.author.name}
            </span>
            <span aria-hidden="true">—</span>
            <span className="nokam-article__author-role">
              {article.author.role}
            </span>
          </div>
        </header>

        {/* تصویر کاور بزرگ ادیتوریال */}
        <figure className="nokam-article__cover">
          <div className="nokam-article__cover-frame">
            {!imageErrors.cover ? (
              <img
                src={article.coverImageSrc}
                srcSet={article.coverImageSrcSet}
                sizes="(max-width: 767px) 100vw, 1080px"
                alt={article.coverImageAlt}
                width={1400}
                height={840}
                decoding="async"
                referrerPolicy="no-referrer"
                className="nokam-article__cover-image"
                onError={() => markImageError('cover')}
              />
            ) : (
              <div
                className="nokam-coffee-card__fallback"
                role="img"
                aria-label={`${article.title} cover placeholder`}
              >
                <Coffee size={28} strokeWidth={1.35} aria-hidden="true" />
                <span>NOKAM JOURNAL</span>
              </div>
            )}
          </div>
        </figure>

        {/* ستون مطالعه مقاله با عرض بهینه، نقل‌قول و تصاویر درون‌متنی */}
        <div className="nokam-article__prose">
          <p className="nokam-article__lead">{article.leadParagraph}</p>

          <blockquote className="nokam-article__quote">
            <p>{article.pullQuote}</p>
          </blockquote>

          {article.sections.map((section, index) => {
            const figKey = `section-${index}`;
            return (
              <section key={section.heading} className="nokam-article__section">
                <h2 className="nokam-article__section-heading">
                  {section.heading}
                </h2>

                {section.paragraphs.map((paragraph, pIndex) => (
                  <p key={pIndex} className="nokam-article__paragraph">
                    {paragraph}
                  </p>
                ))}

                {section.figure && (
                  <figure className="nokam-article__figure">
                    <div className="nokam-article__figure-frame">
                      {!imageErrors[figKey] ? (
                        <img
                          src={section.figure.imageSrc}
                          srcSet={section.figure.imageSrcSet}
                          sizes="(max-width: 767px) 100vw, 680px"
                          alt={section.figure.imageAlt}
                          width={1080}
                          height={810}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="nokam-article__figure-image"
                          onError={() => markImageError(figKey)}
                        />
                      ) : (
                        <div
                          className="nokam-coffee-card__fallback"
                          role="img"
                          aria-label={section.figure.caption}
                        >
                          <Coffee
                            size={24}
                            strokeWidth={1.35}
                            aria-hidden="true"
                          />
                        </div>
                      )}
                    </div>
                    <figcaption className="nokam-article__caption">
                      {section.figure.caption}
                    </figcaption>
                  </figure>
                )}
              </section>
            );
          })}

          <div className="nokam-article__footer-nav">
            <a
              href="#journal"
              className="nokam-article__back-btn"
              onClick={(event) => {
                event.preventDefault();
                onBackToJournal('All Stories');
              }}
            >
              <ArrowLeft size={16} strokeWidth={1.6} aria-hidden="true" />
              <span>Back to The Journal</span>
            </a>
          </div>
        </div>

        {/* بخش مقالات مرتبط در پایین صفحه جزئیات مقاله */}
        <section
          className="nokam-article__related"
          aria-labelledby="nokam-article-related-heading"
        >
          <div className="nokam-pdp__related-header">
            <h2
              id="nokam-article-related-heading"
              className="nokam-pdp__related-heading"
            >
              Related Stories
            </h2>
            <a
              href="#journal"
              className="nokam-pdp__related-all"
              onClick={(event) => {
                event.preventDefault();
                onBackToJournal('All Stories');
              }}
            >
              View All Stories
            </a>
          </div>

          <div className="nokam-article__related-grid">
            {relatedArticles.map((item) => {
              const relKey = `related-${item.id}`;
              const itemHref = `#journal/${item.slug}`;
              const handleSelectRelated = (
                event: React.MouseEvent<HTMLAnchorElement>
              ) => {
                event.preventDefault();
                onSelectArticle(item);
              };
              return (
                <article key={item.id} className="nokam-journal-card">
                  <a
                    href={itemHref}
                    className="nokam-journal-card__media-btn"
                    aria-label={`Read ${item.title}`}
                    onClick={handleSelectRelated}
                  >
                    <div className="nokam-journal-card__media">
                      {!imageErrors[relKey] ? (
                        <img
                          src={item.coverImageSrc}
                          srcSet={item.coverImageSrcSet}
                          sizes="(max-width: 767px) 100vw, 360px"
                          alt={item.coverImageAlt}
                          width={720}
                          height={540}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="nokam-journal-card__image"
                          onError={() => markImageError(relKey)}
                        />
                      ) : (
                        <div
                          className="nokam-coffee-card__fallback"
                          role="img"
                          aria-label={`${item.title} cover placeholder`}
                        >
                          <Coffee
                            size={22}
                            strokeWidth={1.4}
                            aria-hidden="true"
                          />
                          <span>NOKAM</span>
                        </div>
                      )}
                    </div>
                  </a>

                  <div className="nokam-journal-card__body">
                    <p className="nokam-journal-card__meta">
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.readTime}</span>
                    </p>
                    <h3 className="nokam-journal-card__title">
                      <a
                        href={itemHref}
                        className="nokam-journal-card__title-btn"
                        onClick={handleSelectRelated}
                      >
                        {item.title}
                      </a>
                    </h3>
                    <p className="nokam-journal-card__excerpt">
                      {item.excerpt}
                    </p>
                    <a
                      href={itemHref}
                      className="nokam-journal-card__read"
                      onClick={handleSelectRelated}
                    >
                      <span>Read Essay</span>
                      <ArrowRight
                        size={14}
                        strokeWidth={1.7}
                        aria-hidden="true"
                      />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </article>
  );
}
