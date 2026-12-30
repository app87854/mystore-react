import { useState } from 'react';
import { useAuth } from '../lib/auth';
import { STORE_NAME } from '../lib/supabase';
import { Card } from './ui';
import { HomePage } from '../features/home-movements/HomePage';
import { MovementsPage } from '../features/home-movements/MovementsPage';
import { CustomersPage } from '../features/customers/CustomersPage';
import { InvoicesPaymentsPage } from '../features/invoices-payments/InvoicesPaymentsPage';
import { Statement } from './Statement';
import { Users } from '../pages/Users';
import { Settings } from '../pages/Settings';

// أقسام الهيكل من محاور الخطة؛ التسميات كما في التطبيق الحالي.
const SECTIONS = [
  { id: 'home', label: 'الإحصائيات' },
  { id: 'customers', label: 'العملاء' },
  { id: 'invoice', label: 'فاتورة' },
  { id: 'statement', label: 'كشف الحساب' },
  { id: 'movements', label: 'آخر الحركات' },
  { id: 'users', label: 'المستخدمون', adminOnly: true },
  { id: 'settings', label: 'الإعدادات' },
] as const;

type SectionId = (typeof SECTIONS)[number]['id'];

export function Shell() {
  const { profile, signOut } = useAuth();
  const isAdmin = profile?.role === 'admin';
  const [section, setSection] = useState<SectionId>('home');

  const sections = SECTIONS.filter((s) => !('adminOnly' in s && s.adminOnly) || isAdmin);
  const active = sections.find((s) => s.id === section) ?? sections[0];
  const activeId = active?.id ?? 'home';

  return (
    <div className="shell">
      <header className="shell-header">
        <h1>{STORE_NAME}</h1>
        <span className="who">{profile ? profile.name : ''}</span>
        <button type="button" className="btn-out" onClick={() => void signOut()}>
          خروج
        </button>
      </header>
      <main className="shell-main">
        {activeId === 'home' ? (
          <HomePage />
        ) : activeId === 'customers' ? (
          <CustomersPage />
        ) : activeId === 'invoice' ? (
          <InvoicesPaymentsPage />
        ) : activeId === 'statement' ? (
          <Statement />
        ) : activeId === 'movements' ? (
          <MovementsPage />
        ) : activeId === 'users' && isAdmin ? (
          <Users />
        ) : activeId === 'settings' ? (
          <Settings />
        ) : (
          <Card>
            <h2>{active?.label}</h2>
            <p className="hint">هذا القسم لم يُنفذ بعد؛ الأساس فقط جاهز.</p>
          </Card>
        )}
      </main>
      <nav className="bottom-nav" aria-label="الأقسام">
        {sections.map((s) => (
          <button
            key={s.id}
            type="button"
            className={s.id === activeId ? 'on' : ''}
            aria-current={s.id === activeId ? 'page' : undefined}
            onClick={() => setSection(s.id)}
          >
            {s.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
