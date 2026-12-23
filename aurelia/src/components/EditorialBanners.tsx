import {Link} from 'react-router-dom';
import {img} from '../lib/images';
import {Reveal} from './Reveal';

const banners = [
  {
    eyebrow: 'Wedding',
    title: "Crafted for Life's Special Moments",
    copy: 'Bands and bridal pieces, made to be worn for a lifetime and then another.',
    cta: 'Explore Wedding',
    to: '/shop?category=wedding',
    image: img('banner-wedding'),
    alt: 'Two hands resting together, one wearing a delicate gold eternity band',
  },
  {
    eyebrow: 'Gifting',
    title: 'A Gift That Lasts Forever',
    copy: 'Arrives in our signature ivory box, ribboned by hand, with a note from you.',
    cta: 'Shop Gifts',
    to: '/shop?category=gifts',
    image: img('banner-gifts'),
    alt: 'Pearl jewelry resting on a linen-bound book in soft window light',
  },
];

export function EditorialBanners() {
  return (
    <section className="section editorial" aria-label="Editorial collections">
      <div className="container">
        <div className="editorial__grid">
          {banners.map((banner, index) => (
            <Reveal key={banner.title} delay={index * 120}>
              <article className="promo">
                <img src={banner.image} alt={banner.alt} loading="lazy" />
                <div className="promo__scrim" aria-hidden="true" />
                <div className="promo__content">
                  <p className="eyebrow eyebrow--light">{banner.eyebrow}</p>
                  <h3>{banner.title}</h3>
                  <p>{banner.copy}</p>
                  <Link to={banner.to} className="btn btn--ghost-light">
                    {banner.cta}
                  </Link>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
