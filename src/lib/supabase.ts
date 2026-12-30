import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

// نفس مشروع Supabase والمفتاح العام المنشور في التطبيق الحالي (js/util.js).
// المفتاح العام (publishable/anon) مصمم للنشر في الواجهة؛ الحماية بسياسات القاعدة.
// التوجيه لبيئة الاختبار (mystore-test) بمتغيري VITE_SUPABASE_URL و
// VITE_SUPABASE_KEY عند التشغيل المحلي فقط؛ الافتراضي دائمًا الإنتاج.
export const SUPABASE_URL =
  import.meta.env['VITE_SUPABASE_URL'] ?? 'https://xnadkvsvdcksbusvobnk.supabase.co';
export const SUPABASE_KEY =
  import.meta.env['VITE_SUPABASE_KEY'] ??
  'sb_publishable_bIQuyBrBDrE8SdX-W8iP4g_PvPuz_us';
export const STORE_NAME = 'سجل الديون';

export const sb = createClient<Database>(SUPABASE_URL, SUPABASE_KEY);
