// جلب بيانات الرئيسية والحركات للقراءة فقط، بنفس استعلامات التطبيق الحالي
// (js/data.js وfeedQueries في js/render.js): عرضا store_stats و
// customer_balances، وآخر 200 فاتورة و200 تسديدة مع فلاتر العميل والتاريخ
// على الخادم. لا كتابة هنا أبدًا.

import type { SupabaseClient } from '@supabase/supabase-js';
import { sb } from '../../lib/supabase';
import type { Database } from '../../lib/database.types';
import { coll, timeoutSignal } from './format';
import { feedRange } from './logic';
import type { CustomerBalance, FeedFilter, InvoiceRow, PaymentRow, StoreStats } from './logic';

// العرضان غير موجودين بعد في database.types.ts المشترك؛ نعرّفهما محليًا حتى
// لا نلمس ملفًا مشتركًا مع بقية المحاور. عند الدمج يُنقلان إلى هناك.
type AxisDatabase = {
  __InternalSupabase: Database['__InternalSupabase'];
  public: {
    Tables: Database['public']['Tables'];
    Views: {
      store_stats: { Row: StoreStats; Insert: Partial<StoreStats>; Update: Partial<StoreStats>; Relationships: [] };
      customer_balances: {
        Row: CustomerBalance;
        Insert: Partial<CustomerBalance>;
        Update: Partial<CustomerBalance>;
        Relationships: [];
      };
    };
    Functions: Database['public']['Functions'];
    Enums: Database['public']['Enums'];
    CompositeTypes: Database['public']['CompositeTypes'];
  };
};

const db = sb as unknown as SupabaseClient<AxisDatabase>;

export interface HomeData {
  stats: StoreStats;
  balances: CustomerBalance[];
}

export interface MovementsData {
  invoices: InvoiceRow[];
  payments: PaymentRow[];
  balances: CustomerBalance[];
}

const INVOICE_COLS =
  'id,total,note,kind,created_at,voided_at,void_reason,edited_at,customer_id,customers(name),profiles!invoices_created_by_fkey(name)';
const PAYMENT_COLS =
  'id,amount,note,created_at,voided_at,void_reason,edited_at,customer_id,customers(name),profiles!payments_created_by_fkey(name)';

async function fetchBalances(): Promise<CustomerBalance[]> {
  const { data, error } = await db
    .from('customer_balances')
    .select('id,name,customer_no,debt,credit_limit,phone,blocked')
    .order('name')
    .abortSignal(timeoutSignal(15000));
  if (error) throw error;
  return [...(data ?? [])].sort((a, b) => coll.compare(a.name || '', b.name || ''));
}

export async function fetchHome(): Promise<HomeData> {
  const [statsRes, balances] = await Promise.all([
    db
      .from('store_stats')
      .select('total_debt,customers_count,total_paid,today_debt,today_paid,total_invoiced,total_disbursed')
      .abortSignal(timeoutSignal(15000))
      .single(),
    fetchBalances(),
  ]);
  if (statsRes.error) throw statsRes.error;
  return { stats: statsRes.data, balances };
}

export async function fetchMovements(filter: FeedFilter): Promise<MovementsData> {
  const { from, to } = feedRange(filter);
  let qi = db.from('invoices').select(INVOICE_COLS).order('id', { ascending: false }).limit(200);
  let qp = db.from('payments').select(PAYMENT_COLS).order('id', { ascending: false }).limit(200);
  if (filter.customerId) {
    qi = qi.eq('customer_id', filter.customerId);
    qp = qp.eq('customer_id', filter.customerId);
  }
  if (from) {
    qi = qi.gte('created_at', from.toISOString());
    qp = qp.gte('created_at', from.toISOString());
  }
  if (to) {
    qi = qi.lt('created_at', to.toISOString());
    qp = qp.lt('created_at', to.toISOString());
  }
  const [invRes, payRes, balances] = await Promise.all([
    qi.abortSignal(timeoutSignal(15000)),
    qp.abortSignal(timeoutSignal(15000)),
    fetchBalances(),
  ]);
  if (invRes.error) throw invRes.error;
  if (payRes.error) throw payRes.error;
  return {
    // الاستعلامات المضمّنة (customers/profiles) لا تستنتجها الأنواع المحلية،
    // والشكل مؤكد من استعلام الحالي نفسه.
    invoices: (invRes.data ?? []) as unknown as InvoiceRow[],
    payments: (payRes.data ?? []) as unknown as PaymentRow[],
    balances,
  };
}

/** إعادة المحاولة عند أخطاء الشبكة العابرة كما load في الحالي: 3 محاولات. */
export async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await fn();
    } catch (e) {
      lastError = e;
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
    }
  }
  throw lastError;
}

/**
 * تحديث حي كما subscribe في الحالي: أي تغيير في الفواتير أو العملاء أو
 * التسديدات يعيد الجلب بعد 300ms. اسم قناة خاص بالمحور حتى لا يتصادم مع
 * قنوات محاور أخرى عند الدمج؛ عند الدمج يُفضّل اشتراك واحد مشترك.
 */
export function subscribeLive(onChange: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const again = (): void => {
    clearTimeout(timer);
    timer = setTimeout(onChange, 300);
  };
  const channel = sb.channel('axis-home-movements-live');
  for (const table of ['invoices', 'customers', 'payments'] as const) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, again);
  }
  channel.subscribe();
  return () => {
    clearTimeout(timer);
    void sb.removeChannel(channel);
  };
}
