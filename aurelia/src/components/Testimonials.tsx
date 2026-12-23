import {Quote} from 'lucide-react';
import {testimonials} from '../data/testimonials';
import {Reveal} from './Reveal';
import {Stars} from './Stars';

export function Testimonials() {
  return (
    <section className="section testimonials" aria-label="Customer testimonials">
      <div className="container">
        <Reveal className="section-head section-head--center">
          <p className="eyebrow">Words from our clients</p>
          <h2 className="section-title">Loved by Thousands</h2>
        </Reveal>

        <div className="testimonial-grid">
          {testimonials.map((item, index) => (
            <Reveal key={item.name} delay={index * 100}>
              <figure className="testimonial">
                <Quote size={22} strokeWidth={1} aria-hidden="true" className="testimonial__quote" />
                <Stars rating={item.rating} size={13} />
                <blockquote>{item.quote}</blockquote>
                <figcaption>
                  <span className="testimonial__avatar" aria-hidden="true">
                    {item.name
                      .split(' ')
                      .map((part) => part[0])
                      .join('')}
                  </span>
                  <span>
                    <strong>{item.name}</strong>
                    <em>
                      {item.location} · {item.piece}
                    </em>
                  </span>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
