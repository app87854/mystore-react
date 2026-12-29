// منطق محور الرئيسية والحركات النقي (بلا شبكة ولا واجهة)، مطابق لسلوك
// التطبيق الحالي في js/render.js: renderStats وrenderDebtDistribution
// وfeedRange وrenderFeed. قابل للاختبار وحده (logic.test.mjs).

import type { InvoiceKind } from '../../lib/database.types';

export type StoreStats = {
  total_debt: number;
  customers_count: number;
  total_paid: number;
  today_debt: number;
  today_paid: number;
  total_invoiced: number;
  total_disbursed: number;
};

export type CustomerBalance = {
  id: string;
  name: string;
  customer_no: number | null;
  debt: number;
  credit_limit: number;
  phone: string | null;
  blocked: boolean;
};

export interface InvoiceRow {
  id: number;
  total: number;
  note: string | null;
  kind: InvoiceKind;
  created_at: string;
  voided_at: string | null;
  void_reason: string | null;
  edited_at: string | null;
  customer_id: string | null;
  customers: { name: string } | null;
  profiles: { name: string } | null;
}

export interface PaymentRow {
  id: number;
  amount: number;
  note: string | null;
  created_at: string;
  voided_at: string | null;
  void_reason: string | null;
  edited_at: string | null;
  customer_id: string;
  customers: { name: string } | null;
  profiles: { name: string } | null;
}

export type MovementKind = 'inv' | 'settlement' | 'pay' | 'void';
export type MovementTypeFilter = '' | 'invoice' | 'disbursement' | 'payment';

export interface Movement {
  src: 'inv' | 'pay';
  k: MovementKind;
  /** نوع الفاتورة الأصلي؛ null للتسديدات. */
  invoiceKind: InvoiceKind | null;
  id: number;
  edited: boolean;
  voided: boolean;
  d: string;
  cid: string | null;
  who: string | null;
  amt: number;
  by: string | null;
  totalDebt: number | null;
  title: string;
}

export interface FeedFilter {
  customerId: string;
  type: MovementTypeFilter;
  /** 0 = الكل، 1 = اليوم، 7 = أسبوع، 30 = شهر (كما تبويبات الحالي). */
  days: number;
  /** تاريخ بداية النطاق بصيغة yyyy-mm-dd أو ''. */
  dateFrom: string;
  /** تاريخ نهاية النطاق بصيغة yyyy-mm-dd أو ''. */
  dateTo: string;
}

export const EMPTY_FILTER: FeedFilter = { customerId: '', type: '', days: 0, dateFrom: '', dateTo: '' };

/** نطاق التاريخ كما feedRange في الحالي: النطاق المحدد يغلب الفترة. */
export function feedRange(filter: FeedFilter, now = new Date()): { from: Date | null; to: Date | null } {
  let from: Date | null = null;
  let to: Date | null = null;
  if (filter.dateFrom) {
    from = new Date(filter.dateFrom + 'T00:00:00');
    to = filter.dateTo ? new Date(filter.dateTo + 'T00:00:00') : new Date(from);
    to.setDate(to.getDate() + 1);
  } else if (filter.days > 0) {
    from = new Date(now);
    from.setHours(0, 0, 0, 0);
    from.setDate(from.getDate() - (filter.days - 1));
  }
  return { from, to };
}

/** الوضع الافتراضي: بلا فترة ولا تاريخ محدد تُعرض حركات اليوم أولًا. */
export function isTodayMode(filter: FeedFilter): boolean {
  return !filter.dateFrom && !filter.dateTo && !(filter.days > 0);
}

/** دمج الفواتير والتسديدات في قائمة حركات واحدة مرتبة من الأحدث. */
export function buildMovements(
  invoices: InvoiceRow[],
  payments: PaymentRow[],
  balances: CustomerBalance[],
  filter: FeedFilter,
  now = new Date(),
): Movement[] {
  const { from, to } = feedRange(filter, now);
  const inRange = (d: string): boolean => {
    const date = new Date(d);
    return (!from || date >= from) && (!to || date < to);
  };
  const debtByCustomer = new Map(balances.map((c) => [String(c.id), Number(c.debt) || 0]));
  const totalDebtOf = (cid: string | null): number | null =>
    cid != null && debtByCustomer.has(String(cid)) ? (debtByCustomer.get(String(cid)) ?? null) : null;

  const rows: Movement[] = [
    ...(filter.type === 'payment'
      ? []
      : invoices.map((r): Movement => ({
          src: 'inv',
          k: r.voided_at ? 'void' : r.kind === 'disbursement' ? 'settlement' : 'inv',
          invoiceKind: r.kind,
          id: r.id,
          edited: Boolean(r.edited_at),
          voided: Boolean(r.voided_at),
          d: r.created_at,
          cid: r.customer_id,
          who: r.customers?.name ?? null,
          amt: Number(r.total),
          by: r.profiles?.name ?? null,
          totalDebt: totalDebtOf(r.customer_id),
          title: (r.kind === 'disbursement' ? 'فاتورة سداد' : 'فاتورة دين') + ' #' + r.id + (r.voided_at ? ' (ملغاة)' : ''),
        }))),
    ...(filter.type === 'invoice' || filter.type === 'disbursement'
      ? []
      : payments.map((r): Movement => ({
          src: 'pay',
          k: r.voided_at ? 'void' : 'pay',
          invoiceKind: null,
          id: r.id,
          edited: Boolean(r.edited_at),
          voided: Boolean(r.voided_at),
          d: r.created_at,
          cid: r.customer_id,
          who: r.customers?.name ?? null,
          amt: Number(r.amount),
          by: r.profiles?.name ?? null,
          totalDebt: totalDebtOf(r.customer_id),
          title: 'إيصال قبض #' + r.id + (r.voided_at ? ' (ملغى)' : ''),
        }))),
  ];

  return rows
    .filter(
      (r) =>
        (!filter.customerId || r.cid === filter.customerId) &&
        (!filter.type ||
          (filter.type === 'payment'
            ? r.src === 'pay'
            : filter.type === 'invoice'
              ? r.invoiceKind === 'invoice'
              : r.invoiceKind === 'disbursement')) &&
        inRange(r.d),
    )
    .sort((a, b) => new Date(b.d).getTime() - new Date(a.d).getTime());
}

export interface ShownResult {
  shown: number;
  todayCount: number;
  summary: string;
}

/**
 * كم حركة تُعرض الآن ونص الملخص، كما renderFeed في الحالي:
 * افتراضيًا حركات اليوم فقط والسابقة بدفعات 50 عند «عرض المزيد»،
 * ومع فترة أو تاريخ محدد تُعرض نتيجة الفلتر بدفعات 50.
 */
export function shownMovements(
  rows: Movement[],
  filter: FeedFilter,
  shownCount: number,
  olderShownCount: number,
  now = new Date(),
): ShownResult {
  const todayMode = isTodayMode(filter);
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const tomorrow = new Date(todayStart);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const todayCount = todayMode
    ? rows.filter((r) => {
        const d = new Date(r.d);
        return d >= todayStart && d < tomorrow;
      }).length
    : 0;
  const shown = todayMode
    ? Math.min(rows.length, todayCount + olderShownCount)
    : Math.min(rows.length, shownCount);
  const { from, to } = feedRange(filter, now);
  const summary = todayMode
    ? `حركات اليوم: ${todayCount} · المعروض: ${shown} من ${rows.length} (حتى 200 لكل نوع)`
    : `عدد الحركات المعروضة: ${rows.length} (حتى 200 لكل نوع) · ${from ? (to ? 'التاريخ المحدد' : 'من ' + from.toLocaleDateString('ar')) : 'كل التواريخ'}`;
  return { shown, todayCount, summary };
}

/** أعلى المدينين كما في الحالي: دين موجب، تنازلي، أول خمسة. */
export function topDebtors(balances: CustomerBalance[], limit = 5): CustomerBalance[] {
  return [...balances]
    .filter((c) => Number(c.debt) > 0)
    .sort((a, b) => Number(b.debt) - Number(a.debt))
    .slice(0, limit);
}

export interface DebtSlice {
  name: string;
  value: number;
  share: number;
  color: string;
  /** عدد العملاء المجموعين في شريحة «آخرون»؛ 1 لغيرها. */
  grouped: number;
}

// ألوان الدائرة المقسمة: درجات الأخضر المزرق فقط كما تنص الخطة
// («أخضر مزرق فقط، دون أزرق أو بنفسجي»)، و«آخرون» رمادية كما في الحالي.
// ملاحظة للمراجعة: الحالي يستعمل ألوانًا متعددة (بنفسجي وأزرق...)؛ إن أراد
// الزروق إبقاءها حرفيًا فهذا الموضع الوحيد الذي يحتاج تغييرًا.
export const DEBT_OTHERS_COLOR = '#9ca3af';
const DEBT_COLORS = ['#0f5c4d', '#147a68', '#1f9d85', '#3dbb9b', '#66dbb9', '#2e7d5b', '#57a773'];

export function debtSliceColor(i: number): string {
  const fixed = DEBT_COLORS[i];
  if (fixed) return fixed;
  // ما بعد الألوان الثابتة: درجات أخضر مزرق موزعة حتى لا تتكرر الشريحات المتجاورة.
  const hue = 150 + ((i * 37) % 40);
  const light = 32 + (i % 4) * 7;
  return `hsl(${hue} 55% ${light}%)`;
}

/**
 * شرائح توزيع الدين كما renderDebtDistribution في الحالي:
 * الديون التي تقل عن 1٪ من الإجمالي تُجمع في «آخرون» إن وُجد اثنان فأكثر.
 */
export function debtSlices(balances: CustomerBalance[]): { slices: DebtSlice[]; total: number; debtorsCount: number } {
  const debtors = balances
    .map((c) => ({ name: c.name, value: Math.max(0, Number(c.debt) || 0) }))
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value);
  const total = debtors.reduce((sum, c) => sum + c.value, 0);
  if (!debtors.length || total <= 0) return { slices: [], total: 0, debtorsCount: 0 };

  const small = debtors.filter((c) => c.value / total < 0.01);
  const groupSmall = small.length >= 2;
  const main = groupSmall ? debtors.filter((c) => c.value / total >= 0.01) : debtors;
  const slices: DebtSlice[] = main.map((c, i) => ({
    name: c.name,
    value: c.value,
    share: (c.value / total) * 100,
    color: debtSliceColor(i),
    grouped: 1,
  }));
  if (groupSmall) {
    const value = small.reduce((sum, c) => sum + c.value, 0);
    slices.push({
      name: `آخرون (${small.length})`,
      value,
      share: (value / total) * 100,
      color: DEBT_OTHERS_COLOR,
      grouped: small.length,
    });
  }
  return { slices, total, debtorsCount: debtors.length };
}
