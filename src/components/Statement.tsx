import { useEffect, useMemo, useState } from 'react';
import { sb } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import type { Customer, Invoice, Payment, Profile } from '../lib/database.types';
import { SkeletonRows } from './ui';
import { saveReceiptImage, saveStatementImage, shareReceiptImage, shareStatementImage } from './imageReports';

export type StatementRow = { src: 'invoice' | 'payment'; id: number; date: string; title: string; note: string | null; seller: string; debit: number; credit: number; balance: number; voided: boolean };
const money = (n: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(Math.abs(n || 0));
const date = (v: string) => new Date(v).toLocaleString('ar', { dateStyle: 'short', timeStyle: 'short', hourCycle: 'h23' });
const escapeHash = (token: string) => `${location.origin}${import.meta.env.BASE_URL}statement.html#${encodeURIComponent(token)}`;

function buildRows(invoices: (Invoice & { profiles?: Pick<Profile, 'name'> | null })[], payments: (Payment & { profiles?: Pick<Profile, 'name'> | null })[]) {
  const rows: StatementRow[] = [
    ...invoices.map((r) => { const voided = Boolean(r.voided_at); const settlement = r.kind === 'disbursement'; return { src: 'invoice' as const, id: r.id, date: r.created_at, title: `${settlement ? 'فاتورة سداد' : 'فاتورة دين'} #${r.id}${voided ? ' (ملغاة)' : ''}`, note: voided && r.void_reason ? `${r.note || ''}${r.note ? ' — ' : ''}سبب الإلغاء: ${r.void_reason}` : r.note, seller: r.profiles?.name || '—', debit: voided || settlement ? 0 : Number(r.total) || 0, credit: voided || !settlement ? 0 : Number(r.total) || 0, balance: 0, voided }; }),
    ...payments.map((r) => { const voided = Boolean(r.voided_at); return { src: 'payment' as const, id: r.id, date: r.created_at, title: `إيصال قبض #${r.id}${voided ? ' (ملغى)' : ''}`, note: voided && r.void_reason ? `${r.note || ''}${r.note ? ' — ' : ''}سبب الإلغاء: ${r.void_reason}` : r.note, seller: r.profiles?.name || '—', debit: 0, credit: voided ? 0 : Number(r.amount) || 0, balance: 0, voided }; }),
  ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime() || (a.src === 'invoice' ? -1 : 1) || a.id - b.id);
  let balance = 0;
  return rows.map((r) => { balance = Math.round((balance + r.debit - r.credit) * 100) / 100; return { ...r, balance }; });
}

export function Statement() {
  const { profile } = useAuth();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerId, setCustomerId] = useState('');
  const [rows, setRows] = useState<StatementRow[]>([]);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [link, setLink] = useState('');
  const [linkState, setLinkState] = useState('');
  const [working, setWorking] = useState(false);
  const [fullMode, setFullMode] = useState(true);
  const [shareHint, setShareHint] = useState('');

  useEffect(() => { void sb.from('customers').select('*').order('name').then(({ data, error: e }) => { if (e) setError(e.message); else setCustomers(data || []); }); }, []);
  useEffect(() => {
    if (!customerId) { setCustomer(null); setRows([]); setLink(''); setLinkState(''); return; }
    const c = customers.find((x) => String(x.id) === customerId) || null; setCustomer(c); setLoading(true); setError(''); setLink('');
    void Promise.all([
      sb.from('invoices').select('*,profiles!invoices_created_by_fkey(name)').eq('customer_id', customerId).order('created_at', { ascending: true }).order('id', { ascending: true }),
      sb.from('payments').select('*,profiles!payments_created_by_fkey(name)').eq('customer_id', customerId).order('created_at', { ascending: true }).order('id', { ascending: true }),
    ]).then(([inv, pay]) => { if (inv.error || pay.error) setError(inv.error?.message || pay.error?.message || 'تعذّر تحميل الكشف'); else setRows(buildRows((inv.data || []) as unknown as (Invoice & { profiles?: Pick<Profile, 'name'> | null })[], (pay.data || []) as unknown as (Payment & { profiles?: Pick<Profile, 'name'> | null })[])); }).finally(() => setLoading(false));
  }, [customerId, customers]);
  useEffect(() => { if (!customerId || profile?.role !== 'admin') return; void sb.from('customer_access_tokens').select('created_at,last_used_at').eq('customer_id', customerId).is('revoked_at', null).maybeSingle().then(({ data, error: e }) => { setLinkState(e ? 'تعذّر التحقق من الرابط' : data ? `يوجد رابط فعّال منذ ${date(data.created_at)}` : 'لا يوجد رابط فعّال'); }); }, [customerId, profile?.role]);
  const shortRows = useMemo(() => { let cut = -1; rows.forEach((r, i) => { if (!r.voided && r.credit > 0) cut = i; }); const settlement = cut >= 0 ? rows[cut] : undefined; if (!settlement) return rows; const opening: StatementRow = { src: 'payment', id: -1, date: settlement.date, title: 'رصيد مرحّل بعد آخر دفعة', note: null, seller: '—', debit: 0, credit: 0, balance: settlement.balance, voided: false }; return [opening, ...rows.slice(cut + 1)]; }, [rows]);
  const visibleRows = fullMode ? rows : shortRows;
  const final = visibleRows.at(-1)?.balance || 0;
  const statementText = useMemo(() => visibleRows.map((r) => `${r.title} | ${date(r.date)} | ${r.balance}`).join('\n'), [visibleRows]);
  const print = () => { const w = window.open('', '_blank', 'noopener,noreferrer'); if (!w) return; w.document.write(`<html dir="rtl"><head><title>كشف حساب ${customer?.name || ''}</title><style>body{font-family:Arial;padding:24px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ccc;padding:8px;text-align:right}.total{font-size:20px;font-weight:bold;margin:16px 0}</style></head><body><h1>${fullMode ? 'كشف حساب كامل' : 'كشف حساب منذ آخر دفعة'}</h1><h2>${customer?.name || ''}</h2><div class="total">الرصيد النهائي: ${money(final)}</div><table><tr><th>الحركة</th><th>التاريخ</th><th>البائع</th><th>مدين</th><th>دائن</th><th>الرصيد</th></tr>${visibleRows.map((r) => `<tr><td>${r.title}</td><td>${date(r.date)}</td><td>${r.seller}</td><td>${r.debit ? money(r.debit) : '—'}</td><td>${r.credit ? money(r.credit) : '—'}</td><td>${money(r.balance)}</td></tr>`).join('')}</table><script>window.print()<\/script></body></html>`); w.document.close(); };
  const generateLink = async () => { if (!customerId || profile?.role !== 'admin') return; setWorking(true); setError(''); const { data, error: e } = await sb.rpc('create_customer_token', { p_customer_id: customerId }); setWorking(false); if (e || !data) { setError(e?.message || 'تعذّر توليد الرابط'); return; } setLink(escapeHash(data)); setLinkState('يوجد رابط فعّال الآن · يظهر الرمز مرة واحدة'); };
  const revokeLink = async () => { if (!customerId || profile?.role !== 'admin' || !window.confirm('إلغاء الرابط الحالي؟')) return; setWorking(true); const { error: e } = await sb.rpc('revoke_customer_token', { p_customer_id: customerId }); setWorking(false); if (e) setError(e.message); else { setLink(''); setLinkState('أُلغي الرابط'); } };
  return <section className="statement-screen">
    <div className="card"><h2>كشف الحساب</h2><p className="hint">قراءة الحركات كاملة مع الرصيد المرحّل، والطباعة، والرابط السري للعميل.</p><label className="field">اختر العميل<select value={customerId} onChange={(e) => setCustomerId(e.target.value)}><option value="">اختر عميلًا…</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.customer_no ? ` · ${c.customer_no}` : ''}</option>)}</select></label></div>
    {error && <p className="error">{error}</p>}
    {shareHint && <p className="hint">{shareHint}</p>}
    {customer && <><div className="card statement-head"><div><h2>{customer.name}</h2><p className="hint">{customer.phone || 'بدون هاتف'}{customer.blocked ? ' · موقوف' : ''}</p></div><strong className={final > 0 ? 'debt' : 'credit'}>{money(final)}</strong></div>
      <div className="statement-actions"><button className="btn" disabled={loading || !rows.length} onClick={print}>طباعة الكشف</button><button className="btn" disabled={loading || !visibleRows.length} onClick={() => void saveStatementImage(customer, visibleRows, !fullMode)}>حفظ الكشف كصورة</button><button className="btn alt" disabled={loading || !visibleRows.length} onClick={() => void shareStatementImage(customer, visibleRows, !fullMode).then(setShareHint)}>مشاركة الكشف واتساب</button><button className="btn alt" disabled={loading} onClick={() => setFullMode(!fullMode)}>{fullMode ? 'عرض منذ آخر دفعة' : 'عرض الكشف الكامل'}</button><button className="btn alt" disabled={loading} onClick={() => navigator.clipboard.writeText(statementText)}>نسخ الحركات</button></div>
      <div className="stack">{loading ? <SkeletonRows /> : visibleRows.length ? [...visibleRows].reverse().map((r) => <article className={`card tx-row ${r.voided ? 'voided' : ''}`} key={`${r.src}-${r.id}-${r.date}`}><div className="tx-title"><b>{r.title}</b><b className={r.credit ? 'credit' : r.debit ? 'debt' : ''}>{r.credit ? `− ${money(r.credit)}` : r.debit ? `+ ${money(r.debit)}` : '—'}</b></div><div className="hint">{date(r.date)} · {r.seller}</div>{r.note && <div>{r.note}</div>}<div className="run">الرصيد بعد الحركة: <b>{money(r.balance)}</b></div>{r.id >= 0 && !r.voided && <><button className="btn alt" onClick={() => void saveReceiptImage(customer, r)}>حفظ {r.src === 'payment' ? 'الإيصال' : 'الفاتورة'} كصورة</button><button className="btn alt" onClick={() => void shareReceiptImage(customer, r).then(setShareHint)}>مشاركة واتساب</button></>}</article>) : <div className="card hint">لا توجد حركات لهذا العميل.</div>}</div>
      {profile?.role === 'admin' && <div className="card link-card"><h3>الرابط السري للعميل</h3><p className="hint">محمي بصلاحيات المدير في الخادم. توليد رابط جديد يلغي الرابط السابق.</p><p className="hint">{linkState}</p>{link && <input className="link-input" readOnly value={link} onFocus={(e) => e.currentTarget.select()} />}{link && <button className="btn alt" onClick={() => navigator.clipboard.writeText(link)}>نسخ الرابط</button>}<button className="btn" disabled={working} onClick={generateLink}>{linkState.startsWith('يوجد') ? 'توليد رابط جديد' : 'توليد رابط'}</button>{linkState.startsWith('يوجد') && <button className="btn del" disabled={working} onClick={revokeLink}>إلغاء الرابط</button>}</div>}
    </>}
  </section>;
}
