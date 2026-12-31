import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sb } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import type { Customer, Invoice, Payment, Profile } from '../lib/database.types';
import { subscribeStoreTables } from '../lib/realtime';
import { buildStatementRows, shortStatementRows } from '../lib/statementLogic';
import type { StatementRow } from '../lib/statementLogic';
import { SkeletonRows } from './ui';
import { parseAmount, updateMovement, voidMovement } from '../features/invoices-payments/api';
import type { Movement } from '../features/invoices-payments/api';
import {
  saveReceiptImage,
  saveStatementImage,
  shareReceiptImage,
  shareStatementImage,
  waNumber,
} from './imageReports';

export type { StatementRow } from '../lib/statementLogic';

const PAGE = 1000;
const money = (n: number) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(Math.abs(n || 0));
const date = (v: string) =>
  new Date(v).toLocaleString('ar', {
    dateStyle: 'short',
    timeStyle: 'short',
    hourCycle: 'h23',
    timeZone: 'Africa/Tripoli',
  });
// داخل تطبيق أندرويد المغلّف يكون الأصل محليًا، فرابط العميل يجب أن
// يشير لصفحة الويب المنشورة لا لعنوان الغلاف.
const customerLink = (token: string) => {
  const local =
    location.hostname === 'localhost' || location.protocol === 'capacitor:';
  const base = local
    ? 'https://app87854.github.io/mystore-react/'
    : `${location.origin}${import.meta.env.BASE_URL}`;
  return `${base}statement.html#${encodeURIComponent(token)}`;
};
const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

type WithSeller<T> = T & { profiles?: Pick<Profile, 'name'> | null };

/** جلب كل صفحات جدول عميل كما fetchAll في النسخة الحية، حتى لا يُقتطع الكشف عند حد الخادم. */
async function fetchAll<T>(table: 'invoices' | 'payments', customerId: string): Promise<T[]> {
  const out: T[] = [];
  let from = 0;
  let count: number | null = null;
  for (let guard = 0; guard < 1000; guard++) {
    const { data, error, count: c } = await sb
      .from(table)
      .select(`*,profiles!${table}_created_by_fkey(name)`, { count: 'exact' })
      .eq('customer_id', customerId)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    if (c != null) count = c;
    const rows = (data || []) as unknown as T[];
    out.push(...rows);
    from += rows.length;
    if (!rows.length) break;
    if (count != null ? from >= count : rows.length < PAGE) break;
  }
  if (count != null && out.length < count) {
    throw new Error('كشف الحساب أطول من الحد المسموح — قد ينقص جزء من الحركات');
  }
  return out;
}

export function Statement({
  initialCustomerId,
  embedded = false,
  onMovementsChanged,
}: {
  initialCustomerId?: string;
  embedded?: boolean;
  /** يُستدعى بعد نجاح تعديل أو إلغاء حركة، ليعيد ملف العميل تحميل رصيده فورًا دون انتظار التحديث اللحظي. */
  onMovementsChanged?: () => void;
}) {
  const { profile } = useAuth();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerId, setCustomerId] = useState(initialCustomerId ?? '');
  const [loadedCustomerId, setLoadedCustomerId] = useState('');
  const [rows, setRows] = useState<StatementRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [link, setLink] = useState('');
  const [linkCustomerId, setLinkCustomerId] = useState('');
  const [linkState, setLinkState] = useState('');
  const [working, setWorking] = useState(false);
  const [fullMode, setFullMode] = useState(true);
  const [shareHint, setShareHint] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);
  const customerIdRef = useRef(customerId);
  customerIdRef.current = customerId;
  const requestSeq = useRef(0);
  const prevCustomerRef = useRef<string | null>(null);
  const loadedRef = useRef('');
  const [rowAction, setRowAction] = useState<{ key: string; type: 'edit' | 'void' } | null>(null);
  const [rowAmount, setRowAmount] = useState('');
  const [rowNote, setRowNote] = useState('');
  const [rowBusy, setRowBusy] = useState(false);
  const [rowNotice, setRowNotice] = useState('');

  useEffect(() => {
    if (initialCustomerId) setCustomerId(initialCustomerId);
  }, [initialCustomerId]);

  const loadCustomers = useCallback(async () => {
    const { data, error: e } = await sb.from('customers').select('*').order('name');
    if (e) setError(e.message);
    else setCustomers(data || []);
  }, []);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  useEffect(
    () =>
      subscribeStoreTables(`statement-live-${embedded ? 'profile' : 'screen'}`, () => {
        void loadCustomers();
        setReloadNonce((n) => n + 1);
      }),
    [embedded, loadCustomers],
  );

  const customer = customers.find((x) => String(x.id) === customerId) || null;
  const rowsReady = Boolean(customerId) && loadedCustomerId === customerId && !loading;

  useEffect(() => {
    const seq = ++requestSeq.current;
    // التحديث اللحظي يعيد الجلب دون مسح الرابط المعروض مرة واحدة أو الصفوف؛
    // المسح عند تبديل العميل فقط، كما يحتفظ الأصل بالرابط.
    const customerChanged = prevCustomerRef.current !== customerId;
    prevCustomerRef.current = customerId;
    if (customerChanged) {
      setRows([]);
      setLoadedCustomerId('');
      loadedRef.current = '';
      setLink('');
      setLinkCustomerId('');
      setLinkState('');
      setShareHint('');
      setRowAction(null);
      setRowNotice('');
    }
    if (!customerId) {
      setLoading(false);
      setError('');
      return;
    }
    if (loadedRef.current !== customerId) setLoading(true);
    void Promise.all([
      fetchAll<WithSeller<Invoice>>('invoices', customerId),
      fetchAll<WithSeller<Payment>>('payments', customerId),
    ])
      .then(([invoices, payments]) => {
        if (requestSeq.current !== seq || customerIdRef.current !== customerId) return;
        setRows(buildStatementRows(invoices, payments));
        setLoadedCustomerId(customerId);
        loadedRef.current = customerId;
        setError('');
      })
      .catch((e: unknown) => {
        if (requestSeq.current !== seq || customerIdRef.current !== customerId) return;
        if (loadedRef.current !== customerId) {
          setRows([]);
          setLoadedCustomerId('');
        }
        setError(e instanceof Error ? e.message : 'تعذّر تحميل الكشف');
      })
      .finally(() => {
        if (requestSeq.current === seq && customerIdRef.current === customerId) {
          setLoading(false);
        }
      });
  }, [customerId, reloadNonce]);

  useEffect(() => {
    if (!customerId || profile?.role !== 'admin') return;
    if (link && linkCustomerId === customerId) return;
    let alive = true;
    void sb
      .from('customer_access_tokens')
      .select('created_at,last_used_at')
      .eq('customer_id', customerId)
      .is('revoked_at', null)
      .maybeSingle()
      .then(({ data, error: e }) => {
        if (!alive || customerIdRef.current !== customerId) return;
        setLinkState(
          e
            ? 'تعذّر التحقق من الرابط'
            : data
              ? `يوجد رابط فعّال منذ ${date(data.created_at)}${data.last_used_at ? ` · آخر فتح ${date(data.last_used_at)}` : ' · لم يُفتح بعد'}`
              : 'لا يوجد رابط فعّال',
        );
      });
    return () => {
      alive = false;
    };
  }, [customerId, profile?.role, reloadNonce, link, linkCustomerId]);

  const shortRows = useMemo(() => shortStatementRows(rows), [rows]);
  const visibleRows = fullMode ? rows : shortRows;
  const final = rowsReady ? (visibleRows.at(-1)?.balance ?? 0) : 0;
  const statementText = useMemo(
    () => visibleRows.map((r) => `${r.title} | ${date(r.date)} | ${r.balance}`).join('\n'),
    [visibleRows],
  );

  const print = () => {
    if (!customer || !rowsReady) return;
    // بلا noopener حتى نستطيع كتابة مستند الطباعة في النافذة الجديدة.
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(
      `<html dir="rtl"><head><title>كشف حساب ${esc(customer.name)}</title><style>body{font-family:Arial;padding:24px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ccc;padding:8px;text-align:right}.total{font-size:20px;font-weight:bold;margin:16px 0}</style></head><body><h1>${fullMode ? 'كشف حساب كامل' : 'كشف حساب منذ آخر دفعة'}</h1><h2>${esc(customer.name)}</h2><div class="total">الرصيد النهائي: ${esc(money(final))}</div><table><tr><th>الحركة</th><th>البيان</th><th>التاريخ</th><th>البائع</th><th>مدين</th><th>دائن</th><th>الرصيد</th></tr>${visibleRows
        .map(
          (r) =>
            `<tr><td>${esc(r.title)}</td><td>${esc(r.note || '')}</td><td>${esc(date(r.date))}</td><td>${esc(r.seller)}</td><td>${r.debit ? esc(money(r.debit)) : '—'}</td><td>${r.credit ? esc(money(r.credit)) : '—'}</td><td>${esc(money(r.balance))}</td></tr>`,
        )
        .join('')}</table><script>window.print()<\/script></body></html>`,
    );
    w.document.close();
  };

  const generateLink = async () => {
    const targetId = customerId;
    if (!targetId || profile?.role !== 'admin' || working) return;
    setWorking(true);
    setError('');
    const { data, error: e } = await sb.rpc('create_customer_token', {
      p_customer_id: targetId,
    });
    setWorking(false);
    if (customerIdRef.current !== targetId) return;
    if (e || !data) {
      setError(e?.message || 'تعذّر توليد الرابط');
      return;
    }
    setLink(customerLink(data));
    setLinkCustomerId(targetId);
    setLinkState('يوجد رابط فعّال الآن · لم يُفتح بعد · يظهر الرمز مرة واحدة');
  };

  const revokeLink = async () => {
    const targetId = customerId;
    if (!targetId || profile?.role !== 'admin' || working || !window.confirm('إلغاء الرابط الحالي؟')) return;
    setWorking(true);
    const { error: e } = await sb.rpc('revoke_customer_token', { p_customer_id: targetId });
    setWorking(false);
    if (customerIdRef.current !== targetId) return;
    if (e) setError(e.message);
    else {
      setLink('');
      setLinkCustomerId('');
      setLinkState('لا يوجد رابط فعّال');
    }
  };

  const runRowAction = async (r: StatementRow) => {
    if (!rowAction || rowBusy) return;
    const movement: Movement = {
      source: r.src === 'invoice' ? 'invoices' : 'payments',
      id: r.id,
      kind: r.kind === 'settlement' ? 'disbursement' : r.kind === 'payment' ? 'payment' : 'invoice',
      customerId,
      customerName: customer?.name ?? '',
      amount: r.amount,
      note: r.note,
      createdAt: r.date,
      voidedAt: null,
      voidReason: null,
      editedAt: null,
      sellerName: r.seller,
    };
    setRowBusy(true);
    setRowNotice('');
    let result;
    if (rowAction.type === 'void') {
      result = await voidMovement(movement, rowNote);
    } else {
      const value = parseAmount(rowAmount);
      if (value === null) {
        setRowBusy(false);
        setRowNotice('القيمة غير صحيحة');
        return;
      }
      result = await updateMovement(movement, value, rowNote);
    }
    setRowBusy(false);
    if (!result.ok) {
      setRowNotice(result.message);
      return;
    }
    setRowAction(null);
    setRowNotice(rowAction.type === 'void' ? 'تم الإلغاء' : 'تم حفظ التعديل');
    setReloadNonce((n) => n + 1);
    onMovementsChanged?.();
  };

  const visibleLink = link && linkCustomerId === customerId ? link : '';
  const wa = customer && visibleLink
    ? (() => {
        const num = waNumber(customer.phone);
        const text = `السلام عليكم ${customer.name}، هذا رابط كشف حسابك عندنا، تستطيع فتحه في أي وقت لمعرفة رصيدك وحركاتك:\n${visibleLink}`;
        return `${num ? `https://wa.me/${num}` : 'https://wa.me/'}?text=${encodeURIComponent(text)}`;
      })()
    : '';

  return (
    <section className="statement-screen">
      {!embedded && (
        <div className="card">
          <h2>كشف الحساب</h2>
          <p className="hint">قراءة الحركات كاملة مع الرصيد المرحّل، والطباعة، والرابط السري للعميل.</p>
          <label className="field">
            اختر العميل
            <select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">اختر عميلًا…</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.customer_no ? ` · ${c.customer_no}` : ''}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {error && <p className="error">{error}</p>}
      {rowNotice && <p className="hint">{rowNotice}</p>}
      {shareHint && <p className="hint">{shareHint}</p>}
      {customer && (
        <>
          <div className="card statement-head">
            <div>
              <h2>{customer.name}</h2>
              <p className="hint">
                {customer.phone || 'بدون هاتف'}
                {customer.blocked ? ' · موقوف' : ''}
              </p>
            </div>
            <strong className={final > 0 ? 'debt' : 'credit'}>{rowsReady ? money(final) : '—'}</strong>
          </div>
          <div className="statement-actions">
            <button className="btn" disabled={!rowsReady || !rows.length} onClick={print}>
              طباعة الكشف
            </button>
            <button
              className="btn"
              disabled={!rowsReady || !visibleRows.length}
              onClick={() => void saveStatementImage(customer, visibleRows, !fullMode)}
            >
              حفظ الكشف كصورة
            </button>
            <button
              className="btn alt"
              disabled={!rowsReady || !visibleRows.length}
              onClick={() => void shareStatementImage(customer, visibleRows, !fullMode).then(setShareHint)}
            >
              مشاركة الكشف واتساب
            </button>
            <button className="btn alt" disabled={loading} onClick={() => setFullMode(!fullMode)}>
              {fullMode ? 'عرض منذ آخر دفعة' : 'عرض الكشف الكامل'}
            </button>
            <button
              className="btn alt"
              disabled={!rowsReady}
              onClick={() => navigator.clipboard.writeText(statementText)}
            >
              نسخ الحركات
            </button>
          </div>
          <div className="stack">
            {loading ? (
              <SkeletonRows />
            ) : error && !rowsReady ? (
              <div className="card hint">تعذّر تحميل كشف هذا العميل.</div>
            ) : rowsReady && visibleRows.length ? (
              [...visibleRows].reverse().map((r) => (
                <article
                  className={`card tx-row ${r.voided ? 'voided' : ''}`}
                  key={`${r.src}-${r.id}-${r.date}`}
                >
                  <div className="tx-title">
                    <b>{r.title}</b>
                    <b className={r.credit ? 'credit' : r.debit ? 'debt' : ''}>
                      {r.credit ? `− ${money(r.credit)}` : r.debit ? `+ ${money(r.debit)}` : '—'}
                    </b>
                  </div>
                  <div className="hint">
                    {date(r.date)} · {r.seller}
                  </div>
                  {r.note && <div>{r.note}</div>}
                  <div className="run">
                    الرصيد بعد الحركة: <b>{money(r.balance)}</b>
                  </div>
                  {r.id >= 0 && !r.voided && (
                    <>
                      <button className="btn alt" onClick={() => void saveReceiptImage(customer, r)}>
                        حفظ {r.kind === 'payment' ? 'الإيصال' : r.kind === 'settlement' ? 'فاتورة السداد' : 'الفاتورة'} كصورة
                      </button>
                      <button
                        className="btn alt"
                        onClick={() => void shareReceiptImage(customer, r).then(setShareHint)}
                      >
                        مشاركة واتساب
                      </button>
                      {profile?.role === 'admin' && (
                        <button
                          className="btn alt"
                          disabled={rowBusy}
                          onClick={() => {
                            setRowAction({ key: `${r.src}-${r.id}`, type: 'edit' });
                            setRowAmount(String(r.amount));
                            setRowNote(r.note ?? '');
                            setRowNotice('');
                          }}
                        >
                          تعديل
                        </button>
                      )}
                      <button
                        className="btn del"
                        disabled={rowBusy}
                        onClick={() => {
                          setRowAction({ key: `${r.src}-${r.id}`, type: 'void' });
                          setRowNote('');
                          setRowNotice('');
                        }}
                      >
                        {r.src === 'invoice' ? 'إلغاء الفاتورة' : 'إلغاء التسديد'}
                      </button>
                      {rowAction?.key === `${r.src}-${r.id}` && (
                        <div className="stack">
                          <p className="hint">
                            {rowAction.type === 'edit'
                              ? `تأكيد حفظ تعديل ${r.title}؟`
                              : `إلغاء ${r.title}؟ سيعاد حساب رصيد العميل بناءً على هذا الإلغاء.`}
                          </p>
                          {rowAction.type === 'edit' && (
                            <label className="field">
                              القيمة
                              <input
                                value={rowAmount}
                                onChange={(e) => setRowAmount(e.target.value)}
                                inputMode="decimal"
                                dir="ltr"
                              />
                            </label>
                          )}
                          <label className="field">
                            {rowAction.type === 'edit' ? 'الملاحظة' : 'سبب الإلغاء (اختياري)'}
                            <input value={rowNote} onChange={(e) => setRowNote(e.target.value)} />
                          </label>
                          <button className="btn" disabled={rowBusy} onClick={() => void runRowAction(r)}>
                            {rowAction.type === 'edit' ? 'حفظ التعديل' : 'تأكيد الإلغاء'}
                          </button>
                          <button className="btn alt" disabled={rowBusy} onClick={() => setRowAction(null)}>
                            تراجع
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </article>
              ))
            ) : (
              <div className="card hint">لا توجد حركات لهذا العميل.</div>
            )}
          </div>
          {profile?.role === 'admin' && (
            <div className="card link-card">
              <h3>الرابط السري للعميل</h3>
              <p className="hint">محمي بصلاحيات المدير في الخادم. توليد رابط جديد يلغي الرابط السابق.</p>
              <p className="hint">{linkState}</p>
              {visibleLink && (
                <input
                  className="link-input"
                  readOnly
                  value={visibleLink}
                  onFocus={(e) => e.currentTarget.select()}
                />
              )}
              {visibleLink && (
                <button className="btn alt" onClick={() => navigator.clipboard.writeText(visibleLink)}>
                  نسخ الرابط
                </button>
              )}
              {wa && (
                <a className="btn" href={wa} target="_blank" rel="noopener noreferrer">
                  إرسال واتساب
                </a>
              )}
              <button className="btn" disabled={working} onClick={generateLink}>
                {linkState.startsWith('يوجد') ? 'توليد رابط جديد' : 'توليد رابط'}
              </button>
              {linkState.startsWith('يوجد') && (
                <button className="btn del" disabled={working} onClick={revokeLink}>
                  إلغاء الرابط
                </button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
