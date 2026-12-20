import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Coffee,
  Eye,
  EyeOff,
  Info,
  LogOut,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  BREW_PREFERENCE_OPTIONS,
  DEFAULT_TASTING_NOTE,
  formatMemberSinceDate,
  loadRememberedEmail,
  PROFILE_FULL_NAME_MAX,
  PROFILE_TASTING_NOTE_MAX,
  ROAST_PREFERENCE_OPTIONS,
  validateProfileUpdate,
  validateRegisterForm,
  validateSignInForm,
  type AuthMode,
  type PreferredBrewMethod,
  type PreferredRoast,
  type RegisterFieldErrors,
  type RegisterFormValues,
  type SignInFieldErrors,
  type SignInFormValues,
} from '../data/accountProfile';
import { formatPrice, type BagItem } from '../data/shopCoffees';
import {
  fetchUserOrders,
  formatOrderDate,
  formatOrderStatusLabel,
  type OrderRecord,
} from '../lib/orderApi';

/** مشخصات ورودی صفحه اختصاصی حساب کاربری NOKAM */
interface AccountPageProps {
  bagItems: readonly BagItem[];
  onGoHome: () => void;
  onExploreShop: () => void;
  onOpenBag: () => void;
  onOpenAdmin?: () => void;
}

/**
 * صفحه حساب کاربری واقعی NOKAM Coffee Roasters (متصل به Supabase Auth):
 * شامل ورود، ثبت‌نام، تأیید ایمیل، نشست پایدار، مدیریت خطای دریافت پروفایل
 * و ویرایش ستون‌های مجاز پروفایل در جدول public.profiles.
 */
export function AccountPage({
  bagItems,
  onGoHome,
  onExploreShop,
  onOpenBag,
  onOpenAdmin,
}: AccountPageProps) {
  const {
    user,
    profile,
    isConfigured,
    configError,
    isInitializing,
    isProfileLoading,
    profileError,
    signIn,
    signUp,
    signOut,
    updateProfile,
    refreshProfile,
  } = useAuth();

  const [authMode, setAuthMode] = useState<AuthMode>('signin');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const signInTabRef = useRef<HTMLButtonElement | null>(null);
  const registerTabRef = useRef<HTMLButtonElement | null>(null);

  // وضعیت فرم ورود (Remember me فقط ایمیل را به‌خاطر می‌سپارد)
  const [rememberedInitial] = useState(() => loadRememberedEmail());
  const [signInEmail, setSignInEmail] = useState(rememberedInitial);
  const [signInPassword, setSignInPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(Boolean(rememberedInitial));
  const [showSignInPassword, setShowSignInPassword] = useState(false);
  const [signInErrors, setSignInErrors] = useState<SignInFieldErrors>({});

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
  const [profileFormError, setProfileFormError] = useState<string | null>(null);

  // وضعیت تاریخچه سفارش‌های عضو
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [isOrdersLoading, setIsOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [ordersReloadTick, setOrdersReloadTick] = useState(0);

  const bagCount = bagItems.reduce((sum, item) => sum + item.quantity, 0);
  const bagSubtotal = bagItems.reduce(
    (sum, item) => sum + item.weightOption.price * item.quantity,
    0
  );

  useEffect(() => {
    if (profile) {
      setDraftFullName(profile.fullName);
      setDraftRoast(profile.preferredRoast);
      setDraftBrewMethod(profile.preferredBrewMethod);
      setDraftTastingNote(profile.tastingNotePreference);
      setIsEditingProfile(false);
      setProfileFormError(null);
      setSignOutError(null);
    }
  }, [profile]);

  useEffect(() => {
    if (!user?.id || !isConfigured) {
      setOrders([]);
      setOrdersError(null);
      setIsOrdersLoading(false);
      return;
    }

    let isCancelled = false;
    setIsOrdersLoading(true);
    setOrdersError(null);

    const loadOrders = async () => {
      const result = await fetchUserOrders(user.id);
      if (isCancelled) {
        return;
      }
      if (!result.ok) {
        setOrdersError(result.error);
      } else {
        setOrders(result.orders);
      }
      setIsOrdersLoading(false);
    };

    void loadOrders();

    return () => {
      isCancelled = true;
    };
  }, [user?.id, isConfigured, ordersReloadTick]);

  const switchAuthMode = (nextMode: AuthMode) => {
    if (nextMode === authMode) {
      return;
    }
    setAuthMode(nextMode);
    setStatusNotice(null);
    setSignInErrors({});
    setRegErrors({});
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

  const handleSignInSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    if (isSigningIn) {
      return;
    }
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

    setIsSigningIn(true);
    setSignInErrors({});
    try {
      const result = await signIn(payload);
      if (!result.ok) {
        setSignInErrors(result.errors);
        return;
      }

      setSignInErrors({});
      setSignInPassword('');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleRegisterSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    if (isRegistering) {
      return;
    }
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

    setIsRegistering(true);
    setRegErrors({});
    try {
      const result = await signUp(payload);
      if (!result.ok) {
        setRegErrors(result.errors);
        return;
      }

      setRegErrors({});
      setRegPassword('');
      setRegConfirmPassword('');

      if (result.needsEmailConfirmation) {
        setRegName('');
        setSignInEmail(payload.email.trim().toLowerCase());
        setAuthMode('signin');
        setStatusNotice(
          result.message ??
            'Account created. Please verify your email address before signing in.'
        );
      }
    } finally {
      setIsRegistering(false);
    }
  };

  const handleSignOutClick = async () => {
    if (isSigningOut) {
      return;
    }
    setIsSigningOut(true);
    setSignOutError(null);
    try {
      const result = await signOut();
      if (!result.ok) {
        setSignOutError(
          result.error ?? 'Unable to sign out right now. Please try again.'
        );
        return;
      }
      const remembered = loadRememberedEmail();
      setAuthMode('signin');
      setSignInEmail(remembered);
      setSignInPassword('');
      setRememberMe(Boolean(remembered));
      setSignInErrors({});
      setRegErrors({});
      setStatusNotice('You have been signed out.');
    } finally {
      setIsSigningOut(false);
    }
  };

  const handleSaveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSavingProfile) {
      return;
    }

    const input = {
      fullName: draftFullName.trim(),
      preferredRoast: draftRoast,
      preferredBrewMethod: draftBrewMethod,
      tastingNotePreference: draftTastingNote.trim() || DEFAULT_TASTING_NOTE,
    };

    const validationError = validateProfileUpdate(input);
    if (validationError) {
      setProfileFormError(validationError);
      return;
    }

    setIsSavingProfile(true);
    setProfileFormError(null);
    setProfileSaveFeedback(false);
    try {
      const result = await updateProfile(input);
      if (!result.ok) {
        setProfileFormError(result.error);
        return;
      }
      setIsEditingProfile(false);
      setProfileSaveFeedback(true);
      window.setTimeout(() => setProfileSaveFeedback(false), 3000);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const renderBreadcrumb = () => (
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
            <span className="nokam-pdp__breadcrumb-current" aria-current="page">
              Account
            </span>
          </li>
        </ol>
      </nav>
    </div>
  );

  return (
    <section
      id="account-page"
      className="nokam-account"
      aria-labelledby="nokam-account-heading"
    >
      <div className="nokam-container">
        {renderBreadcrumb()}

        {/* حالت بارگذاری اولیه نشست و پروفایل */}
        {isInitializing ? (
          <div className="nokam-account__loading" role="status" aria-live="polite">
            <p className="nokam-account__eyebrow">MEMBER ACCOUNT</p>
            <h1 id="nokam-account-heading" className="nokam-account__heading">
              Checking your session...
            </h1>
            <p className="nokam-account__supporting">
              Restoring your NOKAM Coffee Roasters account securely.
            </p>
          </div>
        ) : user && profile ? (
          /* نمای داشبورد عضو پس از ورود موفق */
          <div className="nokam-account__dashboard">
            <header className="nokam-account__dash-header">
              <div>
                <p className="nokam-account__eyebrow">MEMBER PROFILE</p>
                <h1
                  id="nokam-account-heading"
                  className="nokam-account__heading"
                >
                  Welcome back, {profile.fullName}.
                </h1>
                <p className="nokam-account__supporting">
                  Your account details and roasting preferences are synced with
                  your NOKAM member profile.
                </p>
              </div>

              <button
                type="button"
                className="nokam-btn nokam-btn--secondary nokam-account__signout"
                disabled={isSigningOut}
                onClick={() => void handleSignOutClick()}
              >
                <LogOut size={16} strokeWidth={1.6} aria-hidden="true" />
                <span>{isSigningOut ? 'Signing Out...' : 'Sign Out'}</span>
              </button>
            </header>

            {signOutError && (
              <div
                className="nokam-account__form-error nokam-account__dash-alert"
                role="alert"
              >
                {signOutError}
              </div>
            )}

            <div className="nokam-account__dash-grid">
              <div className="nokam-account__dash-main">
                {/* کارت اطلاعات حساب */}
                <article
                  className="nokam-account__panel"
                  aria-labelledby="nokam-account-info-title"
                >
                  <div className="nokam-account__panel-head">
                    <div>
                      <p className="nokam-account__panel-kicker">
                        AUTHENTICATED ACCOUNT
                      </p>
                      <h2
                        id="nokam-account-info-title"
                        className="nokam-account__panel-title"
                      >
                        Account Information
                      </h2>
                    </div>

                    {profile.role === 'admin' && onOpenAdmin && (
                      <a
                        href="#admin"
                        className="nokam-account__text-action"
                        onClick={(event) => {
                          event.preventDefault();
                          onOpenAdmin();
                        }}
                      >
                        Admin Dashboard
                      </a>
                    )}
                  </div>

                  <dl className="nokam-account__dl">
                    <div className="nokam-account__dl-row">
                      <dt className="nokam-account__dl-label">Full Name</dt>
                      <dd className="nokam-account__dl-value">
                        {profile.fullName}
                      </dd>
                    </div>
                    <div className="nokam-account__dl-row">
                      <dt className="nokam-account__dl-label">Email Address</dt>
                      <dd className="nokam-account__dl-value">
                        {profile.email}
                      </dd>
                    </div>
                    <div className="nokam-account__dl-row">
                      <dt className="nokam-account__dl-label">Member Since</dt>
                      <dd className="nokam-account__dl-value">
                        {formatMemberSinceDate(profile.createdAt)}
                      </dd>
                    </div>
                    <div className="nokam-account__dl-row">
                      <dt className="nokam-account__dl-label">Account Role</dt>
                      <dd className="nokam-account__dl-value">
                        {profile.role === 'admin' ? 'Administrator' : 'Member'}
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
                          setProfileFormError(null);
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
                      <span>Profile preferences saved to your account.</span>
                    </div>
                  )}

                  {isEditingProfile ? (
                    <form
                      className="nokam-account__form nokam-account__form--compact"
                      onSubmit={(event) => void handleSaveProfile(event)}
                      noValidate
                    >
                      {profileFormError && (
                        <div className="nokam-account__form-error" role="alert">
                          {profileFormError}
                        </div>
                      )}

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
                          maxLength={PROFILE_FULL_NAME_MAX}
                          value={draftFullName}
                          disabled={isSavingProfile}
                          onChange={(e) => {
                            setDraftFullName(e.target.value);
                            if (profileFormError) setProfileFormError(null);
                          }}
                          className="nokam-account__input"
                          aria-invalid={Boolean(profileFormError)}
                        />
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
                            disabled={isSavingProfile}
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
                            disabled={isSavingProfile}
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
                          maxLength={PROFILE_TASTING_NOTE_MAX}
                          value={draftTastingNote}
                          disabled={isSavingProfile}
                          onChange={(e) => {
                            setDraftTastingNote(e.target.value);
                            if (profileFormError) setProfileFormError(null);
                          }}
                          placeholder="e.g., Bergamot, Caramel, Stone Fruit"
                          className="nokam-account__input"
                        />
                      </div>

                      <div className="nokam-account__edit-actions">
                        <button
                          type="submit"
                          className="nokam-btn nokam-btn--primary"
                          disabled={isSavingProfile}
                        >
                          {isSavingProfile ? 'Saving...' : 'Save Preferences'}
                        </button>
                        <button
                          type="button"
                          className="nokam-btn nokam-btn--secondary"
                          disabled={isSavingProfile}
                          onClick={() => {
                            setDraftFullName(profile.fullName);
                            setDraftRoast(profile.preferredRoast);
                            setDraftBrewMethod(profile.preferredBrewMethod);
                            setDraftTastingNote(profile.tastingNotePreference);
                            setProfileFormError(null);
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
                          {profile.preferredRoast}
                        </dd>
                      </div>
                      <div className="nokam-account__dl-row">
                        <dt className="nokam-account__dl-label">
                          Brew Method
                        </dt>
                        <dd className="nokam-account__dl-value">
                          {profile.preferredBrewMethod}
                        </dd>
                      </div>
                      <div className="nokam-account__dl-row">
                        <dt className="nokam-account__dl-label">Cup Notes</dt>
                        <dd className="nokam-account__dl-value">
                          {profile.tastingNotePreference}
                        </dd>
                      </div>
                    </dl>
                  )}
                </article>

                {/* کارت تاریخچه سفارش‌های کاربر */}
                <article
                  className="nokam-account__panel"
                  aria-labelledby="nokam-order-history-title"
                >
                  <div className="nokam-account__panel-head">
                    <div>
                      <p className="nokam-account__panel-kicker">
                        PURCHASE HISTORY
                      </p>
                      <h2
                        id="nokam-order-history-title"
                        className="nokam-account__panel-title"
                      >
                        Order History
                      </h2>
                    </div>

                    <button
                      type="button"
                      className="nokam-account__text-action"
                      disabled={isOrdersLoading}
                      onClick={() => setOrdersReloadTick((tick) => tick + 1)}
                    >
                      {isOrdersLoading ? 'Refreshing...' : 'Refresh'}
                    </button>
                  </div>

                  {isOrdersLoading && orders.length === 0 ? (
                    <p
                      className="nokam-account__aside-copy"
                      role="status"
                      aria-live="polite"
                    >
                      Loading your orders...
                    </p>
                  ) : ordersError ? (
                    <div className="nokam-account__form-error" role="alert">
                      <AlertCircle
                        size={16}
                        strokeWidth={1.6}
                        aria-hidden="true"
                        className="nokam-account__inline-icon"
                      />
                      <span>{ordersError}</span>
                    </div>
                  ) : orders.length === 0 ? (
                    <div className="nokam-orders-empty">
                      <p className="nokam-account__aside-copy">
                        You have not placed any orders yet.
                      </p>
                      <button
                        type="button"
                        className="nokam-account__text-action"
                        onClick={onExploreShop}
                      >
                        Explore Coffee
                      </button>
                    </div>
                  ) : (
                    <ul className="nokam-order-list">
                      {orders.map((order) => (
                        <li key={order.id} className="nokam-order-card">
                          <div className="nokam-order-card__head">
                            <div>
                              <p className="nokam-order-card__number">
                                {order.orderNumber}
                              </p>
                              <p className="nokam-order-card__date">
                                {formatOrderDate(order.createdAt)} ·{' '}
                                {order.shippingCity}, {order.shippingProvince}
                              </p>
                            </div>
                            <div className="nokam-order-card__meta">
                              <span className="nokam-order-status">
                                {formatOrderStatusLabel(order.status)}
                              </span>
                              <span className="nokam-order-card__total">
                                {formatPrice(order.total)}
                              </span>
                            </div>
                          </div>

                          <ul className="nokam-order-card__items">
                            {order.items.map((item) => (
                              <li key={item.id} className="nokam-order-card__item">
                                <span>
                                  {item.productName} ({item.weight}) ×{' '}
                                  {item.quantity}
                                </span>
                                <span>{formatPrice(item.totalPrice)}</span>
                              </li>
                            ))}
                          </ul>

                          <div className="nokam-order-card__totals">
                            <span>
                              Subtotal: {formatPrice(order.subtotal)}
                            </span>
                            <span>
                              Shipping:{' '}
                              {order.shippingCost === 0
                                ? 'Free'
                                : formatPrice(order.shippingCost)}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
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
                  <ShieldCheck size={16} strokeWidth={1.6} aria-hidden="true" />
                  <p>
                    Signed in securely. Your email address and account role are
                    managed server-side and cannot be changed from this form.
                  </p>
                </div>
              </aside>
            </div>
          </div>
        ) : user && !profile ? (
          /* وضعیت احراز هویت موفق ولی شکست یا بارگذاری در دریافت ردیف profiles */
          <div className="nokam-account__panel nokam-account__profile-fallback">
            <p className="nokam-account__panel-kicker">MEMBER PROFILE</p>
            <h1 id="nokam-account-heading" className="nokam-account__heading">
              {isProfileLoading
                ? 'Loading your profile...'
                : 'Profile unavailable'}
            </h1>
            <p className="nokam-account__supporting">
              {isProfileLoading
                ? 'Fetching your member details from your NOKAM account.'
                : profileError ??
                  'You are signed in, but we could not load your profile details.'}
            </p>
            {signOutError && (
              <div
                className="nokam-account__form-error nokam-account__dash-alert"
                role="alert"
              >
                {signOutError}
              </div>
            )}
            <div className="nokam-account__edit-actions">
              <button
                type="button"
                className="nokam-btn nokam-btn--primary"
                disabled={isProfileLoading}
                onClick={refreshProfile}
              >
                <RefreshCw size={16} strokeWidth={1.6} aria-hidden="true" />
                <span>{isProfileLoading ? 'Retrying...' : 'Retry'}</span>
              </button>
              <button
                type="button"
                className="nokam-btn nokam-btn--secondary"
                disabled={isSigningOut}
                onClick={() => void handleSignOutClick()}
              >
                <LogOut size={16} strokeWidth={1.6} aria-hidden="true" />
                <span>{isSigningOut ? 'Signing Out...' : 'Sign Out'}</span>
              </button>
            </div>
          </div>
        ) : (
          /* نمای ورود و ایجاد حساب کاربری */
          <div className="nokam-account__auth-layout">
            {/* ستون ادیتوریال چپ */}
            <div className="nokam-account__editorial">
              <p className="nokam-account__eyebrow">MEMBER ACCOUNT</p>
              <h1
                id="nokam-account-heading"
                className="nokam-account__heading"
              >
                {authMode === 'signin'
                  ? 'Welcome back to the roastery.'
                  : 'Create your NOKAM account.'}
              </h1>
              <p className="nokam-account__supporting">
                {authMode === 'signin'
                  ? 'Sign in with your email and password to view your profile and saved roasting preferences.'
                  : 'Register with your email address to keep your preferred roast level, brew method, and tasting profile synced.'}
              </p>

              <ul className="nokam-account__highlights">
                <li className="nokam-account__highlight-item">
                  <span className="nokam-account__highlight-title">
                    Saved Roast Preferences
                  </span>
                  <span className="nokam-account__highlight-copy">
                    Keep your preferred roast development, brew method, and
                    favorite tasting notes stored with your account.
                  </span>
                </li>
                <li className="nokam-account__highlight-item">
                  <span className="nokam-account__highlight-title">
                    Persistent Secure Sessions
                  </span>
                  <span className="nokam-account__highlight-copy">
                    Authentication is managed with encrypted sessions. Your
                    password is never stored in browser storage.
                  </span>
                </li>
              </ul>
            </div>

            {/* کارت تعاملی ورود / ثبت‌نام در ستون راست */}
            <div className="nokam-account__card">
              {!isConfigured && (
                <div
                  className="nokam-account__form-error nokam-account__dash-alert"
                  role="alert"
                >
                  <AlertCircle
                    size={16}
                    strokeWidth={1.6}
                    aria-hidden="true"
                    className="nokam-account__inline-icon"
                  />
                  <span>
                    {configError ??
                      'Authentication is currently unavailable because environment variables are missing.'}
                  </span>
                </div>
              )}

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
                  disabled={isSigningIn || isRegistering}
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
                  disabled={isSigningIn || isRegistering}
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
                  onSubmit={(event) => void handleSignInSubmit(event)}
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
                      disabled={isSigningIn || !isConfigured}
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
                        disabled={isSigningIn || !isConfigured}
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
                        disabled={isSigningIn || !isConfigured}
                        aria-label={
                          showSignInPassword ? 'Hide password' : 'Show password'
                        }
                        aria-pressed={showSignInPassword}
                        onClick={() => setShowSignInPassword((prev) => !prev)}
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
                        disabled={isSigningIn || !isConfigured}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="nokam-account__checkbox"
                      />
                      <span>Remember my email</span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    className="nokam-btn nokam-btn--primary nokam-account__submit"
                    disabled={isSigningIn || !isConfigured}
                  >
                    {isSigningIn ? 'Signing In...' : 'Sign In'}
                  </button>
                </form>

                <div className="nokam-account__demo-helper">
                  <span className="nokam-account__demo-helper-text">
                    Password recovery is not enabled in this phase.
                  </span>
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
                  onSubmit={(event) => void handleRegisterSubmit(event)}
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
                      maxLength={PROFILE_FULL_NAME_MAX}
                      placeholder="Clara Vance"
                      value={regName}
                      disabled={isRegistering || !isConfigured}
                      onChange={(e) => {
                        setRegName(e.target.value);
                        if (regErrors.fullName || regErrors.form) {
                          setRegErrors((prev) => ({
                            ...prev,
                            fullName: undefined,
                            form: undefined,
                          }));
                        }
                      }}
                      aria-invalid={Boolean(regErrors.fullName)}
                      aria-describedby={
                        regErrors.fullName ? 'nokam-reg-name-error' : undefined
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
                      disabled={isRegistering || !isConfigured}
                      onChange={(e) => {
                        setRegEmail(e.target.value);
                        if (regErrors.email || regErrors.form) {
                          setRegErrors((prev) => ({
                            ...prev,
                            email: undefined,
                            form: undefined,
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
                        disabled={isRegistering || !isConfigured}
                        onChange={(e) => {
                          setRegPassword(e.target.value);
                          if (regErrors.password || regErrors.form) {
                            setRegErrors((prev) => ({
                              ...prev,
                              password: undefined,
                              form: undefined,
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
                        disabled={isRegistering || !isConfigured}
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
                        disabled={isRegistering || !isConfigured}
                        onChange={(e) => {
                          setRegConfirmPassword(e.target.value);
                          if (regErrors.confirmPassword || regErrors.form) {
                            setRegErrors((prev) => ({
                              ...prev,
                              confirmPassword: undefined,
                              form: undefined,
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
                        disabled={isRegistering || !isConfigured}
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
                      If email confirmation is enabled on your account, you will
                      receive a verification link before your first sign-in.
                    </p>
                  </div>

                  <button
                    type="submit"
                    className="nokam-btn nokam-btn--primary nokam-account__submit"
                    disabled={isRegistering || !isConfigured}
                  >
                    {isRegistering ? 'Creating Account...' : 'Create Account'}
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
