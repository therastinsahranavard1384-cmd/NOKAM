import {Check} from 'lucide-react';
import {useState} from 'react';
import {img} from '../lib/images';
import {Reveal} from './Reveal';

const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

export function Newsletter() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [subscribed, setSubscribed] = useState(false);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!EMAIL.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    setError(null);
    setSubscribed(true);
  };

  return (
    <section className="newsletter" aria-label="Newsletter">
      <div className="container newsletter__grid">
        <Reveal className="newsletter__copy">
          <p className="eyebrow">Private list</p>
          <h2 className="section-title">Get Exclusive Offers</h2>
          <p className="newsletter__lede">
            Subscribe for early access to new collections, private sales and the stories
            behind our pieces. No noise — four letters a year.
          </p>

          {subscribed ? (
            <p className="newsletter__success" role="status">
              <Check size={16} strokeWidth={1.6} /> Thank you — you are on the list. Look out
              for our next letter.
            </p>
          ) : (
            <form className="newsletter__form" onSubmit={submit} noValidate>
              <div className="newsletter__field">
                <label htmlFor="newsletter-email" className="sr-only">
                  Email address
                </label>
                <input
                  id="newsletter-email"
                  type="email"
                  value={email}
                  placeholder="Your email address"
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (error) setError(null);
                  }}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'newsletter-error' : undefined}
                />
                <button type="submit" className="btn btn--gold">
                  Subscribe
                </button>
              </div>
              {error && (
                <p className="newsletter__error" id="newsletter-error" role="alert">
                  {error}
                </p>
              )}
              <p className="newsletter__fine">
                By subscribing you agree to our privacy policy. Unsubscribe at any time.
              </p>
            </form>
          )}
        </Reveal>

        <Reveal className="newsletter__visual" delay={120}>
          <img
            src={img('cat-gifts')}
            alt="AURELIA gift box tied with ivory ribbon beside a jewelry pouch"
            loading="lazy"
          />
        </Reveal>
      </div>
    </section>
  );
}
