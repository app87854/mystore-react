// أنواع جداول القاعدة الأساسية، مكتوبة يدويًا من الترحيلات والكود الحالي
// (mystore/supabase/migrations 001–026 وكود js/).
//
// TODO(توليد آلي): تُستبدل هذه الأنواع بتوليد رسمي من القاعدة الحية قبل
// توزيع المحاور، حتى تطابق البنية الفعلية تمامًا (منها أعمدة أضيفت بSQL
// مباشر لا يظهر في المستودع، مثل customers.blocked):
//   supabase gen types typescript --project-id xnadkvsvdcksbusvobnk > src/lib/database.types.ts
// حتى ذلك الحين، أي عمود غير مؤكد من الترحيلات علّمته بتعليق «غير مؤكد».

export type Role = 'admin' | 'seller';
export type InvoiceKind = 'invoice' | 'disbursement';

export type Profile = {
  id: string;
  username: string | null;
  name: string;
  role: Role;
}

export type Customer = {
  id: string;
  name: string;
  phone: string | null;
  credit_limit: number;
  customer_no: number | null;
  /** أضيف بترحيل customer_blocked الحي (2026-12-23) غير الموجود في المستودع؛ الاسم مؤكد من كود js/data.js. */
  blocked: boolean;
  client_request_id: string | null;
  created_at: string;
}

export type Invoice = {
  id: number;
  customer_id: string | null;
  total: number;
  paid: number;
  note: string | null;
  kind: InvoiceKind;
  voided_at: string | null;
  voided_by: string | null;
  void_reason: string | null;
  edited_at: string | null;
  edited_by: string | null;
  client_request_id: string | null;
  created_by: string | null;
  created_at: string;
}

export type Payment = {
  id: number;
  customer_id: string;
  amount: number;
  note: string | null;
  voided_at: string | null;
  voided_by: string | null;
  void_reason: string | null;
  edited_at: string | null;
  edited_by: string | null;
  client_request_id: string | null;
  created_by: string | null;
  created_at: string;
}

export type CustomerAccessToken = {
  id: number;
  customer_id: string;
  token_hash: string;
  created_at: string;
  created_by: string | null;
  revoked_at: string | null;
  last_used_at: string | null;
}

// شكل Database الذي يفهمه عميل Supabase، ليمسك المترجم أخطاء أسماء الجداول والأعمدة.
// Insert/Update جزئية عمدًا في الأساس؛ التوليد الآلي سيكملها.
export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '12';
  };
  public: {
    Tables: {
      profiles: { Row: Profile; Insert: Partial<Profile> & Pick<Profile, 'id' | 'name'>; Update: Partial<Profile>; Relationships: [] };
      customers: { Row: Customer; Insert: Partial<Customer> & Pick<Customer, 'name'>; Update: Partial<Customer>; Relationships: [] };
      invoices: { Row: Invoice; Insert: Partial<Invoice>; Update: Partial<Invoice>; Relationships: [] };
      payments: { Row: Payment; Insert: Partial<Payment> & Pick<Payment, 'customer_id' | 'amount'>; Update: Partial<Payment>; Relationships: [] };
      customer_access_tokens: { Row: CustomerAccessToken; Insert: Partial<CustomerAccessToken> & Pick<CustomerAccessToken, 'customer_id' | 'token_hash'>; Update: Partial<CustomerAccessToken>; Relationships: [] };
    };
    Views: { [_ in never]: never };
    Functions: {
      // تحويل اسم المستخدم إلى بريد الدخول، كما في js/auth.js الحالي.
      login_email: { Args: { p_username: string }; Returns: string | null };
      // اشتراكات Web Push للمدير (الترحيل 012): الدوال وحدها متاحة للمستخدم،
      // والجداول نفسها غير مقروءة من الواجهة.
      has_push_subscription: { Args: { p_endpoint: string }; Returns: boolean };
      save_push_subscription: {
        Args: { p_endpoint: string; p_p256dh: string; p_auth: string };
        Returns: null;
      };
      delete_push_subscription: { Args: { p_endpoint: string }; Returns: boolean };
      create_customer_token: { Args: { p_customer_id: string }; Returns: string };
      revoke_customer_token: { Args: { p_customer_id: string }; Returns: undefined };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
}
