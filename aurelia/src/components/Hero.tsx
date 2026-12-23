import {ArrowRight} from 'lucide-react';
import {Link} from 'react-router-dom';
import {img} from '../lib/images';

export function Hero() {
  return (
    <section className="hero" aria-label="AURELIA campaign">
      <picture className="hero__media">
        <source media="(max-width: 760px)" srcSet={img('hero-mobile')} />
        <img
          src={img('hero-desktop')}
          alt="Model wearing layered AURELIA gold necklaces, lit by warm late-afternoon light"
        />
      </picture>
      <div className="hero__scrim" aria-hidden="true" />

      <div className="hero__content">
        <p className="eyebrow eyebrow--light hero__eyebrow">The Aurelia Collection</p>
        <h1 className="hero__title">
          <span>Jewelry That</span>
          <span>Tells Your</span>
          <span>Story</span>
        </h1>
        <p className="hero__sub">Timeless designs for your most precious moments.</p>
        <Link to="/shop" className="btn btn--gold hero__cta">
          Shop Collections
          <ArrowRight size={15} strokeWidth={1.4} />
        </Link>
      </div>

      <p className="hero__signature" aria-hidden="true">
        Fine Jewelry
        <br />
        Since 1987
      </p>
    </section>
  );
}
