// تنسيق المبالغ والتواريخ كما في التطبيق الحالي (js/util.js)، منسوخًا بسلوكه
// نفسه حتى لا تختلف الأرقام بين النسختين. عند الدمج يُفضّل نقله إلى
// src/lib/format.ts ليشاركه بقية المحاور بدل تكراره.

// كلمة «دينار» بحسب المبلغ: 0 و1 دينار، و2 وحدها ديناران، و3-10 دنانير،
// و11-99 دينارًا، و100 فأكثر بحسب آخر رقمين. الكسور لا تغيّر الصيغة إلا
// مع 2 فتصبح «دينار» (2.5 دينار لا ديناران)، و0.5 دينار. يُقرَّب المبلغ
// لخانتين عشريتين قبل الحكم حتى تطابق الصيغة الرقم المعروض.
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

export function fmt(n: number | null | undefined, opts: { oblique?: boolean } = {}): string {
  const value = Number(n) || 0;
  return (
    new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(value) +
    ' ' +
    dinarWord(value, opts.oblique ?? false)
  );
}

/** تاريخ ووقت قصيران بساعة 24 كما في النسخة الحية. */
export function dt(d: string): string {
  return new Date(d).toLocaleString('ar', { dateStyle: 'short', timeStyle: 'short', hourCycle: 'h23' });
}

export const coll = new Intl.Collator('ar', { numeric: true, sensitivity: 'base' });

/** مهلة طلب آمنة للمتصفحات القديمة التي لا تعرف AbortSignal.timeout. */
export function timeoutSignal(ms: number): AbortSignal {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return AbortSignal.timeout(ms);
  }
  const c = new AbortController();
  setTimeout(() => c.abort(), ms);
  return c.signal;
}
