export type Theme = { id: string; name: string; bg: string; main: string; accent: string; dark?: boolean };

export const THEMES: Theme[] = [
  { id: 'olive', name: 'بيج وزيتي وبرتقالي', bg: '#e9e0d1', main: '#4a5a37', accent: '#ff8f3a' },
  { id: 'teal', name: 'الأخضر الأصلي', bg: '#f3f5f2', main: '#0f5c4d', accent: '#66dbb9' },
  { id: 'coffee', name: 'كريمي وبني وعسلي', bg: '#f1e8dc', main: '#5a3a2a', accent: '#e0a458' },
  { id: 'charcoal', name: 'رمادي وفحمي وأصفر', bg: '#ececea', main: '#2f3336', accent: '#f2c14e' },
  { id: 'onyx', name: 'فحمي وتركواز وذهبي', bg: '#15181c', main: '#1abc9c', accent: '#f5b942', dark: true },
];

const KEY = 'mystore-theme';
const HEX = /^#[0-9a-f]{6}$/i;

/** السطوع النسبي لحساب التباين (WCAG). */
function lum(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export const contrast = (a: string, b: string) =>
  (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

/** حارس التباين: فاتحة بخلفية فاتحة ورئيسي داكن، وداكنة بخلفية فحمية
    ونص فاتح ورئيسي ساطع يكفي للعناوين، لتبقى النصوص مقروءة في الحالتين. */
export const readable = (t: Theme) =>
  t.dark
    ? contrast(t.bg, '#f2f4f3') >= 7 && contrast(t.main, t.bg) >= 4.5 && contrast(t.accent, '#1c2321') >= 4.5
    : contrast(t.bg, '#1c2321') >= 7 && contrast(t.main, '#ffffff') >= 4.5 && contrast(t.main, t.bg) >= 4.5;

export function loadTheme(): Theme {
  try {
    const t = JSON.parse(localStorage.getItem(KEY) || 'null') as Theme | null;
    if (t && [t.bg, t.main, t.accent].every((c) => HEX.test(c)) && readable(t)) return { ...t, dark: !!t.dark };
  } catch {
    // تخزين معطل أو قيمة تالفة: الثيم الافتراضي
  }
  return THEMES[0]!;
}

export function applyTheme(t: Theme): void {
  const s = document.documentElement.style;
  s.setProperty('--bg', t.bg);
  s.setProperty('--main', t.main);
  s.setProperty('--accent', t.accent);
  s.setProperty('--on-accent', contrast(t.accent, '#1c2321') >= contrast(t.accent, '#ffffff') ? '#1c2321' : '#ffffff');
  if (t.dark) document.documentElement.dataset.dark = '1';
  else delete document.documentElement.dataset.dark;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.dark ? t.bg : t.main);
}

export function saveTheme(t: Theme): void {
  applyTheme(t);
  try {
    localStorage.setItem(KEY, JSON.stringify(t));
  } catch {
    // يبقى الثيم لهذه الجلسة فقط
  }
}
