import {ArrowRight} from 'lucide-react';
import {Link} from 'react-router-dom';
import {Reveal} from '../components/Reveal';
import {articles} from '../data/articles';

export function BlogPage() {
  return (
    <>
      <section className="page-band">
        <div className="container">
          <p className="eyebrow">The journal</p>
          <h1 className="page-title">Notes on Jewelry</h1>
          <p className="page-lede">
            Styling, craft and the small decisions behind a piece you will keep for decades.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container journal-grid">
          {articles.map((article, index) => (
            <Reveal key={article.slug} delay={index * 80}>
              <article className="journal-card">
                <Link to={`/blog/${article.slug}`} className="journal-card__media">
                  <img src={article.image} alt={article.title} loading="lazy" />
                </Link>
                <p className="journal-card__meta">
                  {article.category} · {article.date} · {article.readTime}
                </p>
                <h2>
                  <Link to={`/blog/${article.slug}`}>{article.title}</Link>
                </h2>
                <p className="journal-card__excerpt">{article.excerpt}</p>
                <Link to={`/blog/${article.slug}`} className="text-link">
                  Read the story <ArrowRight size={14} strokeWidth={1.4} />
                </Link>
              </article>
            </Reveal>
          ))}
        </div>
      </section>
    </>
  );
}
