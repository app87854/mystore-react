// الرئيسية والإحصائيات (القسم 2 من الخطة): البطاقة الرئيسية والبطاقات
// الأربع والدائرة المقسمة بتوزيع الدين وأكثر المدينين، بسلوك الحالي نفسه.

import { useCallback, useEffect, useState } from 'react';
import { fetchHome, subscribeLive, withRetry } from './api';
import type { HomeData } from './api';
import { DebtDonut, EmptyState, ErrorState, LoadingSkeleton } from './components';
import { fmt } from './format';
import { debtSlices, topDebtors } from './logic';
import './home-movements.css';

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: HomeData };

export function HomePage({
  demoData,
  onOpenCustomer,
}: {
  /** بيانات وهمية للمعاينة فقط؛ بلا قيمة تُجلب البيانات الحقيقية قراءةً. */
  demoData?: HomeData | undefined;
  /** فتح ملف عميل من محور العملاء؛ بلا معالج تبقى القائمة عرضًا فقط. */
  onOpenCustomer?: ((customerId: string) => void) | undefined;
}) {
  const [state, setState] = useState<State>(demoData ? { status: 'ready', data: demoData } : { status: 'loading' });
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (quiet = false): Promise<void> => {
    if (demoData) return;
    if (quiet) setRefreshing(true);
    try {
      const data = await withRetry(fetchHome);
      setState({ status: 'ready', data });
    } catch {
      // عند فشل تحديث صامت تبقى الأرقام القديمة معروضة بدل إفراغ الشاشة.
      setState((prev) => (prev.status === 'ready' ? prev : { status: 'error' }));
    } finally {
      setRefreshing(false);
    }
  }, [demoData]);

  useEffect(() => {
    if (demoData) return;
    void load();
    return subscribeLive(() => void load(true));
  }, [demoData, load]);

  if (state.status === 'loading') {
    return (
      <div className="hm-page">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }
  if (state.status === 'error') {
    return (
      <div className="hm-page">
        <ErrorState onRetry={() => void load()} />
      </div>
    );
  }

  const { stats: s, balances } = state.data;
  const { slices, total, debtorsCount } = debtSlices(balances);
  const top = topDebtors(balances);

  return (
    <div className="hm-page">
      <div className="hm-kpi">
        <div className="wide">
          إجمالي الديون الصافي
          <b className={Number(s.total_debt) >= 0 ? 'debt' : 'ok'}>{fmt(s.total_debt)}</b>
        </div>
        <div>
          إجمالي التسديدات<b className="ok">{fmt(s.total_paid)}</b>
        </div>
        <div>
          صافي حركة اليوم
          <b className={Number(s.today_debt) >= 0 ? 'debt' : 'ok'}>{fmt(s.today_debt)}</b>
        </div>
        <div>
          تسديدات اليوم<b className="ok">{fmt(s.today_paid)}</b>
        </div>
        <div>
          إجمالي الفواتير<b>{fmt(s.total_invoiced)}</b>
        </div>
      </div>

      <section className="card hm-debt-card">
        <div className="hm-debt-heading">
          <div>
            <h2>توزيع ديون العملاء</h2>
            <p className="hint">حصة كل عميل من إجمالي الديون الحالية</p>
          </div>
          <span className="hm-debt-count">{debtorsCount} عميل</span>
        </div>
        {slices.length ? (
          <DebtDonut slices={slices} total={total} debtorsCount={debtorsCount} />
        ) : (
          <EmptyState>لا توجد ديون لعرضها في الرسم البياني.</EmptyState>
        )}
      </section>

      <section className="card">
        <h2 className="hm-section-title">أكثر المدينين</h2>
        {top.length ? (
          <div className="hm-top-list">
            {top.map((c) =>
              onOpenCustomer ? (
                <button key={c.id} type="button" className="hm-top-row" onClick={() => onOpenCustomer(c.id)}>
                  <span className="hm-top-name">{c.name}</span>
                  <span className="hm-top-debt">{fmt(c.debt)}</span>
                </button>
              ) : (
                <div key={c.id} className="hm-top-row">
                  <span className="hm-top-name">{c.name}</span>
                  <span className="hm-top-debt">{fmt(c.debt)}</span>
                </div>
              ),
            )}
          </div>
        ) : (
          <EmptyState>لا توجد ديون حالياً.</EmptyState>
        )}
      </section>

      {!demoData ? (
        <button type="button" className="btn alt hm-refresh" disabled={refreshing} onClick={() => void load(true)}>
          {refreshing ? 'جارٍ التحديث…' : 'تحديث'}
        </button>
      ) : null}
    </div>
  );
}
