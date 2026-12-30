import type { SupabaseClient } from '@supabase/supabase-js';
import { sb } from '../../lib/supabase';

// أنواع محلية لقسم العملاء حتى يولَّد ملف الأنواع آليًا من القاعدة الحية،
// كما فعل محور الرئيسية والحركات. العرض والدوال مؤكدة من بنية الإنتاج
// المستبطنة في بيئة الاختبار (schema.sql).
export type CustomerBalance = {
  id: string;
  name: string;
  customer_no: number | null;
  debt: number;
  credit_limit: number;
  phone: string | null;
  blocked: boolean;
};

type CustomersDatabase = {
  __InternalSupabase: { PostgrestVersion: '12' };
  public: {
    Tables: {
      customers: {
        Row: { id: string; credit_limit: number };
        Insert: { id?: string; credit_limit?: number };
        Update: { credit_limit?: number };
        Relationships: [];
      };
    };
    Views: {
      customer_balances: { Row: CustomerBalance; Relationships: [] };
    };
    Functions: {
      add_customer: {
        Args: { p_name: string; p_credit_limit: number; p_request_id: string };
        Returns: string;
      };
      rename_customer: { Args: { p_id: string; p_name: string }; Returns: undefined };
      set_customer_blocked: {
        Args: { p_id: string; p_blocked: boolean };
        Returns: undefined;
      };
      delete_customer: { Args: { p_id: string }; Returns: undefined };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

const db = sb as unknown as SupabaseClient<CustomersDatabase>;

/* منع تكرار العمليات: مفتاح طلب واحد لكل محاولة مقصودة، كما في
   التطبيق الحالي (js/actions.js). إعادة الإرسال بنفس البيانات تستعمل
   المفتاح نفسه فيعيد الخادم العملية السابقة بدل إنشاء ثانية؛ وتغيير
   البيانات أو نجاح العملية يولّد مفتاحًا جديدًا. لا إعادة تلقائية أبدًا:
   عند غموض النتيجة (انقطاع شبكة أو مهلة) نُعلم المستخدم ليتحقق. */
const pendingKeys = new Map<string, { fingerprint: string; key: string }>();

function requestKey(scope: string, payload: unknown): string {
  const fingerprint = JSON.stringify(payload);
  const current = pendingKeys.get(scope);
  if (current && current.fingerprint === fingerprint) return current.key;
  const key = crypto.randomUUID();
  pendingKeys.set(scope, { fingerprint, key });
  return key;
}

function clearRequestKey(scope: string): void {
  pendingKeys.delete(scope);
}

export const UNCERTAIN_MSG = 'النتيجة غير مؤكدة، تحقق من القائمة قبل إعادة الإرسال';

function isUncertain(error: unknown): boolean {
  const m = error instanceof Error ? error.message : String(error ?? '');
  return /abort|timeout|timed out|failed to fetch|network|load failed/i.test(m);
}

function timeoutSignal(ms: number): AbortSignal {
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

export type WriteResult = { ok: true } | { ok: false; message: string };

async function runWrite(
  call: () => PromiseLike<{ error: { message: string } | null }>,
  scope?: string,
): Promise<WriteResult> {
  let error: { message: string } | null;
  try {
    ({ error } = await call());
  } catch (e) {
    return { ok: false, message: isUncertain(e) ? UNCERTAIN_MSG : String(e) };
  }
  if (error) {
    return { ok: false, message: isUncertain(error) ? UNCERTAIN_MSG : error.message };
  }
  if (scope) clearRequestKey(scope);
  return { ok: true };
}

export async function fetchCustomers(): Promise<CustomerBalance[]> {
  const { data, error } = await db
    .from('customer_balances')
    .select('id,name,customer_no,debt,credit_limit,phone,blocked')
    .order('name')
    .abortSignal(timeoutSignal(15000));
  if (error) throw new Error(error.message);
  return (data ?? []).map((c) => ({
    ...c,
    debt: Number(c.debt ?? 0),
    credit_limit: Number(c.credit_limit ?? 0),
  }));
}

export function addCustomer(name: string, creditLimit: number): Promise<WriteResult> {
  const key = requestKey('customer', { name, credit_limit: creditLimit });
  return runWrite(
    () =>
      db
        .rpc('add_customer', {
          p_name: name,
          p_credit_limit: creditLimit,
          p_request_id: key,
        })
        .abortSignal(timeoutSignal(20000)),
    'customer',
  );
}

export function renameCustomer(id: string, name: string): Promise<WriteResult> {
  return runWrite(() =>
    db.rpc('rename_customer', { p_id: id, p_name: name }).abortSignal(timeoutSignal(20000)),
  );
}

// تعديل الحد تحديث مباشر كما في الحالي؛ سياسة RLS «edit» تشترط المدير
// في الخادم، فإخفاء الزر في الواجهة ليس الحماية الوحيدة.
export function setCreditLimit(id: string, limit: number): Promise<WriteResult> {
  return runWrite(() =>
    db
      .from('customers')
      .update({ credit_limit: Math.round(limit * 100) / 100 })
      .eq('id', id)
      .abortSignal(timeoutSignal(20000)),
  );
}

export function setCustomerBlocked(id: string, blocked: boolean): Promise<WriteResult> {
  return runWrite(() =>
    db
      .rpc('set_customer_blocked', { p_id: id, p_blocked: blocked })
      .abortSignal(timeoutSignal(20000)),
  );
}

export function deleteCustomer(id: string): Promise<WriteResult> {
  return runWrite(() =>
    db.rpc('delete_customer', { p_id: id }).abortSignal(timeoutSignal(20000)),
  );
}

/* تنسيق الدينار كما في js/util.js الحالي حرفيًا. */
export function dinarWord(n: number, oblique = false): string {
  const v = Math.round(Math.abs(Number(n) || 0) * 100) / 100;
  const int = Math.floor(v);
  const r = int % 100;
  const hasFrac = v % 1 !== 0;
  if (hasFrac) return 'دينار';
  if (v === 2) return oblique ? 'دينارين' : 'ديناران';
  if (r === 2) return 'دينار';
  if (r >= 3 && r <= 10) return 'دنانير';
  if (r >= 11 && r <= 99) return 'دينارًا';
  return 'دينار';
}

export function fmt(n: number): string {
  return (
    new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(Number(n) || 0) +
    ' ' +
    dinarWord(n)
  );
}

/* تحويل الأرقام العربية والمشرقية كما في js/util.js الحالي. */
export function parseNum(s: string): number {
  return Number(
    String(s ?? '')
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/٫/g, '.')
      .replace(/[٬,\s]/g, ''),
  );
}

/* بحث العملاء كما في js/render.js الحالي حرفيًا. */
export function normalizeCustomerSearch(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLocaleLowerCase('ar')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/^#\s*/, '')
    .trim();
}

export function customerMatchesSearch(c: CustomerBalance, query: string): boolean {
  const q = normalizeCustomerSearch(query);
  if (!q) return true;
  const name = normalizeCustomerSearch(c.name || '');
  const number = normalizeCustomerSearch(c.customer_no ?? '');
  return name.includes(q) || (!!number && number.startsWith(q));
}

export function customerNoLabel(c: CustomerBalance): string {
  const n = Number(c.customer_no);
  return Number.isSafeInteger(n) && n > 0 ? `#${n}` : '';
}
