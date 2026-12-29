import { useState } from 'react';
import { useAuth } from '../lib/auth';
import { STORE_NAME } from '../lib/supabase';
import { Card } from './ui';
import { HomePage } from '../features/home-movements/HomePage';
import { MovementsPage } from '../features/home-movements/MovementsPage';

// أقسام الهيكل؛ الرئيسية والحركات من محور axis/home-movements، وبقية
// الأقسام مؤقتة تُنفذ في محاورها. التسميتان كما في التطبيق الحالي.
const SECTIONS = [
  { id: 'home', label: 'الإحصائيات' },
  { id: 'customers', label: 'العملاء' },
  { id: 'movements', label: 'آخر الحركات' },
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
        {section === 'home' ? (
          <HomePage />
        ) : section === 'movements' ? (
          <MovementsPage />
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
