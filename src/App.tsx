import { Suspense, lazy } from 'react';
import { AuthProvider, useAuth } from './lib/auth';
import { Login } from './pages/Login';
import { SkeletonRows } from './components/ui';

// الهيكل وأقسامه لا تُحمّل إلا بعد تسجيل الدخول.
const Shell = lazy(() => import('./components/Shell').then((m) => ({ default: m.Shell })));

// حارس الدخول: غير المسجل لا يرى الهيكل، كما في التطبيق الحالي.
function Gate() {
  const { ready, session } = useAuth();
  if (!ready) return <div className="login-wrap"><div className="card" style={{ width: '100%', maxWidth: 380 }}><SkeletonRows rows={2} /></div></div>;
  return session ? (
    <Suspense fallback={<div className="login-wrap"><div className="card" style={{ width: '100%', maxWidth: 380 }}><SkeletonRows rows={2} /></div></div>}>
      <Shell />
    </Suspense>
  ) : (
    <Login />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}
