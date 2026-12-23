import {Link} from 'react-router-dom';

export function NotFoundPage() {
  return (
    <section className="section not-found">
      <div className="container">
        <p className="eyebrow">404</p>
        <h1 className="page-title">This page has slipped away</h1>
        <p className="page-lede">
          The piece you are looking for may have sold out or moved. Let us guide you back to
          the collection.
        </p>
        <div className="not-found__actions">
          <Link to="/shop" className="btn btn--gold">
            Shop jewelry
          </Link>
          <Link to="/" className="btn btn--outline">
            Return home
          </Link>
        </div>
      </div>
    </section>
  );
}
