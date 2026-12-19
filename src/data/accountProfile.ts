/**
 * تایپ‌ها، گزینه‌های ترجیحات برشته‌کاری، اعتبارسنجی فرم‌ها و ابزارهای نگاشت خطا
 * برای حساب کاربری واقعی NOKAM Coffee Roasters (متصل به Supabase Auth و جدول profiles).
 */

export type PreferredRoast =
  | 'Light Roast'
  | 'Medium Roast'
  | 'Dark Roast'
  | 'All Roasts';

export type PreferredBrewMethod =
  | 'Pour-Over'
  | 'Espresso'
  | 'Immersion'
  | 'Moka Pot';

export type UserRole = 'customer' | 'admin';

/** ساختار ردیف جدول public.profiles در دیتابیس */
export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  preferredRoast: PreferredRoast;
  preferredBrewMethod: PreferredBrewMethod;
  tastingNotePreference: string;
  createdAt: string;
  updatedAt: string;
}

/** ستون‌های قابل ویرایش پروفایل مطابق GRANT UPDATE و Triggerهای دیتابیس */
export interface ProfileUpdateInput {
  fullName: string;
  preferredRoast: PreferredRoast;
  preferredBrewMethod: PreferredBrewMethod;
  tastingNotePreference: string;
}

export type AuthMode = 'signin' | 'register';

export interface SignInFormValues {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface RegisterFormValues {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export type SignInFieldErrors = Partial<
  Record<'email' | 'password' | 'form', string>
>;
export type RegisterFieldErrors = Partial<
  Record<'fullName' | 'email' | 'password' | 'confirmPassword' | 'form', string>
>;

export type AuthActionResult<TErrors = Record<string, string | undefined>> =
  | {
      ok: true;
      needsEmailConfirmation?: boolean;
      message?: string;
    }
  | {
      ok: false;
      errors: TErrors;
    };

/** کلید ذخیره صرفاً ایمیل یادآوری‌شده (بدون هیچ رمز عبور یا توکن) */
export const REMEMBERED_EMAIL_STORAGE_KEY = 'nokam_remembered_email_v1';

/** کلیدهای قدیمی احراز هویت نمایشی برای پاک‌سازی یک‌باره از مرورگر کاربران */
export const LEGACY_DEMO_STORAGE_KEYS = [
  'nokam_demo_accounts_v1',
  'nokam_demo_session_v1',
  'nokam_demo_remembered_email_v1',
] as const;

export const ROAST_PREFERENCE_OPTIONS: readonly PreferredRoast[] = [
  'Light Roast',
  'Medium Roast',
  'Dark Roast',
  'All Roasts',
];

export const BREW_PREFERENCE_OPTIONS: readonly PreferredBrewMethod[] = [
  'Pour-Over',
  'Espresso',
  'Immersion',
  'Moka Pot',
];

export const PROFILE_FULL_NAME_MIN = 2;
export const PROFILE_FULL_NAME_MAX = 120;
export const PROFILE_TASTING_NOTE_MIN = 2;
export const PROFILE_TASTING_NOTE_MAX = 160;
export const DEFAULT_TASTING_NOTE = 'Balanced Sweetness & Clean Finish';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateEmailFormat(email: string): string | undefined {
  const trimmed = email.trim();
  if (!trimmed) {
    return 'Please enter your email address.';
  }
  if (!EMAIL_PATTERN.test(trimmed)) {
    return 'Please enter a valid email address (for example, name@domain.com).';
  }
  return undefined;
}

export function validateSignInForm(values: SignInFormValues): SignInFieldErrors {
  const errors: SignInFieldErrors = {};

  const emailError = validateEmailFormat(values.email);
  if (emailError) {
    errors.email = emailError;
  }

  if (!values.password) {
    errors.password = 'Please enter your password.';
  } else if (values.password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }

  return errors;
}

export function validateRegisterForm(
  values: RegisterFormValues
): RegisterFieldErrors {
  const errors: RegisterFieldErrors = {};

  const trimmedName = values.fullName.trim();
  if (!trimmedName) {
    errors.fullName = 'Please enter your full name.';
  } else if (trimmedName.length < PROFILE_FULL_NAME_MIN) {
    errors.fullName = `Full name must be at least ${PROFILE_FULL_NAME_MIN} characters.`;
  } else if (trimmedName.length > PROFILE_FULL_NAME_MAX) {
    errors.fullName = `Full name must be ${PROFILE_FULL_NAME_MAX} characters or fewer.`;
  }

  const emailError = validateEmailFormat(values.email);
  if (emailError) {
    errors.email = emailError;
  }

  if (!values.password) {
    errors.password = 'Please enter a password.';
  } else if (values.password.length < 8) {
    errors.password = 'Password must be at least 8 characters long.';
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = 'Please confirm your password.';
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = 'Passwords do not match. Please check and try again.';
  }

  return errors;
}

export function validateProfileUpdate(
  input: ProfileUpdateInput
): string | undefined {
  const trimmedName = input.fullName.trim();
  if (trimmedName.length < PROFILE_FULL_NAME_MIN) {
    return `Full name must be at least ${PROFILE_FULL_NAME_MIN} characters.`;
  }
  if (trimmedName.length > PROFILE_FULL_NAME_MAX) {
    return `Full name must be ${PROFILE_FULL_NAME_MAX} characters or fewer.`;
  }

  const trimmedNotes = input.tastingNotePreference.trim();
  if (trimmedNotes.length < PROFILE_TASTING_NOTE_MIN) {
    return `Preferred cup profile must be at least ${PROFILE_TASTING_NOTE_MIN} characters.`;
  }
  if (trimmedNotes.length > PROFILE_TASTING_NOTE_MAX) {
    return `Preferred cup profile must be ${PROFILE_TASTING_NOTE_MAX} characters or fewer.`;
  }

  if (!ROAST_PREFERENCE_OPTIONS.includes(input.preferredRoast)) {
    return 'Please choose a valid roast preference.';
  }

  if (!BREW_PREFERENCE_OPTIONS.includes(input.preferredBrewMethod)) {
    return 'Please choose a valid brewing method.';
  }

  return undefined;
}

/** پاک‌سازی امن کلیدهای قدیمی دمو بدون لمس سبد خرید یا نشست واقعی Supabase */
export function clearLegacyDemoStorage(storage?: Storage): void {
  const targetStorage =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!targetStorage) {
    return;
  }
  for (const key of LEGACY_DEMO_STORAGE_KEYS) {
    try {
      targetStorage.removeItem(key);
    } catch {
      // نادیده گرفتن محدودیت ذخیره‌سازی مرورگر
    }
  }
}

export function loadRememberedEmail(storage?: Storage): string {
  const targetStorage =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!targetStorage) {
    return '';
  }
  try {
    return targetStorage.getItem(REMEMBERED_EMAIL_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveRememberedEmail(
  email: string,
  remember: boolean,
  storage?: Storage
): void {
  const targetStorage =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!targetStorage) {
    return;
  }
  try {
    if (remember && email.trim()) {
      targetStorage.setItem(REMEMBERED_EMAIL_STORAGE_KEY, normalizeEmail(email));
    } else {
      targetStorage.removeItem(REMEMBERED_EMAIL_STORAGE_KEY);
    }
  } catch {
    // نادیده گرفتن محدودیت ذخیره‌سازی مرورگر
  }
}

/** نگاشت امن خطاهای Supabase Auth به پیام‌های خوانا بدون افشای جزئیات حساس داخلی */
export function mapSupabaseAuthError(
  rawMessage: string | undefined,
  mode: AuthMode
): string {
  const message = (rawMessage ?? '').toLowerCase();

  if (!message) {
    return mode === 'signin'
      ? 'Unable to sign in right now. Please try again.'
      : 'Unable to create your account right now. Please try again.';
  }

  if (message.includes('invalid login credentials')) {
    return 'Incorrect email address or password. Please check your details and try again.';
  }

  if (message.includes('email not confirmed')) {
    return 'Please confirm your email address using the verification link we sent before signing in.';
  }

  if (
    message.includes('user already registered') ||
    message.includes('already been registered') ||
    message.includes('email exists')
  ) {
    return 'An account with this email already exists. Please sign in instead.';
  }

  if (message.includes('password should be at least')) {
    return 'Your password does not meet the minimum security length requirement.';
  }

  if (message.includes('invalid email') || message.includes('unable to validate email')) {
    return 'Please enter a valid email address.';
  }

  if (
    message.includes('rate limit') ||
    message.includes('too many requests') ||
    message.includes('security purposes')
  ) {
    return 'Too many attempts. Please wait a moment and try again.';
  }

  if (
    message.includes('failed to fetch') ||
    message.includes('network') ||
    message.includes('fetch error')
  ) {
    return 'Unable to reach the authentication service. Please check your internet connection and try again.';
  }

  if (message.includes('signup is disabled')) {
    return 'New account registration is currently disabled.';
  }

  return mode === 'signin'
    ? 'Unable to sign in. Please verify your credentials and try again.'
    : 'Unable to create your account. Please verify your details and try again.';
}

/** تبدیل ردیف خام دریافتی از جدول public.profiles به تایپ استاندارد فرانت‌اند */
export function mapProfileRowToUserProfile(row: {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: string;
  preferred_roast: string;
  preferred_brew_method: string;
  tasting_note_preference: string;
  created_at: string;
  updated_at: string;
}): UserProfile {
  const validRoast = ROAST_PREFERENCE_OPTIONS.includes(
    row.preferred_roast as PreferredRoast
  )
    ? (row.preferred_roast as PreferredRoast)
    : 'Medium Roast';

  const validBrew = BREW_PREFERENCE_OPTIONS.includes(
    row.preferred_brew_method as PreferredBrewMethod
  )
    ? (row.preferred_brew_method as PreferredBrewMethod)
    : 'Pour-Over';

  const validRole: UserRole = row.role === 'admin' ? 'admin' : 'customer';

  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    role: validRole,
    preferredRoast: validRoast,
    preferredBrewMethod: validBrew,
    tastingNotePreference: row.tasting_note_preference,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function formatMemberSinceDate(isoString: string): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return 'Recent Member';
  }
  return parsed.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}
