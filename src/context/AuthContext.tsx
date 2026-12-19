import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import {
  clearLegacyDemoStorage,
  mapProfileRowToUserProfile,
  mapSupabaseAuthError,
  normalizeEmail,
  saveRememberedEmail,
  validateProfileUpdate,
  validateRegisterForm,
  validateSignInForm,
  type AuthActionResult,
  type ProfileUpdateInput,
  type RegisterFieldErrors,
  type RegisterFormValues,
  type SignInFieldErrors,
  type SignInFormValues,
  type UserProfile,
} from '../data/accountProfile';
import {
  isSupabaseConfigured,
  supabase,
  supabaseConfigError,
} from '../lib/supabaseClient';

const PROFILE_SELECT_COLUMNS =
  'id, full_name, email, phone, role, preferred_roast, preferred_brew_method, tasting_note_preference, created_at, updated_at';

interface ProfileRow {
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
}

export interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  isConfigured: boolean;
  configError: string | null;
  isInitializing: boolean;
  isProfileLoading: boolean;
  profileError: string | null;
  signIn: (
    values: SignInFormValues
  ) => Promise<AuthActionResult<SignInFieldErrors>>;
  signUp: (
    values: RegisterFormValues
  ) => Promise<AuthActionResult<RegisterFieldErrors>>;
  signOut: () => Promise<{ ok: boolean; error?: string }>;
  updateProfile: (
    input: ProfileUpdateInput
  ) => Promise<{ ok: true; profile: UserProfile } | { ok: false; error: string }>;
  refreshProfile: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * فراهم‌کننده متمرکز وضعیت احراز هویت Supabase و همگام‌سازی پروفایل کاربر در کل اپلیکیشن.
 * تمام درخواست‌های خواندن/نوشتن جدول profiles بیرون از کالبک همگام onAuthStateChange انجام می‌شوند.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isSessionLoading, setIsSessionLoading] = useState<boolean>(
    isSupabaseConfigured
  );
  const [isProfileLoading, setIsProfileLoading] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileReloadTick, setProfileReloadTick] = useState<number>(0);

  // پاک‌سازی یک‌باره کلیدهای قدیمی دمو و بازیابی نشست پایدار Supabase
  useEffect(() => {
    clearLegacyDemoStorage();

    const client = supabase;
    if (!client) {
      setIsSessionLoading(false);
      return;
    }

    let isMounted = true;

    const initializeSession = async () => {
      try {
        const { data, error } = await client.auth.getSession();
        if (!isMounted) {
          return;
        }
        if (error) {
          setSession(null);
          setUser(null);
        } else {
          setSession(data.session ?? null);
          setUser(data.session?.user ?? null);
        }
      } catch {
        if (isMounted) {
          setSession(null);
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setIsSessionLoading(false);
        }
      }
    };

    void initializeSession();

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (!isMounted) {
        return;
      }
      setSession(nextSession ?? null);
      setUser(nextSession?.user ?? null);
      if (!nextSession?.user) {
        setProfile(null);
        setProfileError(null);
        setIsProfileLoading(false);
      }
      setIsSessionLoading(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // دریافت ردیف پروفایل کاربر جاری از public.profiles در افکت مستقل (جلوگیری از Deadlock قفل داخلی Auth)
  useEffect(() => {
    const userId = user?.id ?? null;

    const client = supabase;
    if (!client || !userId) {
      setProfile(null);
      setProfileError(null);
      setIsProfileLoading(false);
      return;
    }

    let isCancelled = false;
    setIsProfileLoading(true);
    setProfileError(null);

    const loadProfile = async () => {
      try {
        const { data, error } = await client
          .from('profiles')
          .select(PROFILE_SELECT_COLUMNS)
          .eq('id', userId)
          .single();

        if (isCancelled) {
          return;
        }

        if (error || !data) {
          setProfile(null);
          setProfileError(
            'Unable to load your member profile right now. Please try again.'
          );
          return;
        }

        setProfile(mapProfileRowToUserProfile(data as ProfileRow));
        setProfileError(null);
      } catch {
        if (!isCancelled) {
          setProfile(null);
          setProfileError(
            'Unable to reach your member profile. Please check your connection and retry.'
          );
        }
      } finally {
        if (!isCancelled) {
          setIsProfileLoading(false);
        }
      }
    };

    void loadProfile();

    return () => {
      isCancelled = true;
    };
  }, [user?.id, profileReloadTick]);

  const refreshProfile = useCallback(() => {
    if (user?.id) {
      setProfileReloadTick((tick) => tick + 1);
    }
  }, [user?.id]);

  const signIn = useCallback(
    async (
      values: SignInFormValues
    ): Promise<AuthActionResult<SignInFieldErrors>> => {
      const clientErrors = validateSignInForm(values);
      if (Object.keys(clientErrors).length > 0) {
        return { ok: false, errors: clientErrors };
      }

      if (!supabase) {
        return {
          ok: false,
          errors: {
            form:
              supabaseConfigError ??
              'Authentication service is currently unavailable.',
          },
        };
      }

      const normalizedEmail = normalizeEmail(values.email);

      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password: values.password,
        });

        if (error) {
          return {
            ok: false,
            errors: {
              form: mapSupabaseAuthError(error.message, 'signin'),
            },
          };
        }

        if (!data.session || !data.user) {
          return {
            ok: false,
            errors: {
              form: 'Unable to start a session right now. Please try again.',
            },
          };
        }

        // Remember me فقط ایمیل را ذخیره می‌کند؛ نشست همیشه توسط کلاینت استاندارد Supabase پایدار می‌ماند
        saveRememberedEmail(normalizedEmail, values.rememberMe);
        setSession(data.session);
        setUser(data.user);
        return { ok: true };
      } catch (err) {
        const message = err instanceof Error ? err.message : undefined;
        return {
          ok: false,
          errors: {
            form: mapSupabaseAuthError(message, 'signin'),
          },
        };
      }
    },
    []
  );

  const signUp = useCallback(
    async (
      values: RegisterFormValues
    ): Promise<AuthActionResult<RegisterFieldErrors>> => {
      const clientErrors = validateRegisterForm(values);
      if (Object.keys(clientErrors).length > 0) {
        return { ok: false, errors: clientErrors };
      }

      if (!supabase) {
        return {
          ok: false,
          errors: {
            form:
              supabaseConfigError ??
              'Authentication service is currently unavailable.',
          },
        };
      }

      const normalizedEmail = normalizeEmail(values.email);
      const trimmedName = values.fullName.trim();

      try {
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password: values.password,
          options: {
            data: {
              // فقط full_name ارسال می‌شود؛ نقش کاربر همیشه در handle_new_user برابر customer ثبت می‌گردد
              full_name: trimmedName,
            },
          },
        });

        if (error) {
          return {
            ok: false,
            errors: {
              form: mapSupabaseAuthError(error.message, 'register'),
            },
          };
        }

        // در Supabase اگر حساب تکراری باشد ممکن است آرایه identities خالی بازگردانده شود
        if (
          data.user &&
          Array.isArray(data.user.identities) &&
          data.user.identities.length === 0
        ) {
          return {
            ok: false,
            errors: {
              email:
                'An account with this email already exists. Please sign in instead.',
            },
          };
        }

        if (data.session && data.user) {
          setSession(data.session);
          setUser(data.user);
          return { ok: true, needsEmailConfirmation: false };
        }

        return {
          ok: true,
          needsEmailConfirmation: true,
          message:
            'Account created. Please check your inbox and confirm your email address before signing in.',
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : undefined;
        return {
          ok: false,
          errors: {
            form: mapSupabaseAuthError(message, 'register'),
          },
        };
      }
    },
    []
  );

  const signOut = useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
  }> => {
    if (!supabase) {
      setSession(null);
      setUser(null);
      setProfile(null);
      setProfileError(null);
      return { ok: true };
    }

    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        return {
          ok: false,
          error: 'Unable to sign out right now. Please try again.',
        };
      }
      setSession(null);
      setUser(null);
      setProfile(null);
      setProfileError(null);
      return { ok: true };
    } catch {
      return {
        ok: false,
        error:
          'Unable to reach the authentication service. Please check your connection and try again.',
      };
    }
  }, []);

  const updateProfile = useCallback(
    async (
      input: ProfileUpdateInput
    ): Promise<
      { ok: true; profile: UserProfile } | { ok: false; error: string }
    > => {
      const validationError = validateProfileUpdate(input);
      if (validationError) {
        return { ok: false, error: validationError };
      }

      if (!supabase || !user) {
        return {
          ok: false,
          error: 'You must be signed in to update your profile.',
        };
      }

      // ارسال صرفاً ستون‌های مجاز مطابق GRANT UPDATE جدول public.profiles
      const payload = {
        full_name: input.fullName.trim(),
        preferred_roast: input.preferredRoast,
        preferred_brew_method: input.preferredBrewMethod,
        tasting_note_preference: input.tastingNotePreference.trim(),
      };

      try {
        const { data, error } = await supabase
          .from('profiles')
          .update(payload)
          .eq('id', user.id)
          .select(PROFILE_SELECT_COLUMNS)
          .single();

        if (error || !data) {
          return {
            ok: false,
            error:
              'Unable to save your profile preferences right now. Please try again.',
          };
        }

        const updatedProfile = mapProfileRowToUserProfile(data as ProfileRow);
        setProfile(updatedProfile);
        setProfileError(null);
        return { ok: true, profile: updatedProfile };
      } catch {
        return {
          ok: false,
          error:
            'Unable to reach the server to save your preferences. Please check your connection and try again.',
        };
      }
    },
    [user]
  );

  const isInitializing =
    isSessionLoading ||
    (Boolean(user) && !profile && isProfileLoading && !profileError);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user,
      profile,
      isConfigured: isSupabaseConfigured,
      configError: supabaseConfigError,
      isInitializing,
      isProfileLoading,
      profileError,
      signIn,
      signUp,
      signOut,
      updateProfile,
      refreshProfile,
    }),
    [
      session,
      user,
      profile,
      isInitializing,
      isProfileLoading,
      profileError,
      signIn,
      signUp,
      signOut,
      updateProfile,
      refreshProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}
