// أنواع مولدة آليًا من قاعدة mystore-test (بنيتها منسوخة من الإنتاج) عبر
// Supabase Management API: GET /v1/projects/lovtvdfceblhtlvkjgby/types/typescript
// لا تحرر الجزء المولد يدويًا؛ أعد التوليد عند تغير البنية.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      customer_access_tokens: {
        Row: {
          created_at: string
          created_by: string | null
          customer_id: string
          id: number
          last_used_at: string | null
          revoked_at: string | null
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          customer_id: string
          id?: never
          last_used_at?: string | null
          revoked_at?: string | null
          token_hash: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          customer_id?: string
          id?: never
          last_used_at?: string | null
          revoked_at?: string | null
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_access_tokens_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_access_tokens_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          blocked: boolean
          client_request_id: string | null
          created_at: string
          credit_limit: number
          customer_no: number
          id: string
          name: string
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          blocked?: boolean
          client_request_id?: string | null
          created_at?: string
          credit_limit?: number
          customer_no: number
          id?: string
          name: string
          phone?: string | null
        }
        Update: {
          blocked?: boolean
          client_request_id?: string | null
          created_at?: string
          credit_limit?: number
          customer_no?: number
          id?: string
          name?: string
          phone?: string | null
        }
        Relationships: []
      }
      device_push_tokens: {
        Row: {
          created_at: string
          device_name: string | null
          failure_count: number
          id: string
          last_failure_at: string | null
          last_seen_at: string
          last_success_at: string | null
          platform: string
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_name?: string | null
          failure_count?: number
          id?: string
          last_failure_at?: string | null
          last_seen_at?: string
          last_success_at?: string | null
          platform?: string
          token: string
          user_id: string
        }
        Update: {
          created_at?: string
          device_name?: string | null
          failure_count?: number
          id?: string
          last_failure_at?: string | null
          last_seen_at?: string
          last_success_at?: string | null
          platform?: string
          token?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "device_push_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          id: number
          invoice_id: number
          line_total: number
          price: number
          product_id: string | null
          product_name: string
          qty: number
        }
        ComputedFields: never
        Insert: {
          id?: never
          invoice_id: number
          line_total: number
          price: number
          product_id?: string | null
          product_name: string
          qty: number
        }
        Update: {
          id?: never
          invoice_id?: number
          line_total?: number
          price?: number
          product_id?: string | null
          product_name?: string
          qty?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          client_request_id: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          edited_at: string | null
          edited_by: string | null
          id: number
          kind: string
          note: string | null
          paid: number
          total: number
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          client_request_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          edited_at?: string | null
          edited_by?: string | null
          id?: never
          kind?: string
          note?: string | null
          paid?: number
          total?: number
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          client_request_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          edited_at?: string | null
          edited_by?: string | null
          id?: never
          kind?: string
          note?: string | null
          paid?: number
          total?: number
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_edited_by_fkey"
            columns: ["edited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          client_request_id: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          edited_at: string | null
          edited_by: string | null
          id: number
          note: string | null
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          client_request_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id: string
          edited_at?: string | null
          edited_by?: string | null
          id?: never
          note?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          client_request_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string
          edited_at?: string | null
          edited_by?: string | null
          id?: never
          note?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_edited_by_fkey"
            columns: ["edited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          created_at: string
          id: string
          name: string
          price: number
          stock: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          price?: number
          stock?: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          price?: number
          stock?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          id: string
          name: string
          role: string
          username: string
        }
        ComputedFields: never
        Insert: {
          id: string
          name: string
          role?: string
          username: string
        }
        Update: {
          id?: string
          name?: string
          role?: string
          username?: string
        }
        Relationships: []
      }
      push_credit_alerts: {
        Row: {
          alert_date: string
          customer_id: string
        }
        ComputedFields: never
        Insert: {
          alert_date: string
          customer_id: string
        }
        Update: {
          alert_date?: string
          customer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_credit_alerts_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_credit_alerts_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      push_events: {
        Row: {
          actor_id: string | null
          created_at: string
          customer_id: string | null
          event_type: string
          id: number
          invoice_id: number | null
          processed_at: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          customer_id?: string | null
          event_type: string
          id?: never
          invoice_id?: number | null
          processed_at?: string | null
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          customer_id?: string | null
          event_type?: string
          id?: never
          invoice_id?: number | null
          processed_at?: string | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          created_at: string
          created_by: string | null
          id: number
          invoice_id: number | null
          kind: string
          note: string | null
          product_id: string
          qty: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: never
          invoice_id?: number | null
          kind: string
          note?: string | null
          product_id: string
          qty: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: never
          invoice_id?: number | null
          kind?: string
          note?: string | null
          product_id?: string
          qty?: number
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      customer_balances: {
        Row: {
          blocked: boolean | null
          credit_limit: number | null
          customer_no: number | null
          debt: number | null
          id: string | null
          name: string | null
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          blocked?: boolean | null
          credit_limit?: number | null
          customer_no?: number | null
          debt?: never
          id?: string | null
          name?: string | null
          phone?: string | null
        }
        Update: {
          blocked?: boolean | null
          credit_limit?: number | null
          customer_no?: number | null
          debt?: never
          id?: string | null
          name?: string | null
          phone?: string | null
        }
        Relationships: []
      }
      store_stats: {
        Row: {
          customers_count: number | null
          today_debt: number | null
          today_paid: number | null
          total_debt: number | null
          total_disbursed: number | null
          total_invoiced: number | null
          total_paid: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      add_customer: {
        Args: { p_credit_limit?: number; p_name: string; p_request_id?: string }
        Returns: string
      }
      add_payment: {
        Args: {
          p_amount: number
          p_customer: string
          p_note: string
          p_request_id?: string
        }
        Returns: number
      }
      cleanup_device_push_tokens: {
        Args: { p_max_age_days?: number }
        Returns: number
      }
      create_customer_token: {
        Args: { p_customer_id: string }
        Returns: string
      }
      create_debt_invoice: {
        Args: {
          p_amount: number
          p_customer: string
          p_kind?: string
          p_note: string
          p_request_id?: string
        }
        Returns: number
      }
      delete_customer: { Args: { p_id: string }; Returns: undefined }
      delete_push_subscription: {
        Args: { p_endpoint: string }
        Returns: boolean
      }
      get_customer_statement: { Args: { p_token: string }; Returns: Json }
      has_push_subscription: { Args: { p_endpoint: string }; Returns: boolean }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      login_email: { Args: { p_username: string }; Returns: string }
      register_device_push_token: {
        Args: { p_device_name?: string; p_platform?: string; p_token: string }
        Returns: undefined
      }
      rename_customer: {
        Args: { p_id: string; p_name: string }
        Returns: undefined
      }
      revoke_customer_token: {
        Args: { p_customer_id: string }
        Returns: undefined
      }
      save_push_subscription: {
        Args: { p_auth: string; p_endpoint: string; p_p256dh: string }
        Returns: undefined
      }
      set_customer_blocked: {
        Args: { p_blocked: boolean; p_id: string }
        Returns: undefined
      }
      unregister_device_push_token: {
        Args: { p_token: string }
        Returns: boolean
      }
      update_debt_invoice: {
        Args: { p_amount: number; p_id: number; p_note: string }
        Returns: undefined
      }
      update_payment: {
        Args: { p_amount: number; p_id: number; p_note: string }
        Returns: undefined
      }
      void_invoice: {
        Args: { p_id: number; p_reason?: string }
        Returns: undefined
      }
      void_payment: {
        Args: { p_id: number; p_reason?: string }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const


// أسماء مختصرة مشتقة من الأنواع المولدة، مع تضييق حقول النص المقيدة في القاعدة.
export type Role = 'admin' | 'seller';
export type InvoiceKind = 'invoice' | 'disbursement';
export type Profile = Omit<Database['public']['Tables']['profiles']['Row'], 'role' | 'username'> & {
  role: Role;
  username: string | null;
};
export type Customer = Database['public']['Tables']['customers']['Row'];
export type Invoice = Omit<Database['public']['Tables']['invoices']['Row'], 'kind'> & { kind: InvoiceKind };
export type Payment = Database['public']['Tables']['payments']['Row'];
export type CustomerAccessToken = Database['public']['Tables']['customer_access_tokens']['Row'];
