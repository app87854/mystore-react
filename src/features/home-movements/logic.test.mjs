// اختبارات منطق المحور النقي. التشغيل: node src/features/home-movements/logic.test.mjs
// (Node حديث يقرأ TypeScript مباشرة؛ لا اعتماديات إضافية.)
import assert from 'node:assert/strict';
import { buildMovements, debtSlices, feedRange, shownMovements, topDebtors } from './logic.ts';
import { dinarWord as fmtDinar } from './format.ts';

assert.equal(fmtDinar(1), 'دينار');
assert.equal(fmtDinar(2), 'ديناران');
assert.equal(fmtDinar(2, true), 'دينارين');
assert.equal(fmtDinar(5), 'دنانير');
assert.equal(fmtDinar(15), 'دينارًا');
assert.equal(fmtDinar(102), 'دينار');
assert.equal(fmtDinar(105), 'دنانير');
assert.equal(fmtDinar(2.5), 'دينار');
const balances = [
  { id: 'a', name: 'أ', debt: 1000 },
  { id: 'b', name: 'ب', debt: 500 },
  { id: 'c', name: 'ج', debt: 5 },
  { id: 'd', name: 'د', debt: 4 },
  { id: 'e', name: 'هـ', debt: -50 },
];
const { slices, total, debtorsCount } = debtSlices(balances);
assert.equal(total, 1509);
assert.equal(debtorsCount, 4);
assert.equal(slices.length, 3); // ج ود أقل من 1٪ فيُجمعان في «آخرون»
assert.equal(slices[2].name, 'آخرون (2)');
assert.equal(slices[2].value, 9);
assert.ok(Math.abs(slices.reduce((s, x) => s + x.share, 0) - 100) < 1e-9);
assert.deepEqual(topDebtors(balances, 2).map((c) => c.id), ['a', 'b']);
assert.equal(debtSlices([]).slices.length, 0);

const now = new Date('2026-12-29T12:00:00');
const inv = (id, kind, at, extra = {}) => ({
  id, total: 100, note: null, kind, created_at: at, voided_at: null, void_reason: null,
  edited_at: null, customer_id: 'a', customers: { name: 'أ' }, profiles: { name: 'بائع' }, ...extra,
});
const pay = (id, at) => ({
  id, amount: 40, note: null, created_at: at, voided_at: null, void_reason: null,
  edited_at: null, customer_id: 'a', customers: { name: 'أ' }, profiles: { name: 'بائع' },
});
const invoices = [inv(3, 'invoice', '2026-12-29T10:00:00'), inv(2, 'disbursement', '2026-12-28T10:00:00'),
  inv(1, 'invoice', '2026-12-20T10:00:00', { voided_at: '2026-12-20T11:00:00' })];
const payments = [pay(9, '2026-12-29T11:00:00')];
const base = { customerId: '', type: '', days: 0, dateFrom: '', dateTo: '' };

const all = buildMovements(invoices, payments, balances, base, now);
assert.deepEqual(all.map((r) => r.title), ['إيصال قبض #9', 'فاتورة دين #3', 'فاتورة سداد #2', 'فاتورة دين #1 (ملغاة)']);
assert.equal(all[0].totalDebt, 1000);
assert.equal(buildMovements(invoices, payments, balances, { ...base, type: 'payment' }, now).length, 1);
assert.equal(buildMovements(invoices, payments, balances, { ...base, type: 'disbursement' }, now).length, 1);
assert.equal(buildMovements(invoices, payments, balances, { ...base, customerId: 'b' }, now).length, 0);
assert.equal(buildMovements(invoices, payments, balances, { ...base, days: 1 }, now).length, 2);
assert.equal(buildMovements(invoices, payments, balances, { ...base, days: 7 }, now).length, 3);
assert.equal(buildMovements(invoices, payments, balances, { ...base, dateFrom: '2026-12-28', dateTo: '2026-12-28' }, now).length, 1);

const { from, to } = feedRange({ ...base, dateFrom: '2026-12-28' }, now);
assert.equal(to.getTime() - from.getTime(), 86400000);

const today = shownMovements(all, base, 50, 0, now);
assert.equal(today.todayCount, 2);
assert.equal(today.shown, 2); // افتراضيًا اليوم فقط
assert.equal(shownMovements(all, base, 50, 50, now).shown, 4);
assert.equal(shownMovements(all, { ...base, days: 30 }, 2, 0, now).shown, 2);

console.log('logic.test: كل الاختبارات ناجحة');
