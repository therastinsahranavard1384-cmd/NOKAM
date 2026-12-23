import {img} from '../lib/images';
import {Reveal} from './Reveal';
import {InstagramIcon} from './SocialIcons';

const shots = [
  {src: img('ig1'), alt: 'Model wearing the Étoile pendant and Seraphine hoops in golden light'},
  {src: img('ig2'), alt: 'Layered gold chains worn over a black blazer' },
  {src: img('ig3'), alt: 'Hand holding a pair of gold hoop earrings against a dark dress'},
  {src: img('ig4'), alt: 'Pearl strand resting on a soft grey linen surface'},
  {src: img('ig5'), alt: 'Close-up of a gold pendant necklace on the collarbone'},
  {src: img('ig6'), alt: 'Necklace arranged on a wooden plate in afternoon light'},
];

export function InstagramGallery() {
  return (
    <section className="section instagram" aria-label="Instagram gallery">
      <div className="container">
        <Reveal className="section-head section-head--row">
          <div>
            <p className="eyebrow">Follow along</p>
            <h2 className="section-title">Join Our Shining Community</h2>
          </div>
          <a
            className="text-link"
            href="https://www.instagram.com"
            target="_blank"
            rel="noreferrer noopener"
          >
            <InstagramIcon size={15} /> @aurelia.jewelry
          </a>
        </Reveal>

        <Reveal>
          <ul className="instagram__grid">
            {shots.map((shot, index) => (
              <li key={shot.src}>
                <a href="https://www.instagram.com" target="_blank" rel="noreferrer noopener">
                  <img src={shot.src} alt={shot.alt} loading="lazy" />
                  <span className="instagram__overlay" aria-hidden="true">
                    <InstagramIcon size={18} />
                  </span>
                  <span className="sr-only">View post {index + 1} on Instagram</span>
                </a>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
