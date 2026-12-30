// مكونات محور الرئيسية والحركات: الدائرة المقسمة، بطاقة الحركة، تقويم
// نطاق التاريخ، منتقي العميل بالبحث، وحالات التحميل والفراغ والخطأ.

import { useEffect, useRef, useState } from 'react';
import { dt, fmt } from './format';
import type { CustomerBalance, DebtSlice, Movement } from './logic';

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="جارٍ التحميل">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="hm-skel" />
      ))}
    </div>
  );
}

export function EmptyState({ children }: { children: string }) {
  return <div className="hm-empty">{children}</div>;
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="hm-error" role="alert">
      <p>تعذّر التحميل. تحقق من الإنترنت ثم أعد المحاولة.</p>
      <button type="button" className="btn alt" onClick={onRetry}>
        إعادة المحاولة
      </button>
    </div>
  );
}

/* ---- الدائرة المقسمة لتوزيع الدين ---- */

export function DebtDonut({
  slices,
  total,
  debtorsCount,
}: {
  slices: DebtSlice[];
  total: number;
  debtorsCount: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? active;
  const current = shown != null ? slices[shown] : undefined;

  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  const segments = slices.map((it, i) => {
    const len = (it.share / 100) * circumference;
    const seg = (
      <circle
        key={i}
        className={`hm-debt-seg${shown === i ? ' active' : ''}`}
        cx="50"
        cy="50"
        r={radius}
        stroke={it.color}
        strokeDasharray={`${len.toFixed(3)} ${circumference.toFixed(3)}`}
        strokeDashoffset={(-offset).toFixed(3)}
        tabIndex={0}
        role="button"
        aria-label={`${it.name}: ${fmt(it.value)}، ${it.share.toFixed(1)}٪`}
        onClick={() => setActive(active === i ? null : i)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setActive(active === i ? null : i);
          }
        }}
        onMouseEnter={() => setHover(i)}
        onMouseLeave={() => setHover(null)}
        onFocus={() => setHover(i)}
        onBlur={() => setHover(null)}
      />
    );
    offset += len;
    return seg;
  });

  return (
    <div className={`hm-debt-content${shown != null ? ' has-active' : ''}`}>
      <div className="hm-debt-visual">
        <div className="hm-debt-donut" role="group" aria-label={`رسم دائري يوضح توزيع الديون على ${debtorsCount} عميلاً`}>
          <svg viewBox="0 0 100 100">{segments}</svg>
          <div className="hm-debt-hole">
            <span>{current ? current.name : 'إجمالي الديون المستحقة'}</span>
            <strong>{fmt(current ? current.value : total)}</strong>
            <small>{current ? `${current.share.toFixed(1)}٪` : ''}</small>
          </div>
        </div>
      </div>
      <div className="hm-debt-legend" aria-label="تفاصيل ديون العملاء">
        {slices.map((it, i) => (
          <button
            key={i}
            type="button"
            className={`hm-debt-legend-row${shown === i ? ' active' : ''}`}
            title={it.name}
            onClick={() => setActive(active === i ? null : i)}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
          >
            <span className="hm-debt-dot" style={{ background: it.color }} />
            <span className="hm-debt-name">{it.name}</span>
            <span className="hm-debt-share">{it.share.toFixed(1)}٪</span>
            <strong className="hm-debt-value">{fmt(it.value)}</strong>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---- بطاقة حركة واحدة ---- */

export function MovementCard({
  movement: r,
  onOpen,
}: {
  movement: Movement;
  onOpen?: ((m: Movement) => void) | undefined;
}) {
  const positive = r.k === 'pay' || r.k === 'settlement';
  const sign = positive ? '− ' : r.k === 'void' ? '' : '+ ';
  const body = (
    <>
      <div className="hm-tx-head">
        <span className="hm-tx-customer">{r.who || '—'}</span>
        <span className="hm-tx-amount">
          {sign}
          {fmt(r.amt)}
        </span>
      </div>
      <div className="hm-tx-details">
        <span className="hm-tx-description">
          {r.title}
          {r.edited ? <span className="hm-tag">{r.src === 'pay' ? 'معدل' : 'معدلة'}</span> : null}
        </span>
        <span className="hm-tx-date">{dt(r.d)}</span>
      </div>
      {r.by || r.totalDebt != null ? (
        <div className="hm-tx-seller">
          <span>{r.by ? `البائع: ${r.by}` : ''}</span>
          {r.totalDebt != null ? <span className="hm-tx-total">الدين الكلي: {fmt(r.totalDebt)}</span> : null}
        </div>
      ) : null}
    </>
  );
  const cls = `hm-tx ${r.k}${r.edited ? ' edited' : ''}`;
  // الفتح (تفاصيل فاتورة/تسديد) من محور آخر؛ بلا معالج تبقى البطاقة عرضًا فقط.
  return onOpen ? (
    <button type="button" className={cls} onClick={() => onOpen(r)}>
      {body}
    </button>
  ) : (
    <article className={cls}>{body}</article>
  );
}

/* ---- منتقي العميل بالبحث ---- */

export function CustomerPicker({
  balances,
  value,
  onChange,
}: {
  balances: CustomerBalance[];
  value: string;
  onChange: (customerId: string) => void;
}) {
  const selected = balances.find((c) => c.id === value);
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setText(selected ? selected.name : '');
  }, [selected]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent): void => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [open]);

  // بحث العميل كما customerMatchesSearch في الحي: تطبيع الأرقام العربية
  // والفارسية و#، والمطابقة بالاسم أو ببداية رقم العميل.
  const normalize = (v: string): string =>
    v
      .trim()
      .toLocaleLowerCase('ar')
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
      .replace(/^#\s*/, '')
      .trim();
  const q = normalize(text);
  const list = [{ id: '', name: 'كل العملاء', customer_no: null }, ...balances].filter(
    (c) =>
      !q ||
      normalize(c.name).includes(q) ||
      (c.customer_no != null && String(c.customer_no).startsWith(q)) ||
      c.id === value,
  );

  return (
    <div className="hm-picker" ref={boxRef}>
      <label htmlFor="hm-feed-customer-search">العميل</label>
      <input
        id="hm-feed-customer-search"
        type="search"
        placeholder="كل العملاء، ابحث بالاسم أو الرقم"
        autoComplete="off"
        value={text}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
        }}
      />
      {open ? (
        <div className="hm-picker-options" role="listbox" aria-label="العملاء">
          {list.length ? (
            list.map((c) => (
              <button
                key={c.id || 'all'}
                type="button"
                role="option"
                aria-selected={c.id === value}
                className={c.id === value ? 'on' : ''}
                onClick={() => {
                  onChange(c.id);
                  setOpen(false);
                }}
              >
                {c.name}
              </button>
            ))
          ) : (
            <div className="hm-empty">لا عميل بهذا الاسم.</div>
          )}
        </div>
      ) : null}
    </div>
  );
}

/* ---- تقويم نطاق التاريخ ---- */

const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

function isoOf(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function DateRangePicker({
  dateFrom,
  dateTo,
  onChange,
  onReset,
}: {
  dateFrom: string;
  dateTo: string;
  onChange: (from: string, to: string) => void;
  onReset: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState<string | null>(null);
  const [view, setView] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d;
  });
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent): void => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [open]);

  const y = view.getFullYear();
  const m = view.getMonth();
  const firstDay = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const label = dateFrom && dateTo ? `${dateFrom} إلى ${dateTo}` : dateFrom ? dateFrom : 'اختر نطاق التاريخ';

  const pick = (iso: string): void => {
    if (!start) {
      setStart(iso);
      onChange(iso, '');
    } else {
      const [a, c] = [start, iso].sort();
      setStart(null);
      setOpen(false);
      onChange(a ?? iso, c ?? iso);
    }
  };

  return (
    <div className="hm-date-range" ref={boxRef}>
      <button type="button" className="btn alt hm-range-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        {label}
      </button>
      {dateFrom ? (
        <button
          type="button"
          className="btn alt"
          onClick={() => {
            setStart(null);
            setOpen(false);
            onReset();
          }}
        >
          إعادة تعيين التاريخ
        </button>
      ) : null}
      {open ? (
        <div className="hm-range-cal">
          <div className="hm-cal-head">
            <button
              type="button"
              aria-label="الشهر السابق"
              onClick={() => setView(new Date(y, m - 1, 1))}
            >
              ›
            </button>
            <h3>{view.toLocaleDateString('ar', { month: 'long', year: 'numeric' })}</h3>
            <button type="button" aria-label="الشهر التالي" onClick={() => setView(new Date(y, m + 1, 1))}>
              ‹
            </button>
          </div>
          <div className="hm-cal-grid hm-cal-weekdays" aria-hidden="true">
            {WEEKDAYS.map((d) => (
              <span key={d}>{d.slice(0, 3)}</span>
            ))}
          </div>
          <div className="hm-cal-grid">
            {Array.from({ length: firstDay }, (_, i) => (
              <span key={`blank-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const iso = isoOf(y, m, i + 1);
              const sel = iso === dateFrom || iso === dateTo;
              const inRange = Boolean(dateFrom && dateTo && iso > dateFrom && iso < dateTo);
              return (
                <button
                  key={iso}
                  type="button"
                  className={sel ? 'sel' : inRange ? 'in' : ''}
                  aria-label={iso}
                  aria-pressed={sel}
                  onClick={() => pick(iso)}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          <p className="hint">{start ? 'اختر تاريخ النهاية' : 'اختر تاريخ البداية ثم النهاية'}</p>
        </div>
      ) : null}
    </div>
  );
}
