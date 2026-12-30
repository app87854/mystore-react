import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../lib/auth';
import { Button, Card, SkeletonRows, TextField } from '../../components/ui';
import {
  addCustomer,
  customerMatchesSearch,
  customerNoLabel,
  deleteCustomer,
  fetchCustomers,
  fmt,
  parseNum,
  renameCustomer,
  setCreditLimit,
  setCustomerBlocked,
} from './api';
import type { CustomerBalance, WriteResult } from './api';
import './customers.css';
import { subscribeStoreTables } from '../../lib/realtime';

const coll = new Intl.Collator('ar', { numeric: true, sensitivity: 'base' });
const PAGE = 10;

type SortMode = 'number' | 'debt-desc';
type PanelAction = 'rename' | 'limit' | 'block' | 'delete' | null;

interface Props {
  /** بيانات وهمية للمعاينة فقط؛ الهيكل لا يمررها فلا تظهر في الإنتاج. */
  demoCustomers?: CustomerBalance[];
  demoIsAdmin?: boolean;
  onOpenCustomer?: ((customerId: string) => void) | undefined;
}

export function CustomersPage({ demoCustomers, demoIsAdmin, onOpenCustomer }: Props) {
  const { profile } = useAuth();
  const isAdmin = demoCustomers ? (demoIsAdmin ?? false) : profile?.role === 'admin';

  const [customers, setCustomers] = useState<CustomerBalance[] | null>(
    demoCustomers ?? null,
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('number');
  const [shown, setShown] = useState(PAGE);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [action, setAction] = useState<PanelAction>(null);
  const [actionValue, setActionValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const [newName, setNewName] = useState('');
  const [newLimit, setNewLimit] = useState('0');
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    if (demoCustomers) return;
    setLoadError(null);
    try {
      setCustomers(await fetchCustomers());
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : String(e));
    }
  }, [demoCustomers]);

  useEffect(() => {
    void load();
    if (demoCustomers) return;
    return subscribeStoreTables('customers-live', () => void load());
  }, [load, demoCustomers]);

  const visible = useMemo(() => {
    const all = customers ?? [];
    const matching = debouncedQuery
      ? all.filter((c) => customerMatchesSearch(c, debouncedQuery))
      : all;
    return [...matching].sort((a, b) => {
      const numberDiff = Number(a.customer_no) - Number(b.customer_no);
      if (sortMode === 'debt-desc') {
        const debtDiff = Number(b.debt || 0) - Number(a.debt || 0);
        if (debtDiff) return debtDiff;
      }
      return numberDiff || coll.compare(a.name || '', b.name || '');
    });
  }, [customers, debouncedQuery, sortMode]);

  const totalDebt = useMemo(
    () => (customers ?? []).reduce((s, c) => s + Number(c.debt || 0), 0),
    [customers],
  );

  const selected = (customers ?? []).find((c) => c.id === selectedId) ?? null;
  const shownCount = Math.min(visible.length, shown);

  function onSearch(value: string) {
    setQuery(value);
    setShown(PAGE);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => setDebouncedQuery(value), 120);
  }

  function toggleSort() {
    setSortMode((m) => (m === 'debt-desc' ? 'number' : 'debt-desc'));
    setShown(PAGE);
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
    setNotice({ text: successText, ok: true });
    setAction(null);
    await load();
    return true;
  }

  async function onAdd() {
    const name = newName.trim();
    if (!name) {
      setNotice({ text: 'أدخل اسم العميل', ok: false });
      return;
    }
    if (!newLimit.trim()) {
      setNotice({ text: 'أدخل حد الائتمان، أو اكتب 0 إن كان بلا حد', ok: false });
      return;
    }
    const creditLimit = parseNum(newLimit);
    if (!(creditLimit >= 0 && creditLimit < 10000000)) {
      setNotice({ text: 'قيمة حد الائتمان غير صحيحة', ok: false });
      return;
    }
    if (await run(addCustomer(name, creditLimit), 'تمت إضافة العميل')) {
      setNewName('');
      setNewLimit('0');
    }
  }

  async function onAction() {
    if (!selected || !action) return;
    if (action === 'rename') {
      const name = actionValue.trim();
      if (!name) {
        setNotice({ text: 'الاسم غير صحيح', ok: false });
        return;
      }
      await run(renameCustomer(selected.id, name), 'تم تعديل الاسم');
    } else if (action === 'limit') {
      if (!actionValue.trim()) {
        setNotice({ text: 'أدخل حد الائتمان، أو اكتب 0 إن كان بلا حد', ok: false });
        return;
      }
      const limit = parseNum(actionValue);
      if (!(limit >= 0 && limit < 10000000)) {
        setNotice({ text: 'قيمة حد الائتمان غير صحيحة', ok: false });
        return;
      }
      await run(setCreditLimit(selected.id, limit), 'تم تعديل الحد');
    } else if (action === 'block') {
      const block = !selected.blocked;
      await run(
        setCustomerBlocked(selected.id, block),
        block ? 'تم إيقاف العميل' : 'تم إلغاء الإيقاف',
      );
    } else if (action === 'delete') {
      if (await run(deleteCustomer(selected.id), 'تم حذف العميل')) {
        setSelectedId(null);
      }
    }
  }

  function openAction(next: PanelAction, c: CustomerBalance) {
    setAction(next);
    setActionValue(
      next === 'rename' ? c.name : next === 'limit' ? String(c.credit_limit ?? 0) : '',
    );
    setNotice(null);
  }

  return (
    <div className="stack">
      <Card>
        <div className="cust-total">
          <span>إجمالي الديون</span>
          <b>{fmt(totalDebt)}</b>
        </div>
      </Card>

      <Card>
        <div className="stack">
          <h2 className="cust-h">إضافة عميل</h2>
          <TextField
            label="اسم العميل"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            autoComplete="off"
          />
          <TextField
            label="حد الائتمان (0 = بلا حد)"
            value={newLimit}
            onChange={(e) => setNewLimit(e.target.value)}
            inputMode="decimal"
            dir="ltr"
          />
          <Button type="button" disabled={busy} onClick={() => void onAdd()}>
            إضافة العميل
          </Button>
        </div>
      </Card>

      <Card>
        <div className="cust-search-head">
          <label htmlFor="customer-search">بحث عن عميل</label>
          <button
            type="button"
            className="cust-sort"
            aria-pressed={sortMode === 'debt-desc'}
            aria-label={
              sortMode === 'debt-desc'
                ? 'الترتيب الحالي: أعلى رصيد دين. اضغط للتبديل إلى الرقم التسلسلي'
                : 'الترتيب الحالي: الرقم التسلسلي. اضغط للتبديل إلى أعلى رصيد دين'
            }
            onClick={toggleSort}
          >
            <span aria-hidden="true">↕</span>
            <span>{sortMode === 'debt-desc' ? 'أعلى دين' : 'الرقم'}</span>
          </button>
        </div>
        <input
          id="customer-search"
          className="cust-search"
          type="search"
          placeholder="ابحث باسم العميل أو رقمه"
          autoComplete="off"
          aria-label="بحث عن عميل"
          value={query}
          onChange={(e) => onSearch(e.target.value)}
        />
      </Card>

      {notice && (
        <p className={notice.ok ? 'cust-notice ok' : 'error'} role="status">
          {notice.text}
        </p>
      )}

      {customers === null && !loadError && <SkeletonRows />}
      {loadError && (
        <Card>
          <p className="error">تعذّر تحميل العملاء: {loadError}</p>
          <Button type="button" variant="alt" onClick={() => void load()}>
            إعادة المحاولة
          </Button>
        </Card>
      )}

      {customers !== null && visible.length === 0 && (
        <p className="hint cust-empty">
          {debouncedQuery
            ? 'لا يوجد عميل مطابق للبحث.'
            : 'لا يوجد عملاء. أضف أول عميل من نموذج الإضافة أعلاه.'}
        </p>
      )}

      {visible.slice(0, shownCount).map((c) => {
        const debt = Number(c.debt);
        const no = customerNoLabel(c);
        const balanceClass = debt > 0 ? 'debt' : debt < 0 ? 'credit' : 'ok';
        const isSelected = c.id === selectedId;
        return (
          <div key={c.id} className="cust-card">
            <button
              type="button"
              className="cust-card-main"
              aria-expanded={isSelected}
              onClick={() => {
                setSelectedId(isSelected ? null : c.id);
                setAction(null);
              }}
            >
              <span className="cust-top">
                <span className="cust-name">
                  {c.name}
                  {no && (
                    <>
                      {' '}
                      <bdi dir="ltr">{no}</bdi>
                    </>
                  )}
                  {c.blocked && <span className="cust-blocked"> · موقوف</span>}
                </span>
                <span className={`cust-debt ${balanceClass}`}>{fmt(debt)}</span>
              </span>
              <span className="cust-meta">
                حد الائتمان: {Number(c.credit_limit) > 0 ? fmt(c.credit_limit) : 'بلا حد'}
                {Number(c.credit_limit) > 0 &&
                  ` · المتاح ${fmt(Number(c.credit_limit) - debt)}`}
              </span>
            </button>

            {isSelected && (
              <div className="cust-actions">
                {onOpenCustomer && (
                  <Button type="button" disabled={busy} onClick={() => onOpenCustomer(c.id)}>
                    ملف العميل
                  </Button>
                )}
                {isAdmin && <>
                <Button type="button" variant="alt" disabled={busy} onClick={() => openAction('rename', c)}>
                  تعديل الاسم
                </Button>
                <Button type="button" variant="alt" disabled={busy} onClick={() => openAction('limit', c)}>
                  تعديل الحد
                </Button>
                <Button
                  type="button"
                  variant={c.blocked ? 'alt' : 'danger'}
                  disabled={busy}
                  onClick={() => openAction('block', c)}
                >
                  {c.blocked ? 'إلغاء الإيقاف' : 'إيقاف العميل'}
                </Button>
                <Button type="button" variant="danger" disabled={busy} onClick={() => openAction('delete', c)}>
                  حذف العميل
                </Button>
                </>}
              </div>
            )}

            {isSelected && isAdmin && action && (
              <div className="cust-panel stack">
                {action === 'rename' && (
                  <TextField
                    label="الاسم الجديد للعميل"
                    value={actionValue}
                    onChange={(e) => setActionValue(e.target.value)}
                    autoComplete="off"
                  />
                )}
                {action === 'limit' && (
                  <TextField
                    label="حد الائتمان الجديد (0 = بلا حد)"
                    value={actionValue}
                    onChange={(e) => setActionValue(e.target.value)}
                    inputMode="decimal"
                    dir="ltr"
                  />
                )}
                {action === 'block' && (
                  <p className="hint">
                    {c.blocked
                      ? `السماح بإضافة دين على «${c.name}» من جديد؟`
                      : `إيقاف «${c.name}»؟ لن يمكن زيادة دينه، ويبقى السداد مسموحًا.`}
                  </p>
                )}
                {action === 'delete' && (
                  <p className="hint">
                    حذف العميل «{c.name}» نهائيًا؟ لا يُحذف إلا عميل بلا أي حركات مسجّلة.
                  </p>
                )}
                <div className="cust-panel-btns">
                  <Button
                    type="button"
                    variant={action === 'delete' || (action === 'block' && !c.blocked) ? 'danger' : 'primary'}
                    disabled={busy}
                    onClick={() => void onAction()}
                  >
                    {action === 'rename' && 'حفظ الاسم'}
                    {action === 'limit' && 'حفظ الحد'}
                    {action === 'block' && (c.blocked ? 'إلغاء الإيقاف' : 'إيقاف')}
                    {action === 'delete' && 'حذف العميل'}
                  </Button>
                  <Button type="button" variant="alt" disabled={busy} onClick={() => setAction(null)}>
                    تراجع
                  </Button>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {visible.length > shownCount && (
        <Button
          type="button"
          variant="alt"
          className="btn-block"
          onClick={() => setShown(shownCount + PAGE)}
        >
          عرض المزيد ({visible.length - shownCount} متبقٍ)
        </Button>
      )}
    </div>
  );
}
