import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { ApiError, AUTH_TOKEN_KEY, AuthUser, get, LoginResult, post } from '@/services/api';
import { signInWithGoogle } from '@/services/firebase';

function useAuthState() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const expirou = () => { localStorage.removeItem(AUTH_TOKEN_KEY); setUser(null); setError('Sua sessão expirou. Entre novamente.'); };
    window.addEventListener('sessao-expirada', expirou);
    if (localStorage.getItem(AUTH_TOKEN_KEY)) {
      get<AuthUser>('/auth/me').then(setUser)
        .catch((e: ApiError) => { if (e.status !== 401) setError(e.message); })
        .finally(() => setLoading(false));
    } else setLoading(false);
    return () => window.removeEventListener('sessao-expirada', expirou);
  }, []);

  async function entrar(login: () => Promise<LoginResult>) {
    setError(''); setPending(false);
    try {
      const r = await login();
      if ('pending' in r) { setPending(true); return; }
      localStorage.setItem(AUTH_TOKEN_KEY, r.token);
      setUser(r.user);
    } catch (e) { setError((e as Error).message); }
  }

  return {
    user, loading, pending, error,
    loginPassword: (username: string, password: string) => entrar(() => post('/auth/login', { username, password })),
    loginGoogle: () => entrar(async () => post('/auth/firebase', { idToken: await signInWithGoogle() })),
    logout: () => { localStorage.removeItem(AUTH_TOKEN_KEY); setUser(null); },
    pode: (p: string) => user?.role === 'ADMIN' || !!user?.permissions.includes(p),
  };
}

const Ctx = createContext<ReturnType<typeof useAuthState> | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) { return <Ctx.Provider value={useAuthState()}>{children}</Ctx.Provider>; }
export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de <AuthProvider>');
  return ctx;
}
