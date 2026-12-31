import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Card, SkeletonRows, TextField } from './ui';
import { Statement } from './Statement';
import { fetchCustomers, fmt } from '../features/customers/api';
import type { CustomerBalance } from '../features/customers/api';
import { addPayment, parseAmount } from '../features/invoices-payments/api';
import { subscribeStoreTables } from '../lib/realtime';

/** ملف العميل كما في النسخة الحية: الرصيد والحد، تسديد دفعة، ثم كشفه وحركاته. */
export function CustomerProfile({
  customerId,
  onBack,
}: {
  customerId: string;
  onBack: () => void;
}) {
  const [customer, setCustomer] = useState<CustomerBalance | null>(null);
  const [error, setError] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const amountDirty = useRef(false);

  const load = useCallback(async () => {
    try {
      const all = await fetchCustomers();
      const found = all.find((c) => c.id === customerId) ?? null;
      setCustomer(found);
      if (!found) setError('لم يُعثر على العميل');
      else {
        setError('');
        if (!amountDirty.current) setAmount(String(Math.max(0, Math.round(Number(found.debt) * 100) / 100)));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [customerId]);

  useEffect(() => {
    void load();
    return subscribeStoreTables('customer-profile-live', () => void load());
  }, [load]);

  async function pay() {
    const value = parseAmount(amount);
    if (value === null) {
      setNotice({ text: 'القيمة غير صحيحة', ok: false });
      return;
    }
    setBusy(true);
    const r = await addPayment(customerId, value, note);
    setBusy(false);
    setConfirming(false);
    if (!r.ok) {
      setNotice({ text: r.message, ok: false });
      return;
    }
    setNotice({ text: 'تم تسجيل التسديد', ok: true });
    amountDirty.current = false;
    setAmount('');
    setNote('');
    await load();
  }

  if (!customer) {
    return (
      <div className="stack">
        <Button type="button" variant="alt" onClick={onBack}>رجوع</Button>
        {error ? <p className="error">{error}</p> : <SkeletonRows />}
      </div>
    );
  }

  const debt = Number(customer.debt);
  const limit = Number(customer.credit_limit);
  return (
    <div className="stack">
      <Button type="button" variant="alt" onClick={onBack}>رجوع</Button>
      <Card>
        <div className="stack">
          <h2>ملف العميل</h2>
          <div className="cust-top">
            <span className="cust-name">
              {customer.name}
              {customer.customer_no ? ` #${customer.customer_no}` : ''}
              {customer.blocked ? ' · موقوف' : ''}
            </span>
            <span className={`cust-debt ${debt > 0 ? 'debt' : debt < 0 ? 'credit' : 'ok'}`}>
              {fmt(debt)}
            </span>
          </div>
          <p className="hint">
            {customer.phone || 'بدون هاتف'} · حد الائتمان:{' '}
            {limit > 0 ? `${fmt(limit)} · المتاح ${fmt(limit - debt)}` : 'بلا حد'}
          </p>
          <h3>تسديد دفعة</h3>
          <TextField
            label="المبلغ المستلَم"
            value={amount}
            onChange={(e) => { amountDirty.current = true; setAmount(e.target.value); setConfirming(false); }}
            inputMode="decimal"
            dir="ltr"
            placeholder="0.00"
          />
          <TextField
            label="ملاحظة التسديد (اختياري)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          {confirming ? (
            <>
              <p className="hint">
                تأكيد تسديد {fmt(parseAmount(amount) ?? 0)} لحساب {customer.name}؟
              </p>
              <div className="cust-panel-btns">
                <Button type="button" disabled={busy} onClick={() => void pay()}>
                  تأكيد التسديد
                </Button>
                <Button type="button" variant="alt" disabled={busy} onClick={() => setConfirming(false)}>
                  تراجع
                </Button>
              </div>
            </>
          ) : (
            <Button
              type="button"
              disabled={busy}
              onClick={() => {
                if (parseAmount(amount) === null) {
                  setNotice({ text: 'القيمة غير صحيحة', ok: false });
                  return;
                }
                setNotice(null);
                setConfirming(true);
              }}
            >
              تسديد دفعة
            </Button>
          )}
          {notice && <p className={notice.ok ? 'cust-notice ok' : 'error'}>{notice.text}</p>}
        </div>
      </Card>
      <Statement initialCustomerId={customerId} embedded onMovementsChanged={() => void load()} />
    </div>
  );
}
