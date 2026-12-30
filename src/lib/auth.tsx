import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { sb } from './supabase';
import { pushUnlink } from './push';
import type { Profile } from './database.types';

interface AuthState {
  /** null أثناء أول فحص للجلسة، ثم true/false. */
  ready: boolean;
  session: Session | null;
  profile: Profile | null;
  signIn: (username: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

const BAD_CREDENTIALS = 'اسم المستخدم أو كلمة المرور غير صحيحة';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const sessionUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    const { data } = sb.auth.onAuthStateChange((_event, next) => {
      const nextUserId = next?.user.id ?? null;
      if (nextUserId !== sessionUserIdRef.current) setProfile(null);
      sessionUserIdRef.current = nextUserId;
      setSession(next);
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    void sb
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) setProfile(data ? { ...data, role: data.role === 'admin' ? 'admin' : 'seller' } : null);
      });
    return () => {
      cancelled = true;
    };
  }, [session]);

  // نفس آلية التطبيق الحالي (js/auth.js): اسم المستخدم ← دالة login_email
  // تعيد البريد الداخلي ← signInWithPassword. رسالة الخطأ واحدة في الحالتين
  // حتى لا يُكشف هل اسم المستخدم موجود.
  const signIn = async (username: string, password: string): Promise<string | null> => {
    const { data: email, error: lookupError } = await sb.rpc('login_email', {
      p_username: username.trim(),
    });
    if (lookupError || !email) return BAD_CREDENTIALS;
    const { error } = await sb.auth.signInWithPassword({ email, password });
    return error ? BAD_CREDENTIALS : null;
  };

  // مثل js/auth.js الحالي: فصل إشعارات الجهاز (pushUnlink) قبل signOut،
  // دون أن يمنع فشله الخروج.
  const currentProfile = session && profile?.id === session.user.id ? profile : null;

  const signOut = async (): Promise<void> => {
    try {
      await pushUnlink(currentProfile?.role === 'admin');
    } catch {
      // لا نمنع الخروج
    }
    await sb.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ ready, session, profile: currentProfile, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth خارج AuthProvider');
  return ctx;
}
