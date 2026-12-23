import {Check, Mail, MapPin, Phone} from 'lucide-react';
import {useState} from 'react';
import {Reveal} from '../components/Reveal';

const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

type Errors = Partial<Record<'name' | 'email' | 'message', string>>;

export function ContactPage() {
  const [form, setForm] = useState({name: '', email: '', subject: 'A question about a piece', message: ''});
  const [errors, setErrors] = useState<Errors>({});
  const [sent, setSent] = useState(false);

  const update = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm((current) => ({...current, [key]: event.target.value}));
    setErrors((current) => ({...current, [key]: undefined}));
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const next: Errors = {};
    if (form.name.trim().length < 2) next.name = 'Please tell us your name.';
    if (!EMAIL.test(form.email.trim())) next.email = 'Please enter a valid email address.';
    if (form.message.trim().length < 12) next.message = 'A few more words, please — at least 12 characters.';
    setErrors(next);
    if (Object.keys(next).length === 0) setSent(true);
  };

  return (
    <>
      <section className="page-band">
        <div className="container">
          <p className="eyebrow">At your service</p>
          <h1 className="page-title">Contact Us</h1>
          <p className="page-lede">
            Questions about a piece, a resize, an engraving or a repair — write to us and a
            person from the atelier will reply within one working day.
          </p>
        </div>
      </section>

      <section className="section contact">
        <div className="container contact__grid">
          <Reveal className="contact__form-wrap">
            {sent ? (
              <div className="contact__success" role="status">
                <Check size={22} strokeWidth={1.4} />
                <h2>Thank you, {form.name.split(' ')[0]}.</h2>
                <p>
                  Your message is on its way to the atelier. We reply within one working day,
                  Monday to Saturday.
                </p>
                <button type="button" className="btn btn--outline" onClick={() => setSent(false)}>
                  Send another message
                </button>
              </div>
            ) : (
              <form className="form" onSubmit={submit} noValidate>
                <div className="form__row">
                  <label>
                    <span>Name</span>
                    <input
                      type="text"
                      value={form.name}
                      onChange={update('name')}
                      aria-invalid={Boolean(errors.name)}
                      placeholder="Your full name"
                    />
                    {errors.name && <em className="form__error">{errors.name}</em>}
                  </label>
                  <label>
                    <span>Email</span>
                    <input
                      type="email"
                      value={form.email}
                      onChange={update('email')}
                      aria-invalid={Boolean(errors.email)}
                      placeholder="you@example.com"
                    />
                    {errors.email && <em className="form__error">{errors.email}</em>}
                  </label>
                </div>

                <label>
                  <span>Subject</span>
                  <select value={form.subject} onChange={update('subject')}>
                    <option>A question about a piece</option>
                    <option>Engraving or personalisation</option>
                    <option>Repairs and resizing</option>
                    <option>An order I have placed</option>
                    <option>Press and partnerships</option>
                  </select>
                </label>

                <label>
                  <span>Message</span>
                  <textarea
                    rows={6}
                    value={form.message}
                    onChange={update('message')}
                    aria-invalid={Boolean(errors.message)}
                    placeholder="How can we help?"
                  />
                  {errors.message && <em className="form__error">{errors.message}</em>}
                </label>

                <button type="submit" className="btn btn--gold">
                  Send message
                </button>
              </form>
            )}
          </Reveal>

          <Reveal className="contact__aside" delay={100}>
            <div className="contact__card">
              <h2>The atelier</h2>
              <p>
                <MapPin size={15} strokeWidth={1.3} />
                Via dei Georgofili 12, 50122 Firenze
              </p>
              <p>
                <Phone size={15} strokeWidth={1.3} />
                +39 055 000 0000
              </p>
              <p>
                <Mail size={15} strokeWidth={1.3} />
                care@aurelia.example
              </p>
              <p className="contact__hours">Monday – Saturday, 10:00 – 19:00 CET</p>
            </div>

            <div className="contact__card" id="care">
              <h2>Customer care</h2>
              <ul>
                <li>Complimentary shipping on orders over $150, worldwide.</li>
                <li>Thirty-day returns on unworn pieces, in original packaging.</li>
                <li>Free resizing within sixty days of purchase.</li>
                <li>Hand engraving of up to twelve characters, complimentary.</li>
                <li>Lifetime cleaning and re-polishing at the atelier.</li>
              </ul>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
