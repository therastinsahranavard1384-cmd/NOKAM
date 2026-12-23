import {Link} from 'react-router-dom';
import {BrandValues} from '../components/BrandValues';
import {Reveal} from '../components/Reveal';
import {img} from '../lib/images';

export function AboutPage() {
  return (
    <>
      <section className="about-hero">
        <img
          src={img('story-craft')}
          alt="A goldsmith's hands finishing a ring at the AURELIA atelier bench"
        />
        <div className="about-hero__scrim" aria-hidden="true" />
        <div className="container about-hero__copy">
          <p className="eyebrow eyebrow--light">Est. 1987 · Firenze</p>
          <h1>Jewelry made slowly, to be kept for a long time.</h1>
        </div>
      </section>

      <section className="section" id="craftsmanship">
        <div className="container about-story">
          <Reveal>
            <p className="eyebrow">Our story</p>
            <h2 className="section-title">A Legacy of Grace and Craftsmanship</h2>
          </Reveal>
          <Reveal delay={80} className="about-story__body">
            <p>
              AURELIA began in 1987 in a two-room atelier above a courtyard in the Oltrarno,
              with a single goldsmith's bench, a borrowed loupe and a conviction that fine
              jewelry should feel personal before it feels precious.
            </p>
            <p>
              Nearly four decades later we still work at four benches, not four hundred. The
              same hands that cast a piece set its stones and polish its final edge. Nothing
              leaves the atelier without being looked at through the loupe of the person who
              made it.
            </p>
            <p>
              We work exclusively in recycled 18k gold and traceable stones, and we design
              with a hundred years in mind rather than a season. If a piece should ever need
              repair, resizing or re-polishing, it comes home to us — for as long as it exists.
            </p>
            <Link to="/shop" className="btn btn--gold">
              Explore the collection
            </Link>
          </Reveal>
        </div>
      </section>

      <section className="section values-strip">
        <div className="container">
          <div className="values-strip__grid">
            <Reveal>
              <div>
                <p className="stat">1987</p>
                <p className="stat__label">Founded in Florence</p>
              </div>
            </Reveal>
            <Reveal delay={60}>
              <div>
                <p className="stat">100%</p>
                <p className="stat__label">Recycled 18k gold</p>
              </div>
            </Reveal>
            <Reveal delay={120}>
              <div>
                <p className="stat">4</p>
                <p className="stat__label">Goldsmith benches</p>
              </div>
            </Reveal>
            <Reveal delay={180}>
              <div>
                <p className="stat">12,000+</p>
                <p className="stat__label">Clients worldwide</p>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <BrandValues />

      <section className="section about-cta">
        <div className="container">
          <Reveal>
            <h2 className="section-title">Visit the atelier</h2>
            <p>
              Via dei Georgofili 12, Florence. Private appointments Monday to Saturday, 10–19.
              We will bring the pieces to the table and the espresso to you.
            </p>
            <Link to="/contact" className="btn btn--outline">
              Book an appointment
            </Link>
          </Reveal>
        </div>
      </section>
    </>
  );
}
