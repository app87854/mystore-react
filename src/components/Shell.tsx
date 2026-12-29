import { useState } from 'react';
import { useAuth } from '../lib/auth';
import { STORE_NAME } from '../lib/supabase';
import { Card } from './ui';
import { CustomersPage } from '../features/customers/CustomersPage';
import { InvoicesPaymentsPage } from '../features/invoices-payments/InvoicesPaymentsPage';

// أقسام الهيكل المؤقتة؛ محتواها يُنفذ في محاور الخطة بعد الأساس.
const SECTIONS = [
  { id: 'home', label: 'الرئيسية' },
  { id: 'customers', label: 'العملاء' },
  { id: 'invoice', label: 'فاتورة' },
  { id: 'movements', label: 'الحركات' },
  { id: 'settings', label: 'الإعدادات' },
] as const;

type SectionId = (typeof SECTIONS)[number]['id'];

export function Shell() {
  const { profile, signOut } = useAuth();
  const [section, setSection] = useState<SectionId>('home');
  const active = SECTIONS.find((s) => s.id === section);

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
        {section === 'customers' ? (
          <CustomersPage />
        ) : section === 'invoice' ? (
          <InvoicesPaymentsPage />
        ) : (
          <Card>
            <h2>{active?.label}</h2>
            <p className="hint">هذا القسم لم يُنفذ بعد؛ الأساس فقط جاهز.</p>
          </Card>
        )}
      </main>
      <nav className="bottom-nav" aria-label="الأقسام">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={s.id === section ? 'on' : ''}
            aria-current={s.id === section ? 'page' : undefined}
            onClick={() => setSection(s.id)}
          >
            {s.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
