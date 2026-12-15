/**
 * منطق احراز هویت نمایشی (Demo) سمت کلاینت برای NOKAM Coffee Roasters.
 * تمام داده‌های ثبت‌نام، ورود و ترجیحات پروفایل صرفاً در localStorage مرورگر ذخیره می‌شوند
 * و هیچ احراز هویت واقعی یا اتصال سرور وجود ندارد.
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

export interface DemoAccountRecord {
  id: string;
  fullName: string;
  email: string;
  password: string;
  createdAt: string;
  preferredRoast: PreferredRoast;
  preferredBrewMethod: PreferredBrewMethod;
  tastingNotePreference: string;
}

export interface DemoAccountSession {
  accountId: string;
  email: string;
  rememberMe: boolean;
  signedInAt: string;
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

export type SignInFieldErrors = Partial<Record<'email' | 'password' | 'form', string>>;
export type RegisterFieldErrors = Partial<
  Record<'fullName' | 'email' | 'password' | 'confirmPassword' | 'form', string>
>;

export const DEMO_ACCOUNTS_STORAGE_KEY = 'nokam_demo_accounts_v1';
export const DEMO_SESSION_STORAGE_KEY = 'nokam_demo_session_v1';
export const DEMO_REMEMBERED_EMAIL_KEY = 'nokam_demo_remembered_email_v1';

/** حساب پیش‌فرض آماده برای آزمایش سریع ورود نمایشی */
export const PRE_SEEDED_DEMO_ACCOUNT: DemoAccountRecord = {
  id: 'demo-member-nokam',
  fullName: 'Clara Vance',
  email: 'clara@nokamcoffee.com',
  password: 'NokamRoast26',
  createdAt: '2026-01-14T09:00:00.000Z',
  preferredRoast: 'Light Roast',
  preferredBrewMethod: 'Pour-Over',
  tastingNotePreference: 'Bergamot, Stone Fruit & Floral Clarity',
};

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

export function validateRegisterForm(values: RegisterFormValues): RegisterFieldErrors {
  const errors: RegisterFieldErrors = {};

  const trimmedName = values.fullName.trim();
  if (!trimmedName) {
    errors.fullName = 'Please enter your full name.';
  } else if (trimmedName.length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  }

  const emailError = validateEmailFormat(values.email);
  if (emailError) {
    errors.email = emailError;
  }

  if (!values.password) {
    errors.password = 'Please create a password.';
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

function isValidDemoAccountRecord(entry: unknown): entry is DemoAccountRecord {
  if (typeof entry !== 'object' || entry === null) {
    return false;
  }
  const candidate = entry as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.fullName === 'string' &&
    typeof candidate.email === 'string' &&
    typeof candidate.password === 'string' &&
    typeof candidate.createdAt === 'string'
  );
}

/** بارگذاری فهرست حساب‌های نمایشی از localStorage همراه با تضمین وجود حساب پیش‌فرض */
export function loadDemoAccounts(storage?: Storage): DemoAccountRecord[] {
  const targetStorage =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);

  if (!targetStorage) {
    return [PRE_SEEDED_DEMO_ACCOUNT];
  }

  try {
    const raw = targetStorage.getItem(DEMO_ACCOUNTS_STORAGE_KEY);
    if (!raw) {
      targetStorage.setItem(
        DEMO_ACCOUNTS_STORAGE_KEY,
        JSON.stringify([PRE_SEEDED_DEMO_ACCOUNT])
      );
      return [PRE_SEEDED_DEMO_ACCOUNT];
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [PRE_SEEDED_DEMO_ACCOUNT];
    }

    const valid = parsed.filter(isValidDemoAccountRecord).map((record) => ({
      ...record,
      preferredRoast: record.preferredRoast ?? 'Medium Roast',
      preferredBrewMethod: record.preferredBrewMethod ?? 'Pour-Over',
      tastingNotePreference:
        record.tastingNotePreference ?? 'Caramel, Roasted Nuts & Balanced Sweetness',
    }));

    if (valid.length === 0) {
      return [PRE_SEEDED_DEMO_ACCOUNT];
    }

    return valid;
  } catch {
    return [PRE_SEEDED_DEMO_ACCOUNT];
  }
}

export function saveDemoAccounts(
  accounts: readonly DemoAccountRecord[],
  storage?: Storage
): void {
  const targetStorage =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!targetStorage) {
    return;
  }
  try {
    targetStorage.setItem(DEMO_ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  } catch {
    // در محیط‌های محدودکننده حافظه، وضعیت داخل React state فعال می‌ماند
  }
}

export function loadRememberedEmail(storage?: Storage): string {
  const targetStorage =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!targetStorage) {
    return '';
  }
  try {
    return targetStorage.getItem(DEMO_REMEMBERED_EMAIL_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveRememberedEmail(email: string, remember: boolean, storage?: Storage): void {
  const targetStorage =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!targetStorage) {
    return;
  }
  try {
    if (remember && email.trim()) {
      targetStorage.setItem(DEMO_REMEMBERED_EMAIL_KEY, normalizeEmail(email));
    } else {
      targetStorage.removeItem(DEMO_REMEMBERED_EMAIL_KEY);
    }
  } catch {
    // نادیده گرفتن محدودیت ذخیره‌سازی
  }
}

export function loadDemoSession(
  accounts: readonly DemoAccountRecord[],
  storage?: Storage
): { account: DemoAccountRecord; session: DemoAccountSession } | null {
  const targetStorage =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!targetStorage) {
    return null;
  }

  try {
    const raw = targetStorage.getItem(DEMO_SESSION_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return null;
    }
    const candidate = parsed as Record<string, unknown>;
    if (
      typeof candidate.accountId !== 'string' ||
      typeof candidate.email !== 'string' ||
      typeof candidate.signedInAt !== 'string'
    ) {
      return null;
    }

    const matchedAccount = accounts.find(
      (account) =>
        account.id === candidate.accountId ||
        normalizeEmail(account.email) === normalizeEmail(candidate.email as string)
    );

    if (!matchedAccount) {
      return null;
    }

    return {
      account: matchedAccount,
      session: {
        accountId: matchedAccount.id,
        email: matchedAccount.email,
        rememberMe: Boolean(candidate.rememberMe),
        signedInAt: candidate.signedInAt,
      },
    };
  } catch {
    return null;
  }
}

export function saveDemoSession(session: DemoAccountSession | null, storage?: Storage): void {
  const targetStorage =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!targetStorage) {
    return;
  }
  try {
    if (!session) {
      targetStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
      return;
    }
    targetStorage.setItem(DEMO_SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // نادیده گرفتن محدودیت ذخیره‌سازی
  }
}

/** ثبت‌نام حساب نمایشی جدید در localStorage */
export function registerDemoAccount(
  values: RegisterFormValues,
  storage?: Storage
):
  | { ok: true; account: DemoAccountRecord; session: DemoAccountSession; accounts: DemoAccountRecord[] }
  | { ok: false; errors: RegisterFieldErrors } {
  const fieldErrors = validateRegisterForm(values);
  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, errors: fieldErrors };
  }

  const normalizedEmail = normalizeEmail(values.email);
  const existingAccounts = loadDemoAccounts(storage);

  if (existingAccounts.some((account) => normalizeEmail(account.email) === normalizedEmail)) {
    return {
      ok: false,
      errors: {
        email: 'An account with this email already exists in local demo storage. Please sign in instead.',
      },
    };
  }

  const newAccount: DemoAccountRecord = {
    id: `member-${Date.now()}`,
    fullName: values.fullName.trim(),
    email: normalizedEmail,
    password: values.password,
    createdAt: new Date().toISOString(),
    preferredRoast: 'Medium Roast',
    preferredBrewMethod: 'Pour-Over',
    tastingNotePreference: 'Balanced Sweetness & Clean Finish',
  };

  const nextAccounts = [...existingAccounts, newAccount];
  saveDemoAccounts(nextAccounts, storage);

  const session: DemoAccountSession = {
    accountId: newAccount.id,
    email: newAccount.email,
    rememberMe: true,
    signedInAt: new Date().toISOString(),
  };

  saveDemoSession(session, storage);
  saveRememberedEmail(newAccount.email, true, storage);

  return {
    ok: true,
    account: newAccount,
    session,
    accounts: nextAccounts,
  };
}

/** ورود نمایشی با تطبیق ایمیل و رمز عبور ذخیره‌شده در localStorage */
export function signInDemoAccount(
  values: SignInFormValues,
  storage?: Storage
):
  | { ok: true; account: DemoAccountRecord; session: DemoAccountSession }
  | { ok: false; errors: SignInFieldErrors } {
  const fieldErrors = validateSignInForm(values);
  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, errors: fieldErrors };
  }

  const normalizedEmail = normalizeEmail(values.email);
  const accounts = loadDemoAccounts(storage);
  const matched = accounts.find(
    (account) => normalizeEmail(account.email) === normalizedEmail
  );

  if (!matched || matched.password !== values.password) {
    return {
      ok: false,
      errors: {
        form: 'The email or password you entered does not match any demo account on this browser.',
      },
    };
  }

  const session: DemoAccountSession = {
    accountId: matched.id,
    email: matched.email,
    rememberMe: values.rememberMe,
    signedInAt: new Date().toISOString(),
  };

  saveDemoSession(session, storage);
  saveRememberedEmail(matched.email, values.rememberMe, storage);

  return {
    ok: true,
    account: matched,
    session,
  };
}

/** خروج از حساب نمایشی */
export function signOutDemoAccount(storage?: Storage): void {
  saveDemoSession(null, storage);
}

/** به‌روزرسانی جزئیات پروفایل و ترجیحات دم‌آوری در localStorage */
export function updateDemoAccountProfile(
  accountId: string,
  updates: Partial<
    Pick<
      DemoAccountRecord,
      'fullName' | 'preferredRoast' | 'preferredBrewMethod' | 'tastingNotePreference'
    >
  >,
  storage?: Storage
): DemoAccountRecord | null {
  const accounts = loadDemoAccounts(storage);
  let updatedRecord: DemoAccountRecord | null = null;

  const nextAccounts = accounts.map((account) => {
    if (account.id !== accountId) {
      return account;
    }
    const cleanName =
      typeof updates.fullName === 'string' && updates.fullName.trim().length >= 2
        ? updates.fullName.trim()
        : account.fullName;

    updatedRecord = {
      ...account,
      fullName: cleanName,
      preferredRoast: updates.preferredRoast ?? account.preferredRoast,
      preferredBrewMethod: updates.preferredBrewMethod ?? account.preferredBrewMethod,
      tastingNotePreference:
        typeof updates.tastingNotePreference === 'string'
          ? updates.tastingNotePreference.trim() || account.tastingNotePreference
          : account.tastingNotePreference,
    };
    return updatedRecord;
  });

  if (updatedRecord) {
    saveDemoAccounts(nextAccounts, storage);
  }

  return updatedRecord;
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
