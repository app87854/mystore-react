import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../lib/auth';
import { Button, Card, SkeletonRows, TextField } from '../../components/ui';
import {
  customerMatchesSearch,
  customerNoLabel,
  fetchCustomers,
  fmt,
} from '../customers/api';
import type { CustomerBalance } from '../customers/api';
import {
  addPayment,
  createInvoice,
  fetchMovements,
  parseAmount,
  updateMovement,
  voidMovement,
} from './api';
import type { Movement, WriteResult } from './api';
import './invoices-payments.css';
import { subscribeStoreTables } from '../../lib/realtime';

type Kind = 'invoice' | 'disbursement';
type PanelAction = 'edit' | 'void' | 'pay' | null;

interface Props {
  /** بيانات وهمية للمعاينة فقط؛ الهيكل لا يمررها فلا تظهر في الإنتاج. */
  demoCustomers?: CustomerBalance[];
  demoMovements?: Movement[];
  demoIsAdmin?: boolean;
}

function kindLabel(m: Movement): string {
  if (m.kind === 'disbursement') return 'فاتورة سداد';
  if (m.kind === 'payment') return 'تسديد';
  return 'فاتورة دين';
}

function dt(iso: string): string {
  return new Intl.DateTimeFormat('ar-LY', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Africa/Tripoli',
  }).format(new Date(iso));
}

export function InvoicesPaymentsPage({ demoCustomers, demoMovements, demoIsAdmin }: Props) {
  const { profile } = useAuth();
  const isDemo = demoCustomers !== undefined;
  const isAdmin = isDemo ? (demoIsAdmin ?? false) : profile?.role === 'admin';

  const [customers, setCustomers] = useState<CustomerBalance[] | null>(
    demoCustomers ?? null,
  );
  const [movements, setMovements] = useState<Movement[] | null>(
    demoMovements ?? null,
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [kind, setKind] = useState<Kind>('invoice');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [customerId, setCustomerId] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [action, setAction] = useState<PanelAction>(null);
  const [actionAmount, setActionAmount] = useState('');
  const [actionNote, setActionNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmingSave, setConfirmingSave] = useState(false);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const [movementLimit, setMovementLimit] = useState(50);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    if (isDemo) return;
    setLoadError(null);
    try {
      const [cs, ms] = await Promise.all([fetchCustomers(), fetchMovements(movementLimit)]);
      setCustomers(cs);
      setMovements(ms);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : String(e));
    }
  }, [isDemo, movementLimit]);

  useEffect(() => {
    void load();
    if (isDemo) return;
    return subscribeStoreTables('invoices-payments-live', () => void load());
  }, [load, isDemo]);

  const customer = (customers ?? []).find((c) => c.id === customerId) ?? null;
  const options = useMemo(() => {
    const all = customers ?? [];
    const matching = debouncedSearch
      ? all.filter((c) => customerMatchesSearch(c, debouncedSearch))
      : all;
    return matching;
  }, [customers, debouncedSearch]);

  const selected =
    (movements ?? []).find((m) => `${m.source}:${m.id}` === selectedKey) ?? null;

  // تلميح العميل كما في الحالي حرفيًا (hint في js/render.js).
  const hint = customer
    ? `${fmt(customer.debt)} · حد الائتمان ${
        Number(customer.credit_limit) > 0 ? fmt(customer.credit_limit) : 'بلا حد'
      }` +
      (Number(customer.credit_limit) > 0
        ? ` · المتاح ${fmt(Number(customer.credit_limit) - Number(customer.debt))}`
        : '') +
      (customer.blocked ? ' · ⛔ موقوف: فاتورة السداد فقط' : '')
    : '';

  function onSearch(value: string) {
    setSearch(value);
    setCustomerId('');
    setPickerOpen(true);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => setDebouncedSearch(value), 120);
  }

  function pickCustomer(c: CustomerBalance) {
    setCustomerId(c.id);
    setSearch(c.name);
    setPickerOpen(false);
    setConfirmingSave(false);
    setNotice(null);
  }

  async function run(result: Promise<WriteResult>, successText: string) {
    setBusy(true);
    setNotice(null);
    const r = await result;
    setBusy(false);
    if (!r.ok) {
      setNotice({ text: r.message, ok: false });
      return false;
    }
    setNotice({
      text: r.id !== undefined ? successText + r.id : successText,
      ok: true,
    });
    setAction(null);
    await load();
    return true;
  }

  function requestSave() {
    if (!customerId) { setNotice({ text: 'اختر العميل', ok: false }); return; }
    if (parseAmount(amount) === null) { setNotice({ text: 'أدخل قيمة صحيحة', ok: false }); return; }
    setNotice(null);
    setConfirmingSave(true);
  }

  async function onSave() {
    if (!customerId) {
      setNotice({ text: 'اختر العميل', ok: false });
      return;
    }
    const value = parseAmount(amount);
    if (value === null) {
      setNotice({ text: 'أدخل قيمة صحيحة', ok: false });
      return;
    }
    const ok = await run(
      createInvoice(kind, customerId, value, note),
      kind === 'disbursement' ? 'تم حفظ التسديد رقم ' : 'تم حفظ فاتورة الدين رقم ',
    );
    setConfirmingSave(false);
    if (ok) {
      setAmount('');
      setNote('');
    }
  }

  function openAction(next: PanelAction, m: Movement) {
    setAction(next);
    const owner = (customers ?? []).find((c) => c.id === m.customerId) ?? null;
    setActionAmount(
      next === 'edit'
        ? String(m.amount)
        : next === 'pay' && owner
          ? String(Math.max(0, Math.round(Number(owner.debt) * 100) / 100))
          : '',
    );
    setActionNote(next === 'edit' ? (m.note ?? '') : '');
    setNotice(null);
  }

  async function onAction() {
    if (!selected || !action) return;
    if (action === 'void') {
      await run(
        voidMovement(selected, actionNote),
        selected.source === 'invoices' ? 'تم إلغاء الفاتورة' : 'تم إلغاء التسديد',
      );
      return;
    }
    const value = parseAmount(actionAmount);
    if (value === null) {
      setNotice({ text: 'القيمة غير صحيحة', ok: false });
      return;
    }
    if (action === 'edit') {
      await run(
        updateMovement(selected, value, actionNote),
        selected.source === 'invoices' ? 'تم تعديل الفاتورة' : 'تم تعديل التسديد',
      );
    } else if (action === 'pay' && selected.customerId) {
      await run(addPayment(selected.customerId, value, actionNote), 'تم تسجيل التسديد');
    }
  }

  const keypadKeys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

  function pressKey(key: string) {
    setAmount((prev) => {
      if (key === 'backspace') return prev.slice(0, -1);
      if (key === 'decimal') {
        if (prev.includes('.')) return prev;
        return prev === '' ? '0.' : prev + '.';
      }
      const next = prev + key;
      const decimalAt = next.indexOf('.');
      if (decimalAt >= 0 && next.length - decimalAt - 1 > 2) return prev;
      if ((decimalAt >= 0 ? decimalAt : next.length) > 7) return prev;
      return next;
    });
  }

  return (
    <div className="stack">
      {isDemo && <p className="inv-demo">معاينة — بيانات وهمية</p>}

      <Card>
        <div className="stack">
          <h2 className="inv-h">فاتورة جديدة</h2>
          <div className="inv-tabs" role="tablist" aria-label="نوع الفاتورة">
            <button
              type="button"
              role="tab"
              aria-selected={kind === 'invoice'}
              className={kind === 'invoice' ? 'on' : ''}
              onClick={() => { setKind('invoice'); setConfirmingSave(false); }}
            >
              فاتورة دين
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={kind === 'disbursement'}
              className={kind === 'disbursement' ? 'on' : ''}
              onClick={() => { setKind('disbursement'); setConfirmingSave(false); }}
            >
              فاتورة سداد
            </button>
          </div>

          <div className="inv-picker">
            <label htmlFor="inv-customer-search">العميل</label>
            <input
              id="inv-customer-search"
              className="inv-search"
              type="search"
              placeholder="ابحث باسم العميل أو رقمه"
              autoComplete="off"
              value={search}
              onFocus={() => setPickerOpen(true)}
              onChange={(e) => onSearch(e.target.value)}
            />
            {pickerOpen && options.length > 0 && (
              <div className="inv-options" role="listbox" aria-label="نتائج العملاء">
                {options.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    role="option"
                    aria-selected={c.id === customerId}
                    onClick={() => pickCustomer(c)}
                  >
                    <span>
                      {c.name} {customerNoLabel(c)}
                      {c.blocked && ' · موقوف'}
                    </span>
                    <b>{fmt(c.debt)}</b>
                  </button>
                ))}
              </div>
            )}
          </div>
          {hint && <p className="hint">{hint}</p>}

          <TextField
            label="القيمة"
            value={amount}
            onChange={(e) => { setAmount(e.target.value); setConfirmingSave(false); }}
            inputMode="decimal"
            dir="ltr"
            placeholder="0.00"
            autoComplete="off"
          />
          <div className="inv-keypad" role="group" aria-label="لوحة مفاتيح مبلغ الفاتورة">
            {keypadKeys.map((k) => (
              <button key={k} type="button" onClick={() => pressKey(k)}>
                {k}
              </button>
            ))}
            <button type="button" aria-label="حذف آخر رقم" onClick={() => pressKey('backspace')}>
              ⌫
            </button>
            <button type="button" onClick={() => pressKey('0')}>
              0
            </button>
            <button type="button" aria-label="فاصلة عشرية" onClick={() => pressKey('decimal')}>
              ٫
            </button>
          </div>

          <label className="inv-note-label">
            المشتريات / البيان
            <textarea
              className="inv-note"
              placeholder="مثال: 2 كيس سكر، 1 زيت"
              value={note}
              onChange={(e) => { setNote(e.target.value); setConfirmingSave(false); }}
            />
          </label>
          {confirmingSave && customer ? (
            <>
              <p className="hint">
                تأكيد حفظ {kind === 'disbursement' ? 'فاتورة سداد' : 'فاتورة دين'} بمبلغ{' '}
                {fmt(parseAmount(amount) ?? 0)} لحساب {customer.name}
                {note.trim() ? ` · البيان: ${note.trim()}` : ''}؟
              </p>
              <div className="inv-panel-btns">
                <Button type="button" disabled={busy} onClick={() => void onSave()}>
                  تأكيد الحفظ
                </Button>
                <Button type="button" variant="alt" disabled={busy} onClick={() => setConfirmingSave(false)}>
                  تراجع
                </Button>
              </div>
            </>
          ) : (
            <Button type="button" disabled={busy} onClick={requestSave}>
              حفظ الفاتورة
            </Button>
          )}
        </div>
      </Card>

      {notice && (
        <p className={notice.ok ? 'inv-notice ok' : 'error'} role="status">
          {notice.text}
        </p>
      )}

      <Card>
        <div className="stack">
          <h2 className="inv-h">أحدث الفواتير والتسديدات</h2>
          {movements === null && !loadError && <SkeletonRows />}
          {loadError && (
            <>
              <p className="error">تعذّر التحميل: {loadError}</p>
              <Button type="button" variant="alt" onClick={() => void load()}>
                إعادة المحاولة
              </Button>
            </>
          )}
          {movements !== null && movements.length === 0 && (
            <p className="hint">لا حركات بعد.</p>
          )}
          {(movements ?? []).map((m) => {
            const key = `${m.source}:${m.id}`;
            const isSelected = key === selectedKey;
            const isDebt = m.kind === 'invoice';
            return (
              <div key={key} className="inv-row-wrap">
                <button
                  type="button"
                  className="inv-row"
                  aria-expanded={isSelected}
                  onClick={() => {
                    setSelectedKey(isSelected ? null : key);
                    setAction(null);
                  }}
                >
                  <span className="inv-row-main">
                    <span>
                      {kindLabel(m)} #{m.id} · {m.customerName}
                      {m.voidedAt && ' · ملغاة'}
                      {m.editedAt && ' · معدلة'}
                    </span>
                    <span className="hint">{dt(m.createdAt)} · البائع: {m.sellerName}</span>
                  </span>
                  <b className={isDebt ? 'inv-debt' : 'inv-credit'}>{fmt(m.amount)}</b>
                </button>

                {isSelected && (
                  <div className="inv-panel stack">
                    <p className="hint">
                      العميل: {m.customerName} · البائع: {m.sellerName} · الحالة:{' '}
                      {m.voidedAt ? 'ملغاة' : 'نشطة'}
                      {m.note && ` · الملاحظة: ${m.note}`}
                      {m.voidedAt && m.voidReason && ` · سبب الإلغاء: ${m.voidReason}`}
                    </p>
                    {!m.voidedAt && !action && (
                      <div className="inv-panel-btns">
                        {isAdmin && (
                          <Button type="button" variant="alt" disabled={busy} onClick={() => openAction('edit', m)}>
                            تعديل
                          </Button>
                        )}
                        {m.customerId && (
                          <Button type="button" variant="alt" disabled={busy} onClick={() => openAction('pay', m)}>
                            تسديد دفعة
                          </Button>
                        )}
                        <Button type="button" variant="danger" disabled={busy} onClick={() => openAction('void', m)}>
                          {m.source === 'invoices' ? 'إلغاء الفاتورة' : 'إلغاء التسديد'}
                        </Button>
                      </div>
                    )}
                    {!m.voidedAt && action === 'edit' && (
                      <>
                        <p className="hint">
                          تأكيد حفظ تعديل {m.source === 'invoices' ? 'الفاتورة' : 'التسديد'} #{m.id}؟
                        </p>
                        <TextField
                          label={m.source === 'invoices' ? 'قيمة الفاتورة' : 'قيمة التسديد'}
                          value={actionAmount}
                          onChange={(e) => setActionAmount(e.target.value)}
                          inputMode="decimal"
                          dir="ltr"
                        />
                        <TextField
                          label={m.source === 'invoices' ? 'ملاحظة الفاتورة' : 'ملاحظة التسديد'}
                          value={actionNote}
                          onChange={(e) => setActionNote(e.target.value)}
                        />
                        <div className="inv-panel-btns">
                          <Button type="button" disabled={busy} onClick={() => void onAction()}>
                            حفظ التعديل
                          </Button>
                          <Button type="button" variant="alt" disabled={busy} onClick={() => setAction(null)}>
                            تراجع
                          </Button>
                        </div>
                      </>
                    )}
                    {!m.voidedAt && action === 'pay' && (
                      <>
                        <p className="hint">تسديد دفعة · العميل: {m.customerName}</p>
                        <TextField
                          label="المبلغ المستلَم"
                          value={actionAmount}
                          onChange={(e) => setActionAmount(e.target.value)}
                          inputMode="decimal"
                          dir="ltr"
                          placeholder="0.00"
                        />
                        <TextField
                          label="ملاحظة التسديد (اختياري)"
                          value={actionNote}
                          onChange={(e) => setActionNote(e.target.value)}
                          placeholder="بيان أو ملاحظة اختيارية"
                        />
                        <div className="inv-panel-btns">
                          <Button type="button" disabled={busy} onClick={() => void onAction()}>
                            حفظ التسديد
                          </Button>
                          <Button type="button" variant="alt" disabled={busy} onClick={() => setAction(null)}>
                            تراجع
                          </Button>
                        </div>
                      </>
                    )}
                    {!m.voidedAt && action === 'void' && (
                      <>
                        <p className="hint">
                          {m.source === 'invoices'
                            ? `إلغاء الفاتورة #${m.id}؟ سيعاد حساب رصيد العميل بناءً على إلغاء هذه الفاتورة.`
                            : `إلغاء التسديد #${m.id}؟ سيعاد حساب رصيد العميل بناءً على إلغاء هذا التسديد.`}
                        </p>
                        <TextField
                          label="سبب الإلغاء (اختياري)"
                          value={actionNote}
                          onChange={(e) => setActionNote(e.target.value)}
                          placeholder="اكتب سبب الإلغاء إن وجد"
                        />
                        <div className="inv-panel-btns">
                          <Button type="button" variant="danger" disabled={busy} onClick={() => void onAction()}>
                            تأكيد الإلغاء
                          </Button>
                          <Button type="button" variant="alt" disabled={busy} onClick={() => setAction(null)}>
                            تراجع
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {movements !== null && movements.length >= movementLimit && (
            <Button type="button" variant="alt" disabled={busy} onClick={() => setMovementLimit((n) => n + 50)}>
              عرض المزيد من الحركات الأقدم
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
