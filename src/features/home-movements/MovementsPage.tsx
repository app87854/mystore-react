// أحدث الحركات والفلاتر (القسم 8 من الخطة): بحث العميل، النوع، تبويبات
// الفترة، نطاق التاريخ بالتقويم، والملخص و«عرض المزيد» بدفعات 50،
// بسلوك شاشة الحركات في التطبيق الحالي نفسه.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchMovements, subscribeLive, withRetry } from './api';
import type { MovementsData } from './api';
import { CustomerPicker, DateRangePicker, EmptyState, ErrorState, LoadingSkeleton, MovementCard } from './components';
import { EMPTY_FILTER, buildMovements, isTodayMode, shownMovements } from './logic';
import type { FeedFilter, Movement, MovementTypeFilter } from './logic';
import './home-movements.css';

const PERIODS = [
  { days: 0, label: 'الكل' },
  { days: 1, label: 'اليوم' },
  { days: 7, label: 'أسبوع' },
  { days: 30, label: 'شهر' },
] as const;

const TYPES: { value: MovementTypeFilter; label: string }[] = [
  { value: '', label: 'كل الحركات' },
  { value: 'invoice', label: 'فواتير فقط' },
  { value: 'disbursement', label: 'فواتير سداد فقط' },
  { value: 'payment', label: 'تسديدات فقط' },
];

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: MovementsData };

export function MovementsPage({
  demoData,
  onOpenMovement,
}: {
  /** بيانات وهمية للمعاينة فقط؛ بلا قيمة تُجلب البيانات الحقيقية قراءةً. */
  demoData?: MovementsData | undefined;
  /** فتح تفاصيل حركة من محور الفواتير/التسديدات؛ بلا معالج عرض فقط. */
  onOpenMovement?: ((m: Movement) => void) | undefined;
}) {
  const [filter, setFilter] = useState<FeedFilter>(EMPTY_FILTER);
  const [shownCount, setShownCount] = useState(50);
  const [olderShownCount, setOlderShownCount] = useState(0);
  const [state, setState] = useState<State>(demoData ? { status: 'ready', data: demoData } : { status: 'loading' });
  const filterRef = useRef(filter);
  filterRef.current = filter;

  const load = useCallback(
    async (f: FeedFilter): Promise<void> => {
      if (demoData) return;
      try {
        const data = await withRetry(() => fetchMovements(f));
        // تجاهل نتيجة فلتر قديم إن غيّر المستخدم الفلتر أثناء الجلب.
        if (filterRef.current === f) setState({ status: 'ready', data });
      } catch {
        setState((prev) => (prev.status === 'ready' ? prev : { status: 'error' }));
      }
    },
    [demoData],
  );

  // الجلب الأول والاشتراك الحي؛ تغيير الفلتر يجلب من جديد كما load في الحالي.
  useEffect(() => {
    if (demoData) return;
    void load(filterRef.current);
    return subscribeLive(() => void load(filterRef.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demoData, load]);

  const applyFilter = (next: FeedFilter): void => {
    setFilter(next);
    setShownCount(50);
    setOlderShownCount(0);
    void load(next);
  };

  const rows = useMemo(() => {
    if (state.status !== 'ready') return [];
    return buildMovements(state.data.invoices, state.data.payments, state.data.balances, filter);
  }, [state, filter]);

  const { shown, todayCount, summary } = shownMovements(rows, filter, shownCount, olderShownCount);
  const todayMode = isTodayMode(filter);
  const balances = state.status === 'ready' ? state.data.balances : [];

  return (
    <div className="hm-page">
      <section className="card">
        <h2 className="hm-section-title">تصفية وعرض السجل</h2>
        <div className="hm-filters">
          <CustomerPicker
            balances={balances}
            value={filter.customerId}
            onChange={(customerId) => applyFilter({ ...filter, customerId })}
          />
          <div className="hm-picker">
            <label htmlFor="hm-feed-type">النوع</label>
            <select
              id="hm-feed-type"
              value={filter.type}
              onChange={(e) => {
                // النوع فلتر عرض فقط في الحالي؛ لا جلب جديد.
                setFilter({ ...filter, type: e.target.value as MovementTypeFilter });
                setShownCount(50);
                setOlderShownCount(0);
              }}
            >
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div className="hm-leaf-tabs" role="tablist" aria-label="الفترة">
            {PERIODS.map((p) => (
              <button
                key={p.days}
                type="button"
                role="tab"
                aria-selected={filter.days === p.days && !filter.dateFrom}
                className={filter.days === p.days && !filter.dateFrom ? 'on' : ''}
                onClick={() => applyFilter({ ...filter, days: p.days, dateFrom: '', dateTo: '' })}
              >
                {p.label}
              </button>
            ))}
          </div>
          <DateRangePicker
            dateFrom={filter.dateFrom}
            dateTo={filter.dateTo}
            onChange={(dateFrom, dateTo) => applyFilter({ ...filter, days: 0, dateFrom, dateTo })}
            onReset={() => applyFilter({ ...filter, days: 0, dateFrom: '', dateTo: '' })}
          />
        </div>
        <div className="hint hm-summary" aria-live="polite">
          {state.status === 'ready' ? summary : ''}
        </div>

        {state.status === 'loading' ? <LoadingSkeleton rows={3} /> : null}
        {state.status === 'error' ? <ErrorState onRetry={() => void load(filter)} /> : null}
        {state.status === 'ready' ? (
          rows.length ? (
            <div className="hm-tx-list">
              {todayMode && !todayCount && !shown ? <EmptyState>لا توجد حركات اليوم.</EmptyState> : null}
              {rows.slice(0, shown).map((r) => (
                <MovementCard key={`${r.src}-${r.id}`} movement={r} onOpen={onOpenMovement} />
              ))}
              {rows.length > shown ? (
                <button
                  type="button"
                  className="btn alt hm-more"
                  onClick={() => {
                    if (todayMode) setOlderShownCount(olderShownCount + 50);
                    else setShownCount(shown + 50);
                  }}
                >
                  عرض المزيد ({rows.length - shown} متبقية{todayMode ? ' من الحركات السابقة' : ''})
                </button>
              ) : null}
            </div>
          ) : (
            <EmptyState>لا توجد حركات مطابقة.</EmptyState>
          )
        ) : null}
      </section>
    </div>
  );
}
