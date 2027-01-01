// اختبارات حساب الكشف والرصيد المرحل وحد الائتمان.
// التشغيل: node src/lib/statementLogic.test.mjs
import assert from 'node:assert/strict';
import {
  availableCredit,
  buildStatementRows,
  canAddDebt,
  shortStatementRows,
} from './statementLogic.ts';

const inv = (id, kind, total, at, extra = {}) => ({
  id, customer_id: 'a', total, paid: 0, note: null, kind,
  voided_at: null, voided_by: null, void_reason: null,
  edited_at: null, edited_by: null, client_request_id: null,
  created_by: null, created_at: at, profiles: { name: 'بائع' }, ...extra,
});
const pay = (id, amount, at, extra = {}) => ({
  id, customer_id: 'a', amount, note: null,
  voided_at: null, voided_by: null, void_reason: null,
  edited_at: null, edited_by: null, client_request_id: null,
  created_by: null, created_at: at, profiles: { name: 'بائع' }, ...extra,
});

const rows = buildStatementRows(
  [
    inv(1, 'invoice', 100.1, '2026-01-01T10:00:00Z'),
    inv(2, 'disbursement', 40.2, '2026-01-02T10:00:00Z'),
    inv(3, 'invoice', 10, '2026-01-04T10:00:00Z'),
    inv(4, 'invoice', 999, '2026-01-05T10:00:00Z', { voided_at: '2026-01-05T11:00:00Z' }),
  ],
  [pay(9, 20, '2026-01-03T10:00:00Z')],
);
assert.deepEqual(rows.map((r) => r.balance), [100.1, 59.9, 39.9, 49.9, 49.9]);
assert.equal(rows[1].kind, 'settlement');
assert.equal(rows[1].credit, 40.2);
assert.equal(rows[1].debit, 0);
assert.equal(rows[1].amount, 40.2);

const short = shortStatementRows(rows);
assert.equal(short[0].title, 'آخر دفعة — رصيد مرحّل بعدها');
assert.equal(short[0].credit, 20);
assert.equal(short[0].balance, 39.9);
assert.deepEqual(short.slice(1).map((r) => r.id), [3, 4]);

const noPayment = shortStatementRows(buildStatementRows([inv(1, 'invoice', 5, '2026-01-01T10:00:00Z')], []));
assert.equal(noPayment.length, 1);
assert.equal(noPayment[0].balance, 5);

const sameTimestamp = buildStatementRows(
  [
    inv(12, 'invoice', 30, '2026-01-06T10:00:00.000Z'),
    inv(11, 'invoice', 10, '2026-01-06T10:00:00.000Z'),
  ],
  [pay(1, 5, '2026-01-06T10:00:00.000Z')],
);
assert.deepEqual(sameTimestamp.map((r) => [r.src, r.id]), [
  ['invoice', 11],
  ['invoice', 12],
  ['payment', 1],
]);
assert.deepEqual(sameTimestamp.map((r) => r.balance), [10, 40, 35]);

assert.equal(availableCredit(900, 1000), 100);
assert.equal(availableCredit(900, 0), null);
assert.equal(canAddDebt(900, 1000, 100), true);
assert.equal(canAddDebt(900, 1000, 100.01), false);
assert.equal(canAddDebt(900, 0, 100000), true);
assert.equal(canAddDebt(-50, 1000, 1050), true);

console.log('statementLogic.test: كل الاختبارات ناجحة');
