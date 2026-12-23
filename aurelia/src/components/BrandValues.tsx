import {BadgeCheck, Leaf, ShieldCheck, Users} from 'lucide-react';
import {Reveal} from './Reveal';

const values = [
  {icon: Leaf, title: 'Ethically Sourced', copy: 'Traceable stones from partners we have worked with for decades.'},
  {icon: BadgeCheck, title: 'Certified Quality', copy: 'Every piece hallmarked and inspected under ten times magnification.'},
  {icon: ShieldCheck, title: 'Sustainable Practices', copy: '100% recycled gold, refillable packaging, carbon-neutral delivery.'},
  {icon: Users, title: 'Trusted by Thousands', copy: 'More than 12,000 clients across 40 countries since 1987.'},
];

export function BrandValues() {
  return (
    <section className="section values" id="values" aria-label="Brand values">
      <div className="container">
        <div className="values__grid">
          {values.map(({icon: Icon, title, copy}, index) => (
            <Reveal key={title} delay={index * 80}>
              <div className="value">
                <Icon size={22} strokeWidth={1} aria-hidden="true" />
                <h3>{title}</h3>
                <p>{copy}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
