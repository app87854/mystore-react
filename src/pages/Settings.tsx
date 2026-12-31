import { useAuth } from '../lib/auth';
import { Card } from '../components/ui';
import { PushSettings } from '../components/PushSettings';
import { ThemePicker } from '../components/ThemePicker';

export function Settings() {
  const { profile } = useAuth();
  const isAdmin = profile?.role === 'admin';

  return (
    <div className="stack">
      <ThemePicker />
      {isAdmin ? (
        <PushSettings />
      ) : (
        <Card>
          <h2>الإعدادات</h2>
          <p className="hint">إعدادات الإشعارات متاحة للمدير فقط.</p>
        </Card>
      )}
    </div>
  );
}
