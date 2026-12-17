import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Coffee,
  Eye,
  EyeOff,
  Info,
  LogOut,
  ShoppingBag,
} from 'lucide-react';
import {
  BREW_PREFERENCE_OPTIONS,
  DEMO_FORM_SAMPLE_INPUT,
  formatMemberSinceDate,
  loadRememberedEmail,
  PRE_SEEDED_DEMO_ACCOUNT,
  ROAST_PREFERENCE_OPTIONS,
  validateRegisterForm,
  validateSignInForm,
  type AuthMode,
  type DemoAccountRecord,
  type DemoAccountSession,
  type PreferredBrewMethod,
  type PreferredRoast,
  type RegisterFieldErrors,
  type RegisterFormValues,
  type SignInFieldErrors,
  type SignInFormValues,
} from '../data/demoAccount';
import { formatPrice, type BagItem } from '../data/shopCoffees';

/** مشخصات ورودی صفحه اختصاصی حساب کاربری نمایشی NOKAM */
interface AccountPageProps {
  currentAccount: DemoAccountRecord | null;
  currentSession: DemoAccountSession | null;
  bagItems: readonly BagItem[];
  onSignIn: (values: SignInFormValues) => {
    ok: boolean;
    errors?: SignInFieldErrors;
  };
  onRegister: (values: RegisterFormValues) => {
    ok: boolean;
    errors?: RegisterFieldErrors;
  };
  onSignOut: () => void;
  onUpdateProfile: (updates: {
    fullName: string;
    preferredRoast: PreferredRoast;
    preferredBrewMethod: PreferredBrewMethod;
    tastingNotePreference: string;
  }) => void;
  onGoHome: () => void;
  onExploreShop: () => void;
  onOpenBag: () => void;
}

/**
 * صفحه حساب کاربری نمایشی NOKAM Coffee Roasters:
 * شامل جابه‌جایی روان بین ورود (Sign In) و ساخت حساب (Create Account)،
 * اعتبارسنجی دقیق فیلدها، ذخیره در localStorage و داشبورد عضو پس از ورود.
 */
export function AccountPage({
  currentAccount,
  currentSession,
  bagItems,
  onSignIn,
  onRegister,
  onSignOut,
  onUpdateProfile,
  onGoHome,
  onExploreShop,
  onOpenBag,
}: AccountPageProps) {
  const [authMode, setAuthMode] = useState<AuthMode>('signin');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const signInTabRef = useRef<HTMLButtonElement | null>(null);
  const registerTabRef = useRef<HTMLButtonElement | null>(null);

  // وضعیت فرم ورود
  const [rememberedInitial] = useState(() => loadRememberedEmail());
  const [signInEmail, setSignInEmail] = useState(rememberedInitial);
  const [signInPassword, setSignInPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(Boolean(rememberedInitial));
  const [showSignInPassword, setShowSignInPassword] = useState(false);
  const [signInErrors, setSignInErrors] = useState<SignInFieldErrors>({});
  const [forgotPasswordOpen, setForgotPasswordOpen] = useState(false);

  // وضعیت فرم ثبت‌نام
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);
  const [regErrors, setRegErrors] = useState<RegisterFieldErrors>({});

  // وضعیت ویرایش پروفایل در داشبورد عضو
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [draftFullName, setDraftFullName] = useState('');
  const [draftRoast, setDraftRoast] = useState<PreferredRoast>('Medium Roast');
  const [draftBrewMethod, setDraftBrewMethod] =
    useState<PreferredBrewMethod>('Pour-Over');
  const [draftTastingNote, setDraftTastingNote] = useState('');
  const [profileSaveFeedback, setProfileSaveFeedback] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const bagCount = bagItems.reduce((sum, item) => sum + item.quantity, 0);
  const bagSubtotal = bagItems.reduce(
    (sum, item) => sum + item.weightOption.price * item.quantity,
    0
  );

  useEffect(() => {
    if (currentAccount) {
      setDraftFullName(currentAccount.fullName);
      setDraftRoast(currentAccount.preferredRoast);
      setDraftBrewMethod(currentAccount.preferredBrewMethod);
      setDraftTastingNote(currentAccount.tastingNotePreference);
      setIsEditingProfile(false);
      setProfileError(null);
    }
  }, [currentAccount]);

  const switchAuthMode = (nextMode: AuthMode) => {
    if (nextMode === authMode) {
      return;
    }
    setAuthMode(nextMode);
    setStatusNotice(null);
    setSignInErrors({});
    setRegErrors({});
    setForgotPasswordOpen(false);
  };

  const handleAuthTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    currentTab: AuthMode
  ) => {
    let nextTab: AuthMode | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      nextTab = currentTab === 'signin' ? 'register' : 'signin';
    } else if (event.key === 'Home') {
      nextTab = 'signin';
    } else if (event.key === 'End') {
      nextTab = 'register';
    }

    if (!nextTab) {
      return;
    }

    event.preventDefault();
    if (nextTab !== authMode) {
      switchAuthMode(nextTab);
    }
    const targetRef = nextTab === 'signin' ? signInTabRef : registerTabRef;
    targetRef.current?.focus();
  };

  const handleSignInSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatusNotice(null);

    const payload: SignInFormValues = {
      email: signInEmail,
      password: signInPassword,
      rememberMe,
    };

    const clientErrors = validateSignInForm(payload);
    if (Object.keys(clientErrors).length > 0) {
      setSignInErrors(clientErrors);
      return;
    }

    const result = onSignIn(payload);
    if (!result.ok) {
      setSignInErrors(result.errors ?? { form: 'Unable to sign in.' });
      return;
    }

    setSignInErrors({});
    setSignInPassword('');
    setForgotPasswordOpen(false);
  };

  const handleFillDemoMember = () => {
    setAuthMode('signin');
    setSignInEmail(PRE_SEEDED_DEMO_ACCOUNT.email);
    setSignInPassword(DEMO_FORM_SAMPLE_INPUT);
    setRememberMe(true);
    setSignInErrors({});
    setStatusNotice(
      'Demo profile filled in. No real password is saved or verified — select Sign In to preview the dashboard.'
    );
  };

  const handleRegisterSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatusNotice(null);

    const payload: RegisterFormValues = {
      fullName: regName,
      email: regEmail,
      password: regPassword,
      confirmPassword: regConfirmPassword,
    };

    const clientErrors = validateRegisterForm(payload);
    if (Object.keys(clientErrors).length > 0) {
      setRegErrors(clientErrors);
      return;
    }

    const result = onRegister(payload);
    if (!result.ok) {
      setRegErrors(result.errors ?? { form: 'Unable to create account.' });
      return;
    }

    setRegErrors({});
    setRegPassword('');
    setRegConfirmPassword('');
  };

  const handleSignOutClick = () => {
    const remembered = loadRememberedEmail();
    onSignOut();
    setAuthMode('signin');
    setSignInEmail(remembered);
    setSignInPassword('');
    setRememberMe(Boolean(remembered));
    setSignInErrors({});
    setRegErrors({});
    setForgotPasswordOpen(false);
    setStatusNotice('You have signed out of this demo preview session.');
  };

  const handleSaveProfile = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (draftFullName.trim().length < 2) {
      setProfileError('Full name must be at least 2 characters.');
      return;
    }
    setProfileError(null);
    onUpdateProfile({
      fullName: draftFullName.trim(),
      preferredRoast: draftRoast,
      preferredBrewMethod: draftBrewMethod,
      tastingNotePreference:
        draftTastingNote.trim() || 'Balanced Sweetness & Clean Finish',
    });
    setIsEditingProfile(false);
    setProfileSaveFeedback(true);
    window.setTimeout(() => setProfileSaveFeedback(false), 2600);
  };

  return (
    <section
      id="account-page"
      className="nokam-account"
      aria-labelledby="nokam-account-heading"
    >
      <div className="nokam-container">
        {/* بردکرامب ظریف هم‌سبک صفحات فروشگاه و سبد خرید */}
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
                  Account
                </span>
              </li>
            </ol>
          </nav>
        </div>

        {/* نمای داشبورد عضو پس از ورود یا ثبت‌نام موفق */}
        {currentAccount ? (
          <div className="nokam-account__dashboard">
            <header className="nokam-account__dash-header">
              <div>
                <p className="nokam-account__eyebrow">MEMBER PROFILE</p>
                <h1
                  id="nokam-account-heading"
                  className="nokam-account__heading"
                >
                  Welcome back, {currentAccount.fullName}.
                </h1>
                <p className="nokam-account__supporting">
                  Simulated demo preview active — no real account was created,
                  no password is stored, and preferences stay locally in this
                  browser.
                </p>
              </div>

              <button
                type="button"
                className="nokam-btn nokam-btn--secondary nokam-account__signout"
                onClick={handleSignOutClick}
              >
                <LogOut size={16} strokeWidth={1.6} aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </header>

            <div className="nokam-account__dash-grid">
              <div className="nokam-account__dash-main">
                {/* کارت اطلاعات حساب */}
                <article
                  className="nokam-account__panel"
                  aria-labelledby="nokam-account-info-title"
                >
                  <div className="nokam-account__panel-head">
                    <div>
                      <p className="nokam-account__panel-kicker">DEMO PROFILE</p>
                      <h2
                        id="nokam-account-info-title"
                        className="nokam-account__panel-title"
                      >
                        Account Information
                      </h2>
                    </div>
                  </div>

                  <dl className="nokam-account__dl">
                    <div className="nokam-account__dl-row">
                      <dt className="nokam-account__dl-label">Full Name</dt>
                      <dd className="nokam-account__dl-value">
                        {currentAccount.fullName}
                      </dd>
                    </div>
                    <div className="nokam-account__dl-row">
                      <dt className="nokam-account__dl-label">Email Address</dt>
                      <dd className="nokam-account__dl-value">
                        {currentAccount.email}
                      </dd>
                    </div>
                    <div className="nokam-account__dl-row">
                      <dt className="nokam-account__dl-label">Member Since</dt>
                      <dd className="nokam-account__dl-value">
                        {formatMemberSinceDate(currentAccount.createdAt)}
                      </dd>
                    </div>
                    <div className="nokam-account__dl-row">
                      <dt className="nokam-account__dl-label">Session Mode</dt>
                      <dd className="nokam-account__dl-value">
                        Simulated browser demo (no real account)
                        {currentSession?.rememberMe
                          ? ' · Email remembered on this device'
                          : ' · Email cleared on sign out'}
                      </dd>
                    </div>
                  </dl>
                </article>

                {/* کارت جزئیات پروفایل و سلیقه قهوه با امکان ویرایش */}
                <article
                  className="nokam-account__panel"
                  aria-labelledby="nokam-profile-details-title"
                >
                  <div className="nokam-account__panel-head">
                    <div>
                      <p className="nokam-account__panel-kicker">
                        ROASTERY PREFERENCES
                      </p>
                      <h2
                        id="nokam-profile-details-title"
                        className="nokam-account__panel-title"
                      >
                        Profile Details
                      </h2>
                    </div>

                    {!isEditingProfile && (
                      <button
                        type="button"
                        className="nokam-account__text-action"
                        onClick={() => {
                          setProfileSaveFeedback(false);
                          setIsEditingProfile(true);
                        }}
                      >
                        Edit Details
                      </button>
                    )}
                  </div>

                  {profileSaveFeedback && (
                    <div
                      className="nokam-account__inline-status"
                      role="status"
                      aria-live="polite"
                    >
                      <Check size={15} strokeWidth={1.8} aria-hidden="true" />
                      <span>
                        Profile preferences saved locally in this browser.
                      </span>
                    </div>
                  )}

                  {isEditingProfile ? (
                    <form
                      className="nokam-account__form nokam-account__form--compact"
                      onSubmit={handleSaveProfile}
                      noValidate
                    >
                      <div className="nokam-account__field">
                        <label
                          htmlFor="nokam-profile-name"
                          className="nokam-account__label"
                        >
                          Full Name
                        </label>
                        <input
                          id="nokam-profile-name"
                          type="text"
                          value={draftFullName}
                          onChange={(e) => {
                            setDraftFullName(e.target.value);
                            if (profileError) setProfileError(null);
                          }}
                          className="nokam-account__input"
                          aria-invalid={Boolean(profileError)}
                        />
                        {profileError && (
                          <p className="nokam-account__error" role="alert">
                            {profileError}
                          </p>
                        )}
                      </div>

                      <div className="nokam-account__form-row">
                        <div className="nokam-account__field">
                          <label
                            htmlFor="nokam-profile-roast"
                            className="nokam-account__label"
                          >
                            Preferred Roast
                          </label>
                          <select
                            id="nokam-profile-roast"
                            value={draftRoast}
                            onChange={(e) =>
                              setDraftRoast(e.target.value as PreferredRoast)
                            }
                            className="nokam-account__select"
                          >
                            {ROAST_PREFERENCE_OPTIONS.map((option) => (
                              <option key={option} value={option}>
                                {option}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="nokam-account__field">
                          <label
                            htmlFor="nokam-profile-brew"
                            className="nokam-account__label"
                          >
                            Primary Brew Method
                          </label>
                          <select
                            id="nokam-profile-brew"
                            value={draftBrewMethod}
                            onChange={(e) =>
                              setDraftBrewMethod(
                                e.target.value as PreferredBrewMethod
                              )
                            }
                            className="nokam-account__select"
                          >
                            {BREW_PREFERENCE_OPTIONS.map((option) => (
                              <option key={option} value={option}>
                                {option}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="nokam-account__field">
                        <label
                          htmlFor="nokam-profile-notes"
                          className="nokam-account__label"
                        >
                          Preferred Cup Profile
                        </label>
                        <input
                          id="nokam-profile-notes"
                          type="text"
                          value={draftTastingNote}
                          onChange={(e) => setDraftTastingNote(e.target.value)}
                          placeholder="e.g., Bergamot, Caramel, Stone Fruit"
                          className="nokam-account__input"
                        />
                      </div>

                      <div className="nokam-account__edit-actions">
                        <button
                          type="submit"
                          className="nokam-btn nokam-btn--primary"
                        >
                          Save Preferences
                        </button>
                        <button
                          type="button"
                          className="nokam-btn nokam-btn--secondary"
                          onClick={() => {
                            setDraftFullName(currentAccount.fullName);
                            setDraftRoast(currentAccount.preferredRoast);
                            setDraftBrewMethod(
                              currentAccount.preferredBrewMethod
                            );
                            setDraftTastingNote(
                              currentAccount.tastingNotePreference
                            );
                            setProfileError(null);
                            setIsEditingProfile(false);
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <dl className="nokam-account__dl">
                      <div className="nokam-account__dl-row">
                        <dt className="nokam-account__dl-label">
                          Preferred Roast
                        </dt>
                        <dd className="nokam-account__dl-value">
                          {currentAccount.preferredRoast}
                        </dd>
                      </div>
                      <div className="nokam-account__dl-row">
                        <dt className="nokam-account__dl-label">
                          Brew Method
                        </dt>
                        <dd className="nokam-account__dl-value">
                          {currentAccount.preferredBrewMethod}
                        </dd>
                      </div>
                      <div className="nokam-account__dl-row">
                        <dt className="nokam-account__dl-label">Cup Notes</dt>
                        <dd className="nokam-account__dl-value">
                          {currentAccount.tastingNotePreference}
                        </dd>
                      </div>
                    </dl>
                  )}
                </article>
              </div>

              {/* ستون کناری: وضعیت سبد خرید و دسترسی سریع به فروشگاه */}
              <aside
                className="nokam-account__aside"
                aria-label="Roastery summary"
              >
                <div className="nokam-account__aside-card">
                  <p className="nokam-account__panel-kicker">STOREFRONT</p>
                  <h2 className="nokam-account__panel-title">Current Bag</h2>
                  <p className="nokam-account__aside-copy">
                    {bagCount > 0
                      ? `You currently have ${bagCount} ${
                          bagCount === 1 ? 'bag' : 'bags'
                        } selected (${formatPrice(bagSubtotal)}).`
                      : 'Your shopping bag is currently empty. Browse our single-origin and espresso roasts.'}
                  </p>

                  <div className="nokam-account__aside-actions">
                    <a
                      href={bagCount > 0 ? '#bag' : '#shop'}
                      className="nokam-btn nokam-btn--primary"
                      onClick={(event) => {
                        event.preventDefault();
                        if (bagCount > 0) {
                          onOpenBag();
                        } else {
                          onExploreShop();
                        }
                      }}
                    >
                      {bagCount > 0 ? (
                        <>
                          <ShoppingBag
                            size={16}
                            strokeWidth={1.6}
                            aria-hidden="true"
                          />
                          <span>View Shopping Bag</span>
                        </>
                      ) : (
                        <>
                          <Coffee
                            size={16}
                            strokeWidth={1.6}
                            aria-hidden="true"
                          />
                          <span>Explore Coffee</span>
                        </>
                      )}
                    </a>

                    {bagCount > 0 && (
                      <a
                        href="#shop"
                        className="nokam-btn nokam-btn--secondary"
                        onClick={(event) => {
                          event.preventDefault();
                          onExploreShop();
                        }}
                      >
                        Continue Shopping
                      </a>
                    )}
                  </div>
                </div>

                <div className="nokam-account__demo-note" role="note">
                  <Info size={16} strokeWidth={1.6} aria-hidden="true" />
                  <p>
                    Simulated frontend demo only. No real account is created and
                    passwords are never stored — profile details and active
                    session state stay only in your browser’s{' '}
                    <code>localStorage</code>.
                  </p>
                </div>
              </aside>
            </div>
          </div>
        ) : (
          /* نمای ورود و ایجاد حساب کاربری */
          <div className="nokam-account__auth-layout">
            {/* ستون ادیتوریال چپ */}
            <div className="nokam-account__editorial">
              <p className="nokam-account__eyebrow">SIMULATED ACCOUNT DEMO</p>
              <h1
                id="nokam-account-heading"
                className="nokam-account__heading"
              >
                {authMode === 'signin'
                  ? 'Welcome back to the roastery.'
                  : 'Create your NOKAM profile.'}
              </h1>
              <p className="nokam-account__supporting">
                {authMode === 'signin'
                  ? 'Preview the member profile with simulated sign-in — no real authentication or server account is used.'
                  : 'Set up a simulated local profile to preview roast preferences and bag continuity in your browser.'}
              </p>

              <ul className="nokam-account__highlights">
                <li className="nokam-account__highlight-item">
                  <span className="nokam-account__highlight-title">
                    Saved Roast Preferences
                  </span>
                  <span className="nokam-account__highlight-copy">
                    Store your preferred roast development, brew method, and
                    favorite tasting notes locally.
                  </span>
                </li>
                <li className="nokam-account__highlight-item">
                  <span className="nokam-account__highlight-title">
                    Simulated Frontend Preview
                  </span>
                  <span className="nokam-account__highlight-copy">
                    Authentication is simulated only — no real account is
                    created, passwords are never saved, and profile data stays
                    in browser <code>localStorage</code> with no backend.
                  </span>
                </li>
              </ul>
            </div>

            {/* کارت تعاملی ورود / ثبت‌نام در ستون راست */}
            <div className="nokam-account__card">
              <div
                className="nokam-account__tabs"
                role="tablist"
                aria-label="Account access mode"
              >
                <button
                  ref={signInTabRef}
                  type="button"
                  role="tab"
                  id="nokam-tab-signin"
                  tabIndex={authMode === 'signin' ? 0 : -1}
                  aria-selected={authMode === 'signin'}
                  aria-controls="nokam-panel-signin"
                  className={`nokam-account__tab ${
                    authMode === 'signin' ? 'nokam-account__tab--active' : ''
                  }`}
                  onClick={() => switchAuthMode('signin')}
                  onKeyDown={(event) => handleAuthTabKeyDown(event, 'signin')}
                >
                  Sign In
                </button>
                <button
                  ref={registerTabRef}
                  type="button"
                  role="tab"
                  id="nokam-tab-register"
                  tabIndex={authMode === 'register' ? 0 : -1}
                  aria-selected={authMode === 'register'}
                  aria-controls="nokam-panel-register"
                  className={`nokam-account__tab ${
                    authMode === 'register' ? 'nokam-account__tab--active' : ''
                  }`}
                  onClick={() => switchAuthMode('register')}
                  onKeyDown={(event) => handleAuthTabKeyDown(event, 'register')}
                >
                  Create Account
                </button>
              </div>

              {statusNotice && (
                <div
                  className="nokam-account__inline-status"
                  role="status"
                  aria-live="polite"
                >
                  <Info size={15} strokeWidth={1.6} aria-hidden="true" />
                  <span>{statusNotice}</span>
                </div>
              )}

              <div
                id="nokam-panel-signin"
                role="tabpanel"
                aria-labelledby="nokam-tab-signin"
                hidden={authMode !== 'signin'}
                className="nokam-account__tabpanel"
              >
                  <form
                    className="nokam-account__form"
                    onSubmit={handleSignInSubmit}
                    noValidate
                  >
                    {signInErrors.form && (
                      <div className="nokam-account__form-error" role="alert">
                        {signInErrors.form}
                      </div>
                    )}

                    <div className="nokam-account__field">
                      <label
                        htmlFor="nokam-signin-email"
                        className="nokam-account__label"
                      >
                        Email Address
                      </label>
                      <input
                        id="nokam-signin-email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={signInEmail}
                        onChange={(e) => {
                          setSignInEmail(e.target.value);
                          if (signInErrors.email || signInErrors.form) {
                            setSignInErrors((prev) => ({
                              ...prev,
                              email: undefined,
                              form: undefined,
                            }));
                          }
                        }}
                        aria-invalid={Boolean(signInErrors.email)}
                        aria-describedby={
                          signInErrors.email
                            ? 'nokam-signin-email-error'
                            : undefined
                        }
                        className="nokam-account__input"
                      />
                      {signInErrors.email && (
                        <p
                          id="nokam-signin-email-error"
                          className="nokam-account__error"
                          role="alert"
                        >
                          {signInErrors.email}
                        </p>
                      )}
                    </div>

                    <div className="nokam-account__field">
                      <label
                        htmlFor="nokam-signin-password"
                        className="nokam-account__label"
                      >
                        Password
                      </label>
                      <div className="nokam-account__password-wrap">
                        <input
                          id="nokam-signin-password"
                          type={showSignInPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          placeholder="Enter your password"
                          value={signInPassword}
                          onChange={(e) => {
                            setSignInPassword(e.target.value);
                            if (signInErrors.password || signInErrors.form) {
                              setSignInErrors((prev) => ({
                                ...prev,
                                password: undefined,
                                form: undefined,
                              }));
                            }
                          }}
                          aria-invalid={Boolean(signInErrors.password)}
                          aria-describedby={
                            signInErrors.password
                              ? 'nokam-signin-password-error'
                              : undefined
                          }
                          className="nokam-account__input nokam-account__input--password"
                        />
                        <button
                          type="button"
                          className="nokam-account__pw-toggle"
                          aria-label={
                            showSignInPassword
                              ? 'Hide password'
                              : 'Show password'
                          }
                          aria-pressed={showSignInPassword}
                          onClick={() =>
                            setShowSignInPassword((prev) => !prev)
                          }
                        >
                          {showSignInPassword ? (
                            <EyeOff
                              size={17}
                              strokeWidth={1.6}
                              aria-hidden="true"
                            />
                          ) : (
                            <Eye
                              size={17}
                              strokeWidth={1.6}
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      </div>
                      {signInErrors.password && (
                        <p
                          id="nokam-signin-password-error"
                          className="nokam-account__error"
                          role="alert"
                        >
                          {signInErrors.password}
                        </p>
                      )}
                    </div>

                    <div className="nokam-account__options-row">
                      <label className="nokam-account__checkbox-label">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="nokam-account__checkbox"
                        />
                        <span>Remember me</span>
                      </label>

                      <button
                        type="button"
                        className="nokam-account__forgot-link"
                        aria-expanded={forgotPasswordOpen}
                        onClick={() =>
                          setForgotPasswordOpen((prev) => !prev)
                        }
                      >
                        Forgot password?
                      </button>
                    </div>

                    {forgotPasswordOpen && (
                      <div className="nokam-account__help-box" role="note">
                        <p>
                          Simulated demo only — there is no authentication or
                          email recovery server, and passwords are never stored.
                          Sign in with the sample profile{' '}
                          <strong>{PRE_SEEDED_DEMO_ACCOUNT.email}</strong> using
                          any 6+ character demo password, or create a new local
                          profile.
                        </p>
                      </div>
                    )}

                    <button
                      type="submit"
                      className="nokam-btn nokam-btn--primary nokam-account__submit"
                    >
                      Sign In
                    </button>
                  </form>

                  <div className="nokam-account__demo-helper">
                    <span className="nokam-account__demo-helper-text">
                      Simulated demo only — passwords are never stored or verified:
                    </span>
                    <button
                      type="button"
                      className="nokam-account__text-action"
                      onClick={handleFillDemoMember}
                    >
                      Fill Demo Profile
                    </button>
                  </div>
                </div>
                <div
                  id="nokam-panel-register"
                  role="tabpanel"
                  aria-labelledby="nokam-tab-register"
                  hidden={authMode !== 'register'}
                  className="nokam-account__tabpanel"
                >
                  <form
                    className="nokam-account__form"
                    onSubmit={handleRegisterSubmit}
                    noValidate
                  >
                    {regErrors.form && (
                      <div className="nokam-account__form-error" role="alert">
                        {regErrors.form}
                      </div>
                    )}

                    <div className="nokam-account__field">
                      <label
                        htmlFor="nokam-reg-name"
                        className="nokam-account__label"
                      >
                        Full Name
                      </label>
                      <input
                        id="nokam-reg-name"
                        type="text"
                        autoComplete="name"
                        placeholder="Clara Vance"
                        value={regName}
                        onChange={(e) => {
                          setRegName(e.target.value);
                          if (regErrors.fullName) {
                            setRegErrors((prev) => ({
                              ...prev,
                              fullName: undefined,
                            }));
                          }
                        }}
                        aria-invalid={Boolean(regErrors.fullName)}
                        aria-describedby={
                          regErrors.fullName
                            ? 'nokam-reg-name-error'
                            : undefined
                        }
                        className="nokam-account__input"
                      />
                      {regErrors.fullName && (
                        <p
                          id="nokam-reg-name-error"
                          className="nokam-account__error"
                          role="alert"
                        >
                          {regErrors.fullName}
                        </p>
                      )}
                    </div>

                    <div className="nokam-account__field">
                      <label
                        htmlFor="nokam-reg-email"
                        className="nokam-account__label"
                      >
                        Email Address
                      </label>
                      <input
                        id="nokam-reg-email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={regEmail}
                        onChange={(e) => {
                          setRegEmail(e.target.value);
                          if (regErrors.email) {
                            setRegErrors((prev) => ({
                              ...prev,
                              email: undefined,
                            }));
                          }
                        }}
                        aria-invalid={Boolean(regErrors.email)}
                        aria-describedby={
                          regErrors.email ? 'nokam-reg-email-error' : undefined
                        }
                        className="nokam-account__input"
                      />
                      {regErrors.email && (
                        <p
                          id="nokam-reg-email-error"
                          className="nokam-account__error"
                          role="alert"
                        >
                          {regErrors.email}
                        </p>
                      )}
                    </div>

                    <div className="nokam-account__field">
                      <label
                        htmlFor="nokam-reg-password"
                        className="nokam-account__label"
                      >
                        Password
                      </label>
                      <div className="nokam-account__password-wrap">
                        <input
                          id="nokam-reg-password"
                          type={showRegPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          placeholder="Minimum 8 characters"
                          value={regPassword}
                          onChange={(e) => {
                            setRegPassword(e.target.value);
                            if (regErrors.password) {
                              setRegErrors((prev) => ({
                                ...prev,
                                password: undefined,
                              }));
                            }
                          }}
                          aria-invalid={Boolean(regErrors.password)}
                          aria-describedby={
                            regErrors.password
                              ? 'nokam-reg-password-error'
                              : undefined
                          }
                          className="nokam-account__input nokam-account__input--password"
                        />
                        <button
                          type="button"
                          className="nokam-account__pw-toggle"
                          aria-label={
                            showRegPassword ? 'Hide password' : 'Show password'
                          }
                          aria-pressed={showRegPassword}
                          onClick={() => setShowRegPassword((prev) => !prev)}
                        >
                          {showRegPassword ? (
                            <EyeOff
                              size={17}
                              strokeWidth={1.6}
                              aria-hidden="true"
                            />
                          ) : (
                            <Eye
                              size={17}
                              strokeWidth={1.6}
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      </div>
                      {regErrors.password && (
                        <p
                          id="nokam-reg-password-error"
                          className="nokam-account__error"
                          role="alert"
                        >
                          {regErrors.password}
                        </p>
                      )}
                    </div>

                    <div className="nokam-account__field">
                      <label
                        htmlFor="nokam-reg-confirm-password"
                        className="nokam-account__label"
                      >
                        Confirm Password
                      </label>
                      <div className="nokam-account__password-wrap">
                        <input
                          id="nokam-reg-confirm-password"
                          type={showRegConfirm ? 'text' : 'password'}
                          autoComplete="new-password"
                          placeholder="Re-enter your password"
                          value={regConfirmPassword}
                          onChange={(e) => {
                            setRegConfirmPassword(e.target.value);
                            if (regErrors.confirmPassword) {
                              setRegErrors((prev) => ({
                                ...prev,
                                confirmPassword: undefined,
                              }));
                            }
                          }}
                          aria-invalid={Boolean(regErrors.confirmPassword)}
                          aria-describedby={
                            regErrors.confirmPassword
                              ? 'nokam-reg-confirm-error'
                              : undefined
                          }
                          className="nokam-account__input nokam-account__input--password"
                        />
                        <button
                          type="button"
                          className="nokam-account__pw-toggle"
                          aria-label={
                            showRegConfirm
                              ? 'Hide confirm password'
                              : 'Show confirm password'
                          }
                          aria-pressed={showRegConfirm}
                          onClick={() => setShowRegConfirm((prev) => !prev)}
                        >
                          {showRegConfirm ? (
                            <EyeOff
                              size={17}
                              strokeWidth={1.6}
                              aria-hidden="true"
                            />
                          ) : (
                            <Eye
                              size={17}
                              strokeWidth={1.6}
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      </div>
                      {regErrors.confirmPassword && (
                        <p
                          id="nokam-reg-confirm-error"
                          className="nokam-account__error"
                          role="alert"
                        >
                          {regErrors.confirmPassword}
                        </p>
                      )}
                    </div>

                    <div className="nokam-account__help-box" role="note">
                      <p>
                        Simulated frontend preview only — no real account is
                        created, and your password is validated for form demo
                        purposes without being saved or sent to any server.
                      </p>
                    </div>

                    <button
                      type="submit"
                      className="nokam-btn nokam-btn--primary nokam-account__submit"
                    >
                      Create Account
                    </button>
                  </form>
                </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
