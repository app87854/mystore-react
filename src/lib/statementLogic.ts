import type { Invoice, Payment, Profile } from './database.types';

export type StatementRowKind = 'invoice' | 'settlement' | 'payment' | 'opening';
export type StatementRow = {
  src: 'invoice' | 'payment';
  kind: StatementRowKind;
  id: number;
  date: string;
  title: string;
  note: string | null;
  seller: string;
  amount: number;
  debit: number;
  credit: number;
  balance: number;
  voided: boolean;
};

type WithSeller<T> = T & { profiles?: Pick<Profile, 'name'> | null };
const round2 = (n: number) => Math.round(n * 100) / 100;

/** بناء كشف الحساب والرصيد بعد كل حركة، وفواتير السداد القديمة دائنة لا مدينة بصفر. */
export function buildStatementRows(
  invoices: WithSeller<Invoice>[],
  payments: WithSeller<Payment>[],
): StatementRow[] {
  const rows: StatementRow[] = [
    ...invoices.map((r) => {
      const voided = Boolean(r.voided_at);
      const settlement = r.kind === 'disbursement';
      const amount = Number(r.total) || 0;
      return {
        src: 'invoice' as const,
        kind: settlement ? ('settlement' as const) : ('invoice' as const),
        id: r.id,
        date: r.created_at,
        title: `${settlement ? 'فاتورة سداد' : 'فاتورة دين'} #${r.id}${voided ? ' (ملغاة)' : ''}`,
        note:
          voided && r.void_reason
            ? `${r.note || ''}${r.note ? ' — ' : ''}سبب الإلغاء: ${r.void_reason}`
            : r.note,
        seller: r.profiles?.name || '—',
        amount,
        debit: voided || settlement ? 0 : amount,
        credit: voided || !settlement ? 0 : amount,
        balance: 0,
        voided,
      };
    }),
    ...payments.map((r) => {
      const voided = Boolean(r.voided_at);
      const amount = Number(r.amount) || 0;
      return {
        src: 'payment' as const,
        kind: 'payment' as const,
        id: r.id,
        date: r.created_at,
        title: `إيصال قبض #${r.id}${voided ? ' (ملغى)' : ''}`,
        note:
          voided && r.void_reason
            ? `${r.note || ''}${r.note ? ' — ' : ''}سبب الإلغاء: ${r.void_reason}`
            : r.note,
        seller: r.profiles?.name || '—',
        amount,
        debit: 0,
        credit: voided ? 0 : amount,
        balance: 0,
        voided,
      };
    }),
  ].sort((a, b) => {
    const dateDiff = new Date(a.date).getTime() - new Date(b.date).getTime();
    if (dateDiff) return dateDiff;
    if (a.src !== b.src) return a.src === 'invoice' ? -1 : 1;
    return a.id - b.id;
  });
  let balance = 0;
  return rows.map((r) => {
    balance = round2(balance + r.debit - r.credit);
    return { ...r, balance };
  });
}

/** الكشف المختصر: رصيد مرحّل بعد آخر دفعة أو فاتورة سداد غير ملغاة، ثم ما بعدها. */
export function shortStatementRows(rows: StatementRow[]): StatementRow[] {
  let cut = -1;
  rows.forEach((r, i) => {
    if (!r.voided && r.credit > 0) cut = i;
  });
  const settlement = cut >= 0 ? rows[cut] : undefined;
  if (!settlement) return rows;
  const opening: StatementRow = {
    src: 'payment',
    kind: 'opening',
    id: -1,
    date: settlement.date,
    title: 'آخر دفعة — رصيد مرحّل بعدها',
    note: settlement.note,
    seller: settlement.seller,
    amount: settlement.amount,
    debit: 0,
    credit: settlement.credit,
    balance: settlement.balance,
    voided: false,
  };
  return [opening, ...rows.slice(cut + 1)];
}

/** المتاح من حد الائتمان؛ صفر حد يعني بلا حد. */
export function availableCredit(debt: number, creditLimit: number): number | null {
  return creditLimit > 0 ? round2(creditLimit - debt) : null;
}

/** هل يسمح حد الائتمان بإضافة دين؟ المساواة للحد مسموحة كما الخادم. */
export function canAddDebt(debt: number, creditLimit: number, amount: number): boolean {
  return creditLimit <= 0 || round2(debt + amount) <= round2(creditLimit);
}
