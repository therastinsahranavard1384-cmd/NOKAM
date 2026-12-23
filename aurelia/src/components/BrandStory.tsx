import {useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {img} from '../lib/images';
import {Reveal} from './Reveal';

export function BrandStory() {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [offset, setOffset] = useState({x: 0, y: 0});

  const onMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    setOffset({
      x: ((event.clientX - rect.left) / rect.width - 0.5) * 14,
      y: ((event.clientY - rect.top) / rect.height - 0.5) * 14,
    });
  };

  return (
    <section className="section story" id="story">
      <div className="container story__grid">
        <Reveal className="story__copy">
          <p className="eyebrow">Our heritage</p>
          <h2 className="section-title">A Legacy of Grace and Craftsmanship</h2>
          <p>
            At AURELIA, we believe jewelry is more than an accessory — it is a vessel for
            memory. Each piece is designed to mark a moment, and made to outlive it: the
            first anniversary, the hand you held, the light in a particular room.
          </p>
          <p>
            Founded in 1987 in a small atelier above a Florentine courtyard, we still work
            the way we did then. Four benches, four goldsmiths, and a single hand guiding
            every piece from wax to final polish.
          </p>
          <Link to="/about" className="btn btn--outline">
            Our Story
          </Link>
        </Reveal>

        <Reveal className="story__visual" delay={120}>
          <div className="story__frame" ref={frameRef} onMouseMove={onMove} onMouseLeave={() => setOffset({x: 0, y: 0})}>
            <img
              src={img('story-craft')}
              alt="A goldsmith setting a stone by hand at the AURELIA atelier bench"
              loading="lazy"
            />
            <div
              className="seal"
              style={{transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`}}
              aria-hidden="true"
            >
              <svg viewBox="0 0 120 120" role="presentation">
                <defs>
                  <path id="sealCircle" d="M60,60 m-42,0 a42,42 0 1,1 84,0 a42,42 0 1,1 -84,0" />
                </defs>
                <circle cx="60" cy="60" r="56" fill="none" stroke="currentColor" strokeWidth="0.6" />
                <circle cx="60" cy="60" r="46" fill="none" stroke="currentColor" strokeWidth="0.6" />
                <text className="seal__text">
                  <textPath href="#sealCircle" startOffset="0%">
                    AURELIA · FINE JEWELRY · EST. 1987 · FIRENZE ·
                  </textPath>
                </text>
                <text x="60" y="56" textAnchor="middle" className="seal__mark">
                  A
                </text>
                <text x="60" y="74" textAnchor="middle" className="seal__sub">
                  MMXXVI
                </text>
              </svg>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
