import { useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Info,
  Mail,
} from 'lucide-react';
import {
  CONTACT_FAQ_ITEMS,
  CONTACT_HERO_COPY,
  CONTACT_INQUIRY_CHANNELS,
  CONTACT_SUBJECT_OPTIONS,
  validateContactForm,
  type ContactFormErrors,
  type ContactFormValues,
  type ContactSubjectOption,
} from '../data/contactData';

interface ContactPageProps {
  onGoHome: () => void;
}

interface SubmittedContactPreview {
  fullName: string;
  email: string;
  subject: Exclude<ContactSubjectOption, ''>;
  message: string;
  submittedAt: string;
}

/**
 * صفحه اختصاصی تماس با ما (Contact Page) برند NOKAM Coffee Roasters:
 * شامل معرفی ادیتوریال «Get in Touch»، کانال‌های ارتباطی، فرم اعتبارسنجی‌شده با تاییدیه نمایشی
 * و بخش پرسش‌های متداول بازشونده (FAQ).
 */
export function ContactPage({ onGoHome }: ContactPageProps) {
  const [values, setValues] = useState<ContactFormValues>({
    fullName: '',
    email: '',
    subject: '',
    message: '',
  });
  const [errors, setErrors] = useState<ContactFormErrors>({});
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [submittedPreview, setSubmittedPreview] =
    useState<SubmittedContactPreview | null>(null);

  // به‌صورت پیش‌فرض اولین پرسش باز است تا تعاملی بودن فهرست FAQ کاملاً آشکار باشد
  const [openFaqIds, setOpenFaqIds] = useState<string[]>([
    CONTACT_FAQ_ITEMS[0].id,
  ]);

  const formCardRef = useRef<HTMLDivElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const messageInputRef = useRef<HTMLTextAreaElement | null>(null);

  const handleFieldChange = <K extends keyof ContactFormValues>(
    field: K,
    nextValue: ContactFormValues[K]
  ) => {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSelectInquiryChannel = (
    subjectValue: Exclude<ContactSubjectOption, ''>
  ) => {
    setSubmittedPreview(null);
    setValues((prev) => ({ ...prev, subject: subjectValue }));
    setErrors((prev) => ({ ...prev, subject: undefined }));

    window.requestAnimationFrame(() => {
      if (!values.fullName.trim()) {
        nameInputRef.current?.focus({ preventScroll: false });
      } else {
        messageInputRef.current?.focus({ preventScroll: false });
      }
    });
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setHasAttemptedSubmit(true);

    const validationErrors = validateContactForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setHasAttemptedSubmit(false);
    setSubmittedPreview({
      fullName: values.fullName.trim(),
      email: values.email.trim(),
      subject: values.subject as Exclude<ContactSubjectOption, ''>,
      message: values.message.trim(),
      submittedAt: new Date().toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    });
    setValues({
      fullName: '',
      email: '',
      subject: '',
      message: '',
    });
  };

  const handleResetAfterConfirmation = () => {
    setSubmittedPreview(null);
    setErrors({});
    setHasAttemptedSubmit(false);
    window.requestAnimationFrame(() => {
      nameInputRef.current?.focus({ preventScroll: true });
    });
  };

  const toggleFaqItem = (faqId: string) => {
    setOpenFaqIds((prev) =>
      prev.includes(faqId)
        ? prev.filter((id) => id !== faqId)
        : [...prev, faqId]
    );
  };

  const hasErrorBanner =
    hasAttemptedSubmit && Object.values(errors).some(Boolean);

  return (
    <section
      id="contact"
      className="nokam-contact"
      aria-labelledby="nokam-contact-heading"
    >
      <div className="nokam-container">
        {/* بردکرامب ظریف هم‌سبک صفحات فروشگاه، سبد خرید و حساب کاربری */}
        <div className="nokam-pdp__topbar">
          <nav className="nokam-pdp__breadcrumb" aria-label="Breadcrumb">
            <ol className="nokam-pdp__breadcrumb-list">
              <li className="nokam-pdp__breadcrumb-item">
                <a
                  href="#top"
                  className="nokam-pdp__breadcrumb-link"
                  onClick={(event) => {
                    event.preventDefault();
                    onGoHome();
                  }}
                >
                  Home
                </a>
              </li>
              <li className="nokam-pdp__breadcrumb-sep" aria-hidden="true">
                /
              </li>
              <li className="nokam-pdp__breadcrumb-item">
                <span
                  className="nokam-pdp__breadcrumb-current"
                  aria-current="page"
                >
                  Contact
                </span>
              </li>
            </ol>
          </nav>
        </div>

        {/* بخش معرفی بالای صفحه تماس */}
        <header className="nokam-contact__header">
          <p className="nokam-contact__eyebrow">{CONTACT_HERO_COPY.eyebrow}</p>
          <h1 id="nokam-contact-heading" className="nokam-contact__heading">
            {CONTACT_HERO_COPY.title}
          </h1>
          <p className="nokam-contact__supporting">
            {CONTACT_HERO_COPY.supportingText}
          </p>
        </header>

        {/* چیدمان دو ستونه دسکتاپ: ستون چپ کانال‌های ارتباطی و ستون راست فرم تماس */}
        <div className="nokam-contact__layout">
          <div className="nokam-contact__channels">
            <h2 className="nokam-contact__channels-heading">
              How We Can Help
            </h2>

            <ul className="nokam-contact__channel-list">
              {CONTACT_INQUIRY_CHANNELS.map((channel) => (
                <li key={channel.id} className="nokam-contact__channel-item">
                  <h3 className="nokam-contact__channel-title">
                    {channel.title}
                  </h3>
                  <p className="nokam-contact__channel-copy">
                    {channel.description}
                  </p>
                  <p className="nokam-contact__channel-guidance">
                    {channel.guidance}
                  </p>
                  <button
                    type="button"
                    className="nokam-contact__channel-btn"
                    onClick={() =>
                      handleSelectInquiryChannel(channel.subjectValue)
                    }
                  >
                    <span>Select {channel.subjectValue}</span>
                    <ArrowRight
                      size={14}
                      strokeWidth={1.65}
                      aria-hidden="true"
                    />
                  </button>
                </li>
              ))}
            </ul>

            <div className="nokam-contact__preview-note" role="note">
              <Info size={16} strokeWidth={1.6} aria-hidden="true" />
              <p>
                Storefront preview — direct email, phone, and mail servers are
                not connected in this frontend build. Form submissions are
                validated and previewed locally on screen.
              </p>
            </div>
          </div>

          {/* فرم تماس با اعتبارسنجی کامل و نمایش تاییدیه نمایشی */}
          <div ref={formCardRef} className="nokam-contact__card">
            {submittedPreview ? (
              <div
                className="nokam-contact__confirmation"
                role="status"
                aria-live="polite"
              >
                <div className="nokam-contact__confirmation-head">
                  <CheckCircle2
                    size={24}
                    strokeWidth={1.6}
                    className="nokam-contact__confirmation-icon"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="nokam-contact__confirmation-kicker">
                      DEMO SUBMISSION CONFIRMED · {submittedPreview.submittedAt}
                    </p>
                    <h2 className="nokam-contact__confirmation-title">
                      Thank you, {submittedPreview.fullName}.
                    </h2>
                  </div>
                </div>

                <p className="nokam-contact__confirmation-copy">
                  Your message regarding{' '}
                  <strong>{submittedPreview.subject}</strong> passed validation
                  and has been prepared in this frontend preview. Because no
                  backend mail service is connected, this message was not
                  actually sent.
                </p>

                <dl className="nokam-contact__confirmation-summary">
                  <div className="nokam-contact__confirmation-row">
                    <dt>Sender</dt>
                    <dd>
                      {submittedPreview.fullName} ({submittedPreview.email})
                    </dd>
                  </div>
                  <div className="nokam-contact__confirmation-row">
                    <dt>Subject</dt>
                    <dd>{submittedPreview.subject}</dd>
                  </div>
                  <div className="nokam-contact__confirmation-row">
                    <dt>Message</dt>
                    <dd>{submittedPreview.message}</dd>
                  </div>
                </dl>

                <button
                  type="button"
                  className="nokam-btn nokam-btn--secondary"
                  onClick={handleResetAfterConfirmation}
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <>
                <div className="nokam-contact__card-header">
                  <div className="nokam-contact__card-title-row">
                    <Mail
                      size={18}
                      strokeWidth={1.55}
                      className="nokam-contact__card-icon"
                      aria-hidden="true"
                    />
                    <h2 className="nokam-contact__card-title">
                      Send a Message
                    </h2>
                  </div>
                  <p className="nokam-contact__card-subtitle">
                    All fields marked below are validated before preview
                    submission.
                  </p>
                </div>

                <form
                  className="nokam-contact__form"
                  onSubmit={handleSubmit}
                  noValidate
                >
                  {hasErrorBanner && (
                    <div className="nokam-account__form-error" role="alert">
                      Please review the highlighted fields before submitting your
                      message.
                    </div>
                  )}

                  <div className="nokam-account__field">
                    <label
                      htmlFor="nokam-contact-name"
                      className="nokam-account__label"
                    >
                      Full Name
                    </label>
                    <input
                      ref={nameInputRef}
                      id="nokam-contact-name"
                      type="text"
                      autoComplete="name"
                      placeholder="Clara Vance"
                      value={values.fullName}
                      onChange={(e) =>
                        handleFieldChange('fullName', e.target.value)
                      }
                      aria-invalid={Boolean(errors.fullName)}
                      aria-describedby={
                        errors.fullName ? 'nokam-contact-name-error' : undefined
                      }
                      className="nokam-account__input"
                    />
                    {errors.fullName && (
                      <p
                        id="nokam-contact-name-error"
                        className="nokam-account__error"
                        role="alert"
                      >
                        {errors.fullName}
                      </p>
                    )}
                  </div>

                  <div className="nokam-account__field">
                    <label
                      htmlFor="nokam-contact-email"
                      className="nokam-account__label"
                    >
                      Email Address
                    </label>
                    <input
                      id="nokam-contact-email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={values.email}
                      onChange={(e) =>
                        handleFieldChange('email', e.target.value)
                      }
                      aria-invalid={Boolean(errors.email)}
                      aria-describedby={
                        errors.email ? 'nokam-contact-email-error' : undefined
                      }
                      className="nokam-account__input"
                    />
                    {errors.email && (
                      <p
                        id="nokam-contact-email-error"
                        className="nokam-account__error"
                        role="alert"
                      >
                        {errors.email}
                      </p>
                    )}
                  </div>

                  <div className="nokam-account__field">
                    <label
                      htmlFor="nokam-contact-subject"
                      className="nokam-account__label"
                    >
                      Subject
                    </label>
                    <select
                      id="nokam-contact-subject"
                      value={values.subject}
                      onChange={(e) =>
                        handleFieldChange(
                          'subject',
                          e.target.value as ContactSubjectOption
                        )
                      }
                      aria-invalid={Boolean(errors.subject)}
                      aria-describedby={
                        errors.subject
                          ? 'nokam-contact-subject-error'
                          : undefined
                      }
                      className="nokam-account__select"
                    >
                      <option value="">Select a subject</option>
                      {CONTACT_SUBJECT_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                    {errors.subject && (
                      <p
                        id="nokam-contact-subject-error"
                        className="nokam-account__error"
                        role="alert"
                      >
                        {errors.subject}
                      </p>
                    )}
                  </div>

                  <div className="nokam-account__field">
                    <label
                      htmlFor="nokam-contact-message"
                      className="nokam-account__label"
                    >
                      Message
                    </label>
                    <textarea
                      ref={messageInputRef}
                      id="nokam-contact-message"
                      rows={5}
                      placeholder="Tell us about your coffee question, order inquiry, or wholesale bar needs..."
                      value={values.message}
                      onChange={(e) =>
                        handleFieldChange('message', e.target.value)
                      }
                      aria-invalid={Boolean(errors.message)}
                      aria-describedby={
                        errors.message
                          ? 'nokam-contact-message-error'
                          : undefined
                      }
                      className="nokam-contact__textarea"
                    />
                    {errors.message && (
                      <p
                        id="nokam-contact-message-error"
                        className="nokam-account__error"
                        role="alert"
                      >
                        {errors.message}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    className="nokam-btn nokam-btn--primary nokam-contact__submit"
                  >
                    Submit Message
                  </button>
                </form>
              </>
            )}
          </div>
        </div>

        {/* بخش پرسش‌های متداول (FAQ) باز و بسته‌شونده */}
        <section
          className="nokam-faq"
          aria-labelledby="nokam-faq-heading"
        >
          <div className="nokam-faq__layout">
            <header className="nokam-faq__intro">
              <p className="nokam-faq__eyebrow">FREQUENTLY ASKED</p>
              <h2 id="nokam-faq-heading" className="nokam-faq__heading">
                Common Questions
              </h2>
              <p className="nokam-faq__copy">
                Answers covering roast schedule, bag weights, brewing clarity,
                shipping previews, and hospitality partnerships.
              </p>
            </header>

            <div className="nokam-faq__list">
              {CONTACT_FAQ_ITEMS.map((item) => {
                const isOpen = openFaqIds.includes(item.id);
                const panelId = `${item.id}-panel`;
                const buttonId = `${item.id}-trigger`;

                return (
                  <div
                    key={item.id}
                    className={`nokam-faq__item ${
                      isOpen ? 'nokam-faq__item--open' : ''
                    }`}
                  >
                    <h3 className="nokam-faq__question-heading">
                      <button
                        type="button"
                        id={buttonId}
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        className="nokam-faq__trigger"
                        onClick={() => toggleFaqItem(item.id)}
                      >
                        <span className="nokam-faq__question-meta">
                          <span className="nokam-faq__category">
                            {item.categoryLabel}
                          </span>
                          <span className="nokam-faq__question-text">
                            {item.question}
                          </span>
                        </span>
                        <ChevronDown
                          size={18}
                          strokeWidth={1.6}
                          className="nokam-faq__chevron"
                          aria-hidden="true"
                        />
                      </button>
                    </h3>

                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      hidden={!isOpen}
                      className="nokam-faq__panel"
                    >
                      <p className="nokam-faq__answer">{item.answer}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </section>
  );
}
