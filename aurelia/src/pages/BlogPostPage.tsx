import {ArrowLeft} from 'lucide-react';
import {Link, useParams} from 'react-router-dom';
import {articles} from '../data/articles';
import {NotFoundPage} from './NotFoundPage';

export function BlogPostPage() {
  const {slug} = useParams();
  const article = articles.find((item) => item.slug === slug);

  if (!article) return <NotFoundPage />;

  return (
    <article className="article">
      <div className="container article__head">
        <Link to="/blog" className="text-link">
          <ArrowLeft size={13} strokeWidth={1.4} /> All stories
        </Link>
        <p className="eyebrow">{article.category}</p>
        <h1 className="page-title">{article.title}</h1>
        <p className="article__meta">
          {article.date} · {article.readTime}
        </p>
      </div>

      <div className="container article__media">
        <img src={article.image} alt={article.title} />
      </div>

      <div className="container article__body">
        {article.body.map((paragraph) => (
          <p key={paragraph.slice(0, 32)}>{paragraph}</p>
        ))}
        <Link to="/shop" className="btn btn--gold">
          Shop the collection
        </Link>
      </div>
    </article>
  );
}
