import { sb } from './supabase';
import type { Profile, Role } from './database.types';

// إدارة المستخدمين عبر Edge Function `user-admin`، كما في js/users.js الحالي.
// الخادم هو من يفرض «المدير فقط» ويتحقق من المدخلات؛ هذه الطبقة تعرض الرسائل فقط.

export const USERNAME_PATTERN = /^[\p{L}\p{N}_-]{2,40}$/u;
export const MIN_PASSWORD = 6;

export type UserRow = Pick<Profile, 'id' | 'username' | 'name' | 'role'>;

export interface AdminPayload {
  users?: UserRow[];
  error?: string;
  ok?: boolean;
}

export interface UserAdminBody {
  action: 'list' | 'create' | 'update';
  id?: string;
  username?: string;
  name?: string;
  role?: Role;
  password?: string;
}

const ERROR_DICTIONARY: Record<string, string> = {
  'Password should be at least 6 characters': 'كلمة المرور يجب أن تكون 6 أحرف على الأقل',
  'Password is known to be weak and easy to guess': 'كلمة المرور ضعيفة أو مسرّبة، اختر كلمة أخرى',
  'User already registered': 'اسم المستخدم مستخدم بالفعل',
  'A user with this email address has already been registered': 'اسم المستخدم مستخدم بالفعل',
  'Unable to validate email address': 'اسم المستخدم يحتوي أحرفًا غير صحيحة',
};

function translateError(message: string): string {
  for (const [en, ar] of Object.entries(ERROR_DICTIONARY)) {
    if (message.includes(en)) return ar;
  }
  return message;
}

export async function adminCall(body: UserAdminBody): Promise<AdminPayload> {
  const result = await sb.functions.invoke('user-admin', {
    body: body as unknown as Record<string, unknown>,
  });
  if (!result.error) {
    const data: unknown = result.data;
    return data && typeof data === 'object' ? (data as AdminPayload) : {};
  }

  let message = result.error.message || 'خطأ غير معروف';
  try {
    const context = (result.error as unknown as { context?: unknown }).context;
    if (context) {
      const cloneable = context as { clone?: () => unknown; text?: () => Promise<string> };
      const response = (
        typeof cloneable.clone === 'function' ? cloneable.clone() : context
      ) as { text?: () => Promise<string> };
      if (typeof response.text === 'function') {
        const text = await response.text();
        if (text) {
          try {
            const parsed: unknown = JSON.parse(text);
            if (parsed && typeof parsed === 'object') {
              const detail = parsed as { error?: unknown; message?: unknown };
              if (typeof detail.error === 'string' && detail.error) message = detail.error;
              else if (typeof detail.message === 'string' && detail.message) {
                message = detail.message;
              }
            }
          } catch {
            if (/non-2xx/i.test(message)) message = text.slice(0, 200);
          }
        }
      }
    }
  } catch {
    // نُبقي رسالة الخطأ الأصلية
  }
  return { error: translateError(message) };
}

export async function listUsers(): Promise<AdminPayload> {
  return adminCall({ action: 'list' });
}
