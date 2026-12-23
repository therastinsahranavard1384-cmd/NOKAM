import {Gem, Gift, RotateCcw, Truck} from 'lucide-react';

const benefits = [
  {icon: Gem, title: 'Premium Quality', copy: 'Recycled 18k gold, ethically sourced stones'},
  {icon: Truck, title: 'Free Shipping', copy: 'Complimentary on orders over $150'},
  {icon: Gift, title: 'Luxury Packaging', copy: 'Signature box and hand-written note'},
  {icon: RotateCcw, title: 'Easy Returns', copy: 'Thirty days, no questions asked'},
];

export function Benefits() {
  return (
    <section className="benefits" aria-label="Shopping benefits">
      <div className="benefits__grid">
        {benefits.map(({icon: Icon, title, copy}) => (
          <div className="benefit" key={title}>
            <Icon size={20} strokeWidth={1.1} aria-hidden="true" />
            <div>
              <p className="benefit__title">{title}</p>
              <p className="benefit__copy">{copy}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
