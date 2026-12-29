import { AuthProvider, useAuth } from './lib/auth';
import { Login } from './pages/Login';
import { Shell } from './components/Shell';

// حارس الدخول: غير المسجل لا يرى الهيكل، كما في التطبيق الحالي.
function Gate() {
  const { ready, session } = useAuth();
  if (!ready) return <div className="login-wrap"><p className="hint">جارٍ التحميل…</p></div>;
  return session ? <Shell /> : <Login />;
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}
