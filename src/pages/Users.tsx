import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../lib/auth';
import {
  adminCall,
  listUsers,
  MIN_PASSWORD,
  USERNAME_PATTERN,
} from '../lib/users';
import type { UserAdminBody, UserRow } from '../lib/users';
import type { Role } from '../lib/database.types';
import { Button, Card, TextField } from '../components/ui';

interface FormState {
  username: string;
  name: string;
  role: Role;
  password: string;
}

const EMPTY_FORM: FormState = {
  username: '',
  name: '',
  role: 'seller',
  password: '',
};

export function Users() {
  const { profile } = useAuth();
  const isAdmin = profile?.role === 'admin';

  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const formCardRef = useRef<HTMLDivElement | null>(null);

  const reload = async () => {
    setLoading(true);
    setLoadError(null);
    const result = await listUsers();
    setLoading(false);
    if (result.error) {
      setLoadError(result.error);
      return;
    }
    setUsers(result.users ?? []);
  };

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    void listUsers().then((result) => {
      if (cancelled) return;
      setLoading(false);
      if (result.error) {
        setLoadError(result.error);
        return;
      }
      setUsers(result.users ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <Card>
        <h2>المستخدمون</h2>
        <p className="hint">إدارة المستخدمين متاحة للمدير فقط.</p>
      </Card>
    );
  }

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
  };

  const startEdit = (user: UserRow) => {
    setEditingId(user.id);
    setForm({
      username: user.username ?? '',
      name: user.name,
      role: user.role === 'admin' ? 'admin' : 'seller',
      password: '',
    });
    setFormError(null);
    setNotice(null);
    formCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;

    const username = form.username.trim();
    const name = form.name.trim();
    const password = form.password;
    const isNew = !editingId;

    if (!USERNAME_PATTERN.test(username)) {
      setFormError('اسم المستخدم: حرفان على الأقل، وبدون مسافات');
      return;
    }
    if (!name) {
      setFormError('أدخل الاسم الظاهر');
      return;
    }
    if (password && password.length < MIN_PASSWORD) {
      setFormError('كلمة المرور يجب أن تكون 6 أحرف على الأقل');
      return;
    }
    if (isNew && !password) {
      setFormError('أدخل كلمة المرور');
      return;
    }

    setSaving(true);
    setFormError(null);
    setNotice(null);

    const body: UserAdminBody = {
      action: isNew ? 'create' : 'update',
      username,
      name,
      role: form.role,
      password,
    };
    if (!isNew && editingId) body.id = editingId;
    const result = await adminCall(body);
    setSaving(false);
    if (result.error) {
      setFormError(result.error);
      return;
    }
    setNotice(isNew ? 'تمت إضافة المستخدم' : 'تم تعديل المستخدم');
    setEditingId(null);
    setForm(EMPTY_FORM);
    await reload();
  };

  return (
    <div className="stack">
      <div ref={formCardRef}>
        <Card>
          <h2>{editingId ? 'تعديل مستخدم' : 'إضافة مستخدم'}</h2>
          <form className="stack" onSubmit={(event) => void submit(event)}>
            <TextField
              label="اسم المستخدم"
              autoComplete="off"
              value={form.username}
              onChange={(event) => setForm({ ...form, username: event.target.value })}
            />
            <TextField
              label="الاسم الظاهر"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
            <div className="role-tabs" role="group" aria-label="الدور">
              <button
                type="button"
                className={form.role === 'seller' ? 'on' : ''}
                aria-pressed={form.role === 'seller'}
                onClick={() => setForm({ ...form, role: 'seller' })}
              >
                بائع
              </button>
              <button
                type="button"
                className={form.role === 'admin' ? 'on' : ''}
                aria-pressed={form.role === 'admin'}
                onClick={() => setForm({ ...form, role: 'admin' })}
              >
                مدير
              </button>
            </div>
            <TextField
              label="كلمة المرور"
              type="password"
              autoComplete="new-password"
              placeholder="6 أحرف على الأقل"
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
            />
            {formError ? (
              <p className="error" role="alert">
                {formError}
              </p>
            ) : null}
            {notice ? (
              <p className="success" role="status">
                {notice}
              </p>
            ) : null}
            <Button type="submit" disabled={saving}>
              {saving ? 'جارٍ الحفظ…' : editingId ? 'حفظ التعديل' : 'إضافة المستخدم'}
            </Button>
            {editingId ? (
              <Button type="button" variant="alt" onClick={resetForm}>
                إلغاء التعديل
              </Button>
            ) : null}
          </form>
        </Card>
      </div>

      <Card>
        <h2>المستخدمون</h2>
        {loadError ? (
          <p className="error" role="alert">
            {loadError}
          </p>
        ) : null}
        {loading ? (
          <p className="hint">جارٍ التحميل…</p>
        ) : users.length ? (
          <div className="stack">
            {users.map((user) => (
              <div key={user.id} className="user-card">
                <div className="user-main">
                  <div className="user-name">{user.name || user.username}</div>
                  <div className="user-meta">
                    @{user.username ?? ''} · {user.role === 'admin' ? 'مدير' : 'بائع'}
                  </div>
                </div>
                <Button
                  type="button"
                  variant="alt"
                  className="btn-sm"
                  onClick={() => startEdit(user)}
                >
                  تعديل
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <p className="empty-note">لا يوجد مستخدمون.</p>
        )}
      </Card>
    </div>
  );
}
