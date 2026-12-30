import type { CustomerBalance } from '../customers/api';
import type { Movement } from './api';

// بيانات وهمية للمعاينة فقط، واضحة الاختلاف عن أي بيانات حقيقية.
// الهيكل لا يمررها إلى الصفحة، فلا خطر ظهورها في الإنتاج.
export const demoInvoiceCustomers: CustomerBalance[] = [
  { id: 'demo-1', name: 'عميل وهمي أول', customer_no: 901, debt: 1234.5, credit_limit: 2000, phone: null, blocked: false },
  { id: 'demo-3', name: 'عميل وهمي موقوف', customer_no: 903, debt: 750, credit_limit: 500, phone: null, blocked: true },
  { id: 'demo-5', name: 'عميلة وهمية خامسة', customer_no: 905, debt: 89, credit_limit: 300, phone: null, blocked: false },
];

export const demoMovements: Movement[] = [
  {
    source: 'invoices', id: 9001, kind: 'invoice', customerId: 'demo-1',
    customerName: 'عميل وهمي أول', amount: 250.5, note: 'بيان وهمي للمعاينة',
    createdAt: '2026-12-29T10:00:00+02:00', voidedAt: null, voidReason: null, editedAt: null, sellerName: 'بائع وهمي',
  },
  {
    source: 'payments', id: 9002, kind: 'payment', customerId: 'demo-5',
    customerName: 'عميلة وهمية خامسة', amount: 100, note: 'تسديد وهمي',
    createdAt: '2026-12-29T09:00:00+02:00', voidedAt: null, voidReason: null, editedAt: null, sellerName: 'بائع وهمي',
  },
  {
    source: 'invoices', id: 9003, kind: 'invoice', customerId: 'demo-3',
    customerName: 'عميل وهمي موقوف', amount: 75, note: null,
    createdAt: '2026-12-28T12:00:00+02:00',
    voidedAt: '2026-12-28T13:00:00+02:00', voidReason: 'سبب وهمي', editedAt: null, sellerName: 'بائع وهمي',
  },
];
