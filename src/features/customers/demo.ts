import type { CustomerBalance } from './api';

// بيانات وهمية للمعاينة فقط، واضحة الاختلاف عن أي بيانات حقيقية.
// الهيكل لا يمررها إلى الصفحة، فلا خطر ظهورها في الإنتاج.
export const demoCustomers: CustomerBalance[] = [
  { id: 'demo-1', name: 'عميل وهمي أول', customer_no: 901, debt: 1234.5, credit_limit: 2000, phone: null, blocked: false },
  { id: 'demo-2', name: 'عميل وهمي ثانٍ', customer_no: 902, debt: 0, credit_limit: 0, phone: null, blocked: false },
  { id: 'demo-3', name: 'عميل وهمي موقوف', customer_no: 903, debt: 750, credit_limit: 500, phone: null, blocked: true },
  { id: 'demo-4', name: 'عميل وهمي دائن', customer_no: 904, debt: -120.25, credit_limit: 1000, phone: null, blocked: false },
  { id: 'demo-5', name: 'عميلة وهمية خامسة', customer_no: 905, debt: 89, credit_limit: 300, phone: null, blocked: false },
];
