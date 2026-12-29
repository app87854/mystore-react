import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../lib/auth';
import { STORE_NAME } from '../lib/supabase';
import { Button, Card, TextField } from '../components/ui';

export function Login() {
  const { signIn } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!username.trim() || !password) {
      setError('أدخل اسم المستخدم وكلمة المرور');
      return;
    }
    setBusy(true);
    setError(null);
    const err = await signIn(username, password);
    setBusy(false);
    if (err) setError(err);
    // عند النجاح يتبدل العرض تلقائيًا عبر onAuthStateChange في AuthProvider.
  };

  return (
    <div className="login-wrap">
      <Card>
        <h1 className="login-title">{STORE_NAME}</h1>
        <h2 className="login-subtitle">تسجيل الدخول</h2>
        <form onSubmit={submit} className="stack">
          <TextField
            label="اسم المستخدم"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
          <TextField
            label="كلمة المرور"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error ? (
            <p className="error" role="alert">
              {error}
            </p>
          ) : null}
          <Button type="submit" disabled={busy} className="btn-block">
            {busy ? 'جارٍ الدخول…' : 'دخول'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
