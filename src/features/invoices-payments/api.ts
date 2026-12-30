import type { SupabaseClient } from '@supabase/supabase-js';
import { sb } from '../../lib/supabase';

// أنواع محلية لقسمي الفواتير والدفعات حتى يولَّد ملف الأنواع آليًا،
// كما في قسم العملاء. الدوال والجداول مؤكدة من بنية الإنتاج المستبطنة.
export type MovementKind = 'invoice' | 'disbursement' | 'payment';

export type Movement = {
  source: 'invoices' | 'payments';
  id: number;
  kind: MovementKind;
  customerId: string | null;
  customerName: string;
  amount: number;
  note: string | null;
  createdAt: string;
  voidedAt: string | null;
  voidReason: string | null;
  editedAt: string | null;
  sellerName: string;
};

type InvoiceRow = {
  id: number;
  customer_id: string | null;
  total: number;
  note: string | null;
  kind: string;
  created_at: string;
  voided_at: string | null;
  void_reason: string | null;
  edited_at: string | null;
  created_by: string | null;
  customers: { name: string } | null;
  profiles: { name: string } | null;
};

type PaymentRow = {
  id: number;
  customer_id: string;
  amount: number;
  note: string | null;
  created_at: string;
  voided_at: string | null;
  void_reason: string | null;
  edited_at: string | null;
  created_by: string | null;
  customers: { name: string } | null;
  profiles: { name: string } | null;
};

type InvoicesDatabase = {
  __InternalSupabase: { PostgrestVersion: '12' };
  public: {
    Tables: {
      profiles: {
        Row: { id: string; name: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      customers: {
        Row: { id: string; name: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      invoices: {
        Row: InvoiceRow;
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'invoices_customer_id_fkey';
            columns: ['customer_id'];
            isOneToOne: false;
            referencedRelation: 'customers';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'invoices_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      payments: {
        Row: PaymentRow;
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'payments_customer_id_fkey';
            columns: ['customer_id'];
            isOneToOne: false;
            referencedRelation: 'customers';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payments_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      create_debt_invoice: {
        Args: {
          p_customer: string;
          p_amount: number;
          p_note: string;
          p_kind: string;
          p_request_id: string;
        };
        Returns: number;
      };
      add_payment: {
        Args: {
          p_customer: string;
          p_amount: number;
          p_note: string | null;
          p_request_id: string;
        };
        Returns: number;
      };
      update_debt_invoice: {
        Args: { p_id: number; p_amount: number; p_note: string | null };
        Returns: undefined;
      };
      update_payment: {
        Args: { p_id: number; p_amount: number; p_note: string | null };
        Returns: undefined;
      };
      void_invoice: {
        Args: { p_id: number; p_reason: string | null };
        Returns: undefined;
      };
      void_payment: {
        Args: { p_id: number; p_reason: string | null };
        Returns: undefined;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

const db = sb as unknown as SupabaseClient<InvoicesDatabase>;

/* منع تكرار العمليات المالية كما في التطبيق الحالي (js/actions.js) حرفيًا:
   مفتاح طلب واحد لكل محاولة مقصودة، إعادة الإرسال بنفس البيانات تستعمل
   المفتاح نفسه، ولا إعادة تلقائية عند غموض النتيجة. */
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

export const UNCERTAIN_MSG = 'النتيجة غير مؤكدة، تحقق من الحركات قبل إعادة الإرسال';

function isUncertain(error: unknown): boolean {
  const m = error instanceof Error ? error.message : String(error ?? '');
  return /abort|timeout|timed out|failed to fetch|network|load failed/i.test(m);
}

function timeoutSignal(ms: number): AbortSignal {
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

export type WriteResult =
  | { ok: true; id: number | undefined }
  | { ok: false; message: string };

async function runWrite(
  call: () => PromiseLike<{ data?: unknown; error: { message: string } | null }>,
  scope?: string,
): Promise<WriteResult> {
  let data: unknown;
  let error: { message: string } | null;
  try {
    ({ data, error } = await call());
  } catch (e) {
    return { ok: false, message: isUncertain(e) ? UNCERTAIN_MSG : String(e) };
  }
  if (error) {
    return { ok: false, message: isUncertain(error) ? UNCERTAIN_MSG : error.message };
  }
  if (scope) clearRequestKey(scope);
  return { ok: true, id: typeof data === 'number' ? data : undefined };
}

/* تطبيع المبلغ كما في الحالي: أرقام عربية ومشرقية وفاصلة عربية،
   وسبع خانات صحيحة وخانتان عشريتان كحد أقصى. */
export function parseAmount(raw: string): number | null {
  const normalized = String(raw ?? '')
    .trim()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/٫/g, '.');
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(normalized)) return null;
  const amount = Number(normalized);
  return amount > 0 && amount < 10000000 ? amount : null;
}

export async function fetchMovements(limit = 50): Promise<Movement[]> {
  const [inv, pay] = await Promise.all([
    db
      .from('invoices')
      .select(
        'id,customer_id,total,note,kind,created_at,voided_at,void_reason,edited_at,customers(name),profiles!invoices_created_by_fkey(name)',
      )
      .order('created_at', { ascending: false })
      .limit(limit)
      .abortSignal(timeoutSignal(15000)),
    db
      .from('payments')
      .select(
        'id,customer_id,amount,note,created_at,voided_at,void_reason,edited_at,customers(name),profiles!payments_created_by_fkey(name)',
      )
      .order('created_at', { ascending: false })
      .limit(limit)
      .abortSignal(timeoutSignal(15000)),
  ]);
  if (inv.error) throw new Error(inv.error.message);
  if (pay.error) throw new Error(pay.error.message);
  const movements: Movement[] = [
    ...(inv.data ?? []).map(
      (r): Movement => ({
        source: 'invoices',
        id: r.id,
        kind: r.kind === 'disbursement' ? 'disbursement' : 'invoice',
        customerId: r.customer_id,
        customerName: r.customers?.name ?? '—',
        amount: Number(r.total),
        note: r.note,
        createdAt: r.created_at,
        voidedAt: r.voided_at,
        voidReason: r.void_reason,
        editedAt: r.edited_at,
        sellerName: r.profiles?.name ?? '—',
      }),
    ),
    ...(pay.data ?? []).map(
      (r): Movement => ({
        source: 'payments',
        id: r.id,
        kind: 'payment',
        customerId: r.customer_id,
        customerName: r.customers?.name ?? '—',
        amount: Number(r.amount),
        note: r.note,
        createdAt: r.created_at,
        voidedAt: r.voided_at,
        voidReason: r.void_reason,
        editedAt: r.edited_at,
        sellerName: r.profiles?.name ?? '—',
      }),
    ),
  ];
  return movements
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

/* إنشاء فاتورة دين، أو فاتورة سداد تسجَّل دفعة في خانة التسديدات نفسها
   كما الحالي (تبويب السداد اختصار لا جدول مستقل). */
export function createInvoice(
  kind: 'invoice' | 'disbursement',
  customer: string,
  amount: number,
  note: string,
): Promise<WriteResult> {
  const key = requestKey('invoice', { customer, amount, note, kind });
  if (kind === 'disbursement') {
    return runWrite(
      () =>
        db
          .rpc('add_payment', {
            p_customer: customer,
            p_amount: amount,
            p_note: note,
            p_request_id: key,
          })
          .abortSignal(timeoutSignal(20000)),
      'invoice',
    );
  }
  return runWrite(
    () =>
      db
        .rpc('create_debt_invoice', {
          p_customer: customer,
          p_amount: amount,
          p_note: note,
          p_kind: kind,
          p_request_id: key,
        })
        .abortSignal(timeoutSignal(20000)),
    'invoice',
  );
}

/* تسديد دفعة من بطاقة العميل كما الحالي. */
export function addPayment(
  customer: string,
  amount: number,
  note: string,
): Promise<WriteResult> {
  const key = requestKey('payment', { customer, amount, note });
  return runWrite(
    () =>
      db
        .rpc('add_payment', {
          p_customer: customer,
          p_amount: amount,
          p_note: note || null,
          p_request_id: key,
        })
        .abortSignal(timeoutSignal(20000)),
    'payment',
  );
}

/* التعديل للمدير فقط في الخادم (is_admin)، والإلغاء للبائع يبقى كما
   قرر الزروق: الدالتان تشترطان الموظف فقط لا المدير. */
export function updateMovement(
  m: Movement,
  amount: number,
  note: string,
): Promise<WriteResult> {
  const args = { p_id: m.id, p_amount: amount, p_note: note.trim() || null };
  return runWrite(() =>
    (m.source === 'invoices'
      ? db.rpc('update_debt_invoice', args)
      : db.rpc('update_payment', args)
    ).abortSignal(timeoutSignal(20000)),
  );
}

export function voidMovement(m: Movement, reason: string): Promise<WriteResult> {
  const args = { p_id: m.id, p_reason: reason.trim() || null };
  return runWrite(() =>
    (m.source === 'invoices'
      ? db.rpc('void_invoice', args)
      : db.rpc('void_payment', args)
    ).abortSignal(timeoutSignal(20000)),
  );
}
