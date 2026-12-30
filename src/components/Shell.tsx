import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '../lib/auth';
import { STORE_NAME } from '../lib/supabase';
import { Card, SkeletonRows } from './ui';

// تحميل كسول لكل قسم: الهاتف يحمّل عند الفتح الهيكل وقسمه الأول فقط،
// وبقية الأقسام (ومنها مولّد صور الكشف الثقيل) تأتي عند فتحها.
const HomePage = lazy(() =>
  import('../features/home-movements/HomePage').then((m) => ({ default: m.HomePage })),
);
const MovementsPage = lazy(() =>
  import('../features/home-movements/MovementsPage').then((m) => ({ default: m.MovementsPage })),
);
const CustomersPage = lazy(() =>
  import('../features/customers/CustomersPage').then((m) => ({ default: m.CustomersPage })),
);
const InvoicesPaymentsPage = lazy(() =>
  import('../features/invoices-payments/InvoicesPaymentsPage').then((m) => ({
    default: m.InvoicesPaymentsPage,
  })),
);
const Statement = lazy(() => import('./Statement').then((m) => ({ default: m.Statement })));
const CustomerProfile = lazy(() =>
  import('./CustomerProfile').then((m) => ({ default: m.CustomerProfile })),
);
const Users = lazy(() => import('../pages/Users').then((m) => ({ default: m.Users })));
const Settings = lazy(() => import('../pages/Settings').then((m) => ({ default: m.Settings })));

// الشريط السفلي بنفس نسق النسخة الحية حرفيًا: خمسة أزرار بهذا الترتيب
// والأسماء وأيقونات SVG نفسها، والمستخدمون للمدير فقط.
const BOTTOM_SECTIONS = [
  {
    id: 'home',
    label: 'الإحصائيات',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 20v-8M12 20V5M19 20v-5" />
      </svg>
    ),
  },
  {
    id: 'movements',
    label: 'آخر الحركات',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 6h16M4 12h16M4 18h10" />
        <circle cx="18" cy="18" r="3" />
      </svg>
    ),
  },
  {
    id: 'invoice',
    label: 'فاتورة',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
        <path d="M14 3v5h5M12 11v6M9 14h6" />
      </svg>
    ),
  },
  {
    id: 'customers',
    label: 'العملاء',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" />
        <circle cx="17" cy="9" r="2.5" />
        <path d="M17.5 14.2c2.4.3 4 2.1 4 4.8" />
      </svg>
    ),
  },
  {
    id: 'users',
    label: 'المستخدمون',
    adminOnly: true,
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
        <circle cx="16" cy="7" r="2.5" />
        <circle cx="8" cy="17" r="2.5" />
      </svg>
    ),
  },
] as const;

// قسما كشف الحساب والإعدادات خارج الشريط السفلي، في قائمة الترويسة،
// حتى يبقى الأسفل خمسة كما الحي ولا يزحم.
const MENU_SECTIONS = [
  { id: 'statement', label: 'كشف الحساب' },
  { id: 'settings', label: 'الإعدادات' },
] as const;

type SectionId =
  | (typeof BOTTOM_SECTIONS)[number]['id']
  | (typeof MENU_SECTIONS)[number]['id'];

export function Shell() {
  const { profile, signOut } = useAuth();
  const isAdmin = profile?.role === 'admin';
  const [section, setSection] = useState<SectionId>('home');
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileCustomerId, setProfileCustomerId] = useState<string | null>(null);

  const bottomSections = BOTTOM_SECTIONS.filter(
    (s) => !('adminOnly' in s && s.adminOnly) || isAdmin,
  );
  const allSections: readonly { id: SectionId; label: string }[] = [
    ...BOTTOM_SECTIONS,
    ...MENU_SECTIONS,
  ];
  const active = allSections.find((s) => s.id === section) ?? allSections[0];
  const activeId: SectionId =
    section === 'users' && !isAdmin ? 'home' : (active?.id ?? 'home');
  const menuActive = MENU_SECTIONS.some((s) => s.id === activeId);

  const profileRef = useRef<string | null>(null);
  profileRef.current = profileCustomerId;
  const ignorePop = useRef(false);

  // زر رجوع الهاتف كما الأصل: فتح ملف العميل يضيف مدخل سجل، والرجوع يغلقه.
  useEffect(() => {
    const onPop = () => {
      if (ignorePop.current) {
        ignorePop.current = false;
        return;
      }
      if (profileRef.current) setProfileCustomerId(null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const consumeProfileHistory = () => {
    const state = history.state as { screen?: string } | null;
    if (state?.screen === 'customer') {
      ignorePop.current = true;
      history.back();
    }
  };
  const go = (id: SectionId) => {
    if (profileRef.current) consumeProfileHistory();
    setSection(id);
    setProfileCustomerId(null);
    setMenuOpen(false);
  };
  const openCustomer = (customerId: string) => {
    if (profileRef.current) history.replaceState({ screen: 'customer', customerId }, '');
    else history.pushState({ screen: 'customer', customerId }, '');
    setProfileCustomerId(customerId);
    setMenuOpen(false);
  };
  const leaveCustomer = () => {
    if ((history.state as { screen?: string } | null)?.screen === 'customer') history.back();
    else setProfileCustomerId(null);
  };

  let page: ReactNode;
  if (profileCustomerId) page = <CustomerProfile customerId={profileCustomerId} onBack={leaveCustomer} />;
  else if (activeId === 'home') page = <HomePage onOpenCustomer={openCustomer} />;
  else if (activeId === 'customers') page = <CustomersPage onOpenCustomer={openCustomer} />;
  else if (activeId === 'invoice') page = <InvoicesPaymentsPage />;
  else if (activeId === 'statement') page = <Statement />;
  else if (activeId === 'movements') page = <MovementsPage onOpenMovement={(m) => { if (m.cid) openCustomer(m.cid); }} />;
  else if (activeId === 'users' && isAdmin) page = <Users />;
  else if (activeId === 'settings') page = <Settings />;
  else
    page = (
      <Card>
        <h2>{active?.label}</h2>
        <p className="hint">هذا القسم لم يُنفذ بعد؛ الأساس فقط جاهز.</p>
      </Card>
    );

  return (
    <div className="shell">
      <header className="shell-header">
        <h1>{STORE_NAME}</h1>
        <span className="who">{profile ? profile.name : ''}</span>
        <div className="header-menu">
          <button
            type="button"
            className={`btn-out${menuActive ? ' on' : ''}`}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            المزيد
          </button>
          {menuOpen ? (
            <div className="header-menu-list" role="menu">
              {MENU_SECTIONS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="menuitem"
                  className={s.id === activeId ? 'on' : ''}
                  aria-current={s.id === activeId ? 'page' : undefined}
                  onClick={() => go(s.id)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <button type="button" className="btn-out" onClick={() => void signOut()}>
          خروج
        </button>
      </header>
      <main className="shell-main">
        <Suspense fallback={<SkeletonRows />}><div className="page-enter" key={profileCustomerId ?? activeId}>{page}</div></Suspense>
      </main>
      <nav className="bottom-nav" aria-label="الأقسام">
        {bottomSections.map((s) => (
          <button
            key={s.id}
            type="button"
            className={s.id === activeId ? 'on' : ''}
            aria-current={s.id === activeId ? 'page' : undefined}
            onClick={() => go(s.id)}
          >
            <span className="ico">{s.icon}</span>
            {s.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
