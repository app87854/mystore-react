// بيانات وهمية واضحة للمعاينة واللقطات فقط (كما تنص الخطة: كل قسم يُعاين
// بلقطة وهمية واضحة الفرق). لا تصل إلى قاعدة البيانات ولا تُستعمل في
// التشغيل العادي؛ تُمرَّر صراحة إلى HomePage/MovementsPage عبر demoData.

import type { HomeData, MovementsData } from './api';
import type { CustomerBalance, InvoiceRow, PaymentRow } from './logic';

function balance(id: string, name: string, debt: number): CustomerBalance {
  return { id, name, customer_no: null, debt, credit_limit: 0, phone: null, blocked: false };
}

export const DEMO_BALANCES: CustomerBalance[] = [
  balance('demo-1', 'عميل وهمي أول', 12500),
  balance('demo-2', 'عميل وهمي ثانٍ', 8300),
  balance('demo-3', 'عميل وهمي ثالث', 5400.5),
  balance('demo-4', 'عميل وهمي رابع', 2900),
  balance('demo-5', 'عميل وهمي خامس', 1750),
  balance('demo-6', 'عميل وهمي سادس', 120),
  balance('demo-7', 'عميل وهمي سابع', 85),
  balance('demo-8', 'عميل وهمي ثامن', 0),
];

export const DEMO_HOME: HomeData = {
  stats: {
    total_debt: 31055.5,
    customers_count: 8,
    total_paid: 96400,
    today_debt: 1450,
    today_paid: 2000,
    total_invoiced: 127455.5,
    total_disbursed: 3200,
  },
  balances: DEMO_BALANCES,
};

function hoursAgo(h: number): string {
  return new Date(Date.now() - h * 3600_000).toISOString();
}

function invoice(partial: Partial<InvoiceRow> & Pick<InvoiceRow, 'id' | 'total' | 'customer_id'>): InvoiceRow {
  const customer = DEMO_BALANCES.find((c) => c.id === partial.customer_id);
  return {
    note: null,
    kind: 'invoice',
    created_at: hoursAgo(2),
    voided_at: null,
    void_reason: null,
    edited_at: null,
    customers: customer ? { name: customer.name } : null,
    profiles: { name: 'بائع وهمي' },
    ...partial,
  };
}

function payment(partial: Partial<PaymentRow> & Pick<PaymentRow, 'id' | 'amount' | 'customer_id'>): PaymentRow {
  const customer = DEMO_BALANCES.find((c) => c.id === partial.customer_id);
  return {
    note: null,
    created_at: hoursAgo(1),
    voided_at: null,
    void_reason: null,
    edited_at: null,
    customers: customer ? { name: customer.name } : null,
    profiles: { name: 'بائع وهمي' },
    ...partial,
  };
}

export const DEMO_MOVEMENTS: MovementsData = {
  balances: DEMO_BALANCES,
  invoices: [
    invoice({ id: 1042, total: 2450, customer_id: 'demo-1', created_at: hoursAgo(2) }),
    invoice({ id: 1041, total: 1000, customer_id: 'demo-3', kind: 'disbursement', created_at: hoursAgo(5) }),
    invoice({ id: 1040, total: 640.5, customer_id: 'demo-2', created_at: hoursAgo(26), edited_at: hoursAgo(25) }),
    invoice({
      id: 1039,
      total: 300,
      customer_id: 'demo-4',
      created_at: hoursAgo(50),
      voided_at: hoursAgo(49),
      void_reason: 'سبب وهمي',
    }),
  ],
  payments: [
    payment({ id: 812, amount: 2000, customer_id: 'demo-1', created_at: hoursAgo(1) }),
    payment({ id: 811, amount: 750, customer_id: 'demo-5', created_at: hoursAgo(30) }),
  ],
};
