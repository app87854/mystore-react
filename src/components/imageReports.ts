import type { Customer } from '../lib/database.types';
import type { StatementRow } from './Statement';
import { loadTheme } from '../lib/theme';

const IMG_W = 800;
const IMG_H = 1130;
const IMG_SC = 1.5;
const FONT = 'Cairo, Tahoma, Arial, sans-serif';
// ألوان صورة الكشف من السمة المختارة على الجهاز.
const mix = (a: string, b: string, f: number) => {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i]! - v) * f).toString(16).padStart(2, '0')).join('');
};
const themePalette = () => {
  // السمة المطبقة فعليًا على الصفحة أولًا، ثم المحفوظة.
  const cs = getComputedStyle(document.documentElement);
  const cssVar = (n: string) => cs.getPropertyValue(n).trim();
  const saved = loadTheme();
  const t = { bg: /^#[0-9a-f]{6}$/i.test(cssVar('--bg')) ? cssVar('--bg') : saved.bg,
              main: /^#[0-9a-f]{6}$/i.test(cssVar('--main')) ? cssVar('--main') : saved.main,
              accent: /^#[0-9a-f]{6}$/i.test(cssVar('--accent')) ? cssVar('--accent') : saved.accent };
  const dark = document.documentElement.dataset.dark === '1' || (!!saved.dark && saved.bg === t.bg);
  if (dark) return { dark, main: t.main, accent: t.accent, bad: '#ff8a80', ok: t.main,
    line: mix(t.bg, t.main, 0.3), muted: mix('#f2f4f3', t.bg, 0.38), alt: mix(t.bg, '#ffffff', 0.07),
    paper: t.bg, surface: mix(t.bg, '#ffffff', 0.14), ink: '#f2f4f3', onMain: '#052e26' };
  return { dark, main: t.main, accent: t.accent, bad: '#b3261e', ok: mix(t.main, '#000000', 0.18),
    line: mix(t.bg, t.main, 0.22), muted: mix(t.main, '#555555', 0.35), alt: mix(t.bg, '#ffffff', 0.55),
    paper: '#ffffff', surface: '#ffffff', ink: '#111111', onMain: '#ffffff' };
};
let P = themePalette();

// كلمة «دينار» بعد كل مبلغ كما fmt في النسخة الحية (js/util.js).
const dinarWord = (n: number, oblique = false) => {
  const v = Math.round(Math.abs(Number(n) || 0) * 100) / 100;
  const int = Math.floor(v);
  const r = int % 100;
  if (v % 1 !== 0) return 'دينار';
  if (v === 2) return oblique ? 'دينارين' : 'ديناران';
  if (r === 2) return 'دينار';
  if (r >= 3 && r <= 10) return 'دنانير';
  if (r >= 11 && r <= 99) return 'دينارًا';
  return 'دينار';
};
const fmt = (n: number, oblique = false) => new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number(n) || 0) + ' ' + dinarWord(n, oblique);
const customerLabel = (customer: Customer) => [customer.name, Number.isSafeInteger(Number(customer.customer_no)) && Number(customer.customer_no) > 0 ? `#${customer.customer_no}` : ''].filter(Boolean).join(' ');
const tripoliDate = (v: string, dateOnly = false) => new Date(v).toLocaleString('ar', {
  timeZone: 'Africa/Tripoli',
  ...(dateOnly ? { dateStyle: 'short' } : { dateStyle: 'short', timeStyle: 'short' }),
  hourCycle: 'h23',
});

function newCanvas(height: number) {
  const c = document.createElement('canvas');
  c.width = IMG_W * IMG_SC;
  c.height = height * IMG_SC;
  const x = c.getContext('2d');
  if (!x) throw new Error('تعذّر إنشاء لوحة الصورة');
  x.scale(IMG_SC, IMG_SC);
  x.fillStyle = P.paper;
  x.fillRect(0, 0, IMG_W, height);
  x.direction = 'rtl';
  x.textBaseline = 'middle';
  return { c, x };
}

function text(x: CanvasRenderingContext2D, value: string, px: number, py: number, options: { size?: number; weight?: number; color?: string; align?: CanvasTextAlign } = {}) {
  x.font = `${options.weight || 400} ${options.size || 15}px ${FONT}`;
  x.fillStyle = options.color || P.ink;
  x.textAlign = options.align || 'right';
  x.fillText(String(value), px, py);
}

function rounded(x: CanvasRenderingContext2D, left: number, top: number, width: number, height: number, radius: number, fill?: string, stroke?: string) {
  x.beginPath();
  if (x.roundRect) x.roundRect(left, top, width, height, radius);
  else x.rect(left, top, width, height);
  if (fill) { x.fillStyle = fill; x.fill(); }
  if (stroke) { x.strokeStyle = stroke; x.lineWidth = 2; x.stroke(); }
}

function wrap(x: CanvasRenderingContext2D, value: string, maxWidth: number, size = 14, maxLines = 3) {
  x.font = `400 ${size}px ${FONT}`;
  const lines: string[] = [];
  String(value).split('\n').forEach((paragraph) => {
    let line = '';
    paragraph.split(/\s+/).forEach((word) => {
      const candidate = line ? `${line} ${word}` : word;
      if (line && x.measureText(candidate).width > maxWidth) { lines.push(line); line = word; }
      else line = candidate;
    });
    lines.push(line);
  });
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] += '…'; }
  return lines;
}

function drawHead(x: CanvasRenderingContext2D, title: string) {
  rounded(x, 24, 24, IMG_W - 48, 64, 10, P.main);
  if (P.dark) { x.fillStyle = P.accent; x.fillRect(24, 84, IMG_W - 48, 4); }
  text(x, 'سجل الديون', IMG_W - 44, 56, { size: 24, weight: 800, color: P.onMain });
  text(x, title, 44, 56, { size: 20, weight: 800, color: P.onMain, align: 'left' });
  return 108;
}

function drawAmountBox(x: CanvasRenderingContext2D, left: number, top: number, label: string, value: string) {
  rounded(x, left, top, 240, 84, 12, P.surface, P.main);
  rounded(x, left, top, 240, 32, 12, P.main);
  text(x, label, left + 120, top + 17, { size: 14, weight: 800, color: P.onMain, align: 'center' });
  text(x, value, left + 120, top + 58, { size: 28, weight: 900, color: P.main, align: 'center' });
}

function drawSign(x: CanvasRenderingContext2D, top: number, stamp?: HTMLImageElement | null) {
  if (stamp) { const k = Math.min(180 / stamp.width, 110 / stamp.height); x.drawImage(stamp, IMG_W - 44 - stamp.width * k, top, stamp.width * k, stamp.height * k); }
  x.strokeStyle = P.muted; x.lineWidth = 1; x.beginPath(); x.moveTo(44, top + 90); x.lineTo(284, top + 90); x.stroke();
  text(x, 'توقيع العميل', 164, top + 108, { size: 14, align: 'center' });
}

// صورة الختم من public/stamp.png كما loadStamp في الحي، مع مراعاة مسار الأساس.
const loadStamp = () => new Promise<HTMLImageElement | null>((resolve) => {
  const img = new Image(); let done = false;
  const finish = (value: HTMLImageElement | null) => { if (done) return; done = true; clearTimeout(timer); resolve(value); };
  const timer = setTimeout(() => finish(null), 2500);
  img.onload = () => finish(img); img.onerror = () => finish(null);
  img.src = `${import.meta.env.BASE_URL}stamp.png`;
});

function download(c: HTMLCanvasElement, name: string) {
  c.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `${name}.png`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}

/** Renders the live-style statement page(s), exposed for visual sample generation and testing. */
export function renderStatementImages(customer: Customer, rows: StatementRow[], short = false, stamp: HTMLImageElement | null = null): HTMLCanvasElement[] {
  P = themePalette();
  const title = short ? 'كشف حساب منذ آخر دفعة' : 'كشف حساب كامل';
  const cols = [290, 120, 100, 110, 132] as const;
  const measure = newCanvas(10).x;
  const rowHeight = (row: StatementRow) => Math.max(36, wrap(measure, row.title + (row.note ? ` — ${row.note}` : ''), cols[0] - 14).length * 20 + 16);
  const pages: HTMLCanvasElement[] = [];
  let page = newCanvas(IMG_H); let x = page.x; let y = drawHead(x, title) + 8;
  const begin = (first: boolean, table = true) => {
    page = newCanvas(IMG_H); x = page.x; y = drawHead(x, title) + 8;
    if (first) {
      [`العميل: ${customerLabel(customer)}`, `الهاتف: ${customer.phone || '—'}`, `الرصيد الحالي: ${fmt(rows[rows.length - 1]?.balance || 0)}`, `تاريخ الإصدار: ${tripoliDate(new Date().toISOString())}`].forEach((line) => { text(x, line, IMG_W - 44, y + 14, { size: 16 }); y += 30; });
      y += 8;
    }
    if (table) {
      rounded(x, 24, y, IMG_W - 48, 32, 6, P.main);
      let cx = IMG_W - 24;
      ['الملاحظة', 'القيمة', 'التاريخ', 'البائع', 'الرصيد'].forEach((header, i) => { text(x, header, cx - cols[i]! / 2, y + 17, { size: 14, weight: 800, color: P.onMain, align: 'center' }); cx -= cols[i]!; });
      y += 38;
    }
  };
  const finish = () => { pages.push(page.c); };
  begin(true);
  if (!rows.length) { text(x, 'لا توجد حركات', IMG_W / 2, y + 30, { size: 16, color: P.muted, align: 'center' }); y += 60; }
  rows.forEach((row, index) => {
    const lines = wrap(x, row.title + (row.note ? ` — ${row.note}` : ''), cols[0] - 14);
    const height = rowHeight(row);
    if (y + height > IMG_H - 50) { finish(); begin(false); }
    if (index % 2) { x.fillStyle = P.alt; x.fillRect(24, y, IMG_W - 48, height); }
    const color = row.voided ? P.muted : P.ink;
    lines.forEach((line, lineIndex) => text(x, line, IMG_W - 32, y + 18 + lineIndex * 20, { size: 14, color }));
    const incoming = row.kind === 'payment' || row.kind === 'settlement' || (row.kind === 'opening' && row.credit > 0);
    const value = row.voided ? '—' : incoming ? `− ${fmt(row.credit)}` : row.kind === 'opening' ? '—' : `+ ${fmt(row.debit)}`;
    let cx = IMG_W - 24 - cols[0];
    [[value, row.voided ? color : incoming ? P.ok : row.kind === 'opening' ? color : P.bad, 800], [tripoliDate(row.date, true), color, 400], [row.seller || '—', color, 400], [fmt(row.balance), color, 400]].forEach(([valueText, valueColor, weight], columnIndex) => { text(x, String(valueText), cx - cols[columnIndex + 1]! / 2, y + height / 2, { size: 14, color: String(valueColor), weight: Number(weight), align: 'center' }); cx -= cols[columnIndex + 1]!; });
    x.strokeStyle = P.line; x.lineWidth = 1; x.beginPath(); x.moveTo(24, y + height); x.lineTo(IMG_W - 24, y + height); x.stroke(); y += height;
  });
  if (y + 270 > IMG_H - 30) { finish(); begin(false, false); }
  y += 24; drawAmountBox(x, IMG_W - 24 - 240, y, 'الرصيد النهائي', fmt(rows[rows.length - 1]?.balance || 0)); drawSign(x, y + 110, stamp); finish();
  pages.forEach((canvas, i) => {
    const g = canvas.getContext('2d'); if (!g) return;
    g.setTransform(IMG_SC, 0, 0, IMG_SC, 0, 0); g.direction = 'rtl'; g.textBaseline = 'middle';
    text(g, `صفحة ${i + 1} من ${pages.length}`, IMG_W / 2, IMG_H - 20, { size: 12, color: P.muted, align: 'center' });
  });
  return pages;
}

export function renderReceiptImage(customer: Customer, row: StatementRow, stamp: HTMLImageElement | null = null): HTMLCanvasElement {
  P = themePalette();
  const incoming = row.kind === 'payment' || row.kind === 'settlement';
  const title = row.kind === 'payment' ? 'إيصال قبض' : row.kind === 'settlement' ? 'فاتورة سداد' : 'فاتورة دين';
  const lines = [`الرقم: ${row.id}`, `التاريخ: ${tripoliDate(row.date)}`, `العميل: ${customer.name}`, `البائع: ${row.seller || '—'}`, `الرصيد بعد الحركة: ${fmt(row.balance)}`];
  const note = row.note ? wrap(newCanvas(10).x, `البيان: ${row.note}`, IMG_W - 88, 17) : [];
  const page = newCanvas(500 + (lines.length + note.length) * 36); const x = page.x; let y = drawHead(x, title) + 20;
  [...lines, ...note].forEach((line) => { text(x, line, IMG_W - 44, y + 18, { size: 17 }); y += 36; });
  y += 20; drawAmountBox(x, (IMG_W - 240) / 2, y, 'المبلغ', fmt(incoming ? row.credit : row.debit));
  text(x, incoming ? 'طُرح المبلغ المذكور من رصيد الحساب.' : 'أضيف المبلغ المذكور أعلاه إلى دين العميل.', IMG_W - 44, y + 116, { size: 16 });
  drawSign(x, y + 150, stamp);
  return page.c;
}

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((resolve, reject) => c.toBlob((b) => b ? resolve(b) : reject(new Error('تعذّر ترميز الصورة')), 'image/png'));

const WA_COUNTRY = '218'; // رمز ليبيا للأرقام المحلية؛ الأرقام الدولية تُحفظ كما هي (كما الحي).
export function waNumber(phone: string | null | undefined): string {
  const raw = String(phone || '').trim();
  let d = raw.replace(/[٠-٩]/g, (n) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(n)))
    .replace(/[۰-۹]/g, (n) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(n))).replace(/\D/g, '');
  if (!d) return '';
  const international = raw.startsWith('+') || d.startsWith('00');
  if (d.startsWith('00')) d = d.slice(2);
  if (international && d.startsWith('0')) return '';
  if (!international && d.startsWith('0')) d = WA_COUNTRY + d.slice(1);
  else if (!international && !d.startsWith(WA_COUNTRY) && d.length <= 10) return '';
  return d.length >= 8 && d.length <= 15 ? d : '';
}

// مشاركة الصورة نفسها كما تدفق showImages في الحي: مشاركة مباشرة إن أمكن، وإلا حفظ الصورة وفتح واتساب برسالة جاهزة.
async function shareImages(canvases: HTMLCanvasElement[], name: string, phone: string | null | undefined, shareText: string): Promise<string> {
  const safe = String(name).replace(/[\\/:*?"<>|]/g, '').trim() || 'مستند';
  const blobs = await Promise.all(canvases.map(toBlob));
  const files = blobs.map((blob, i) => new File([blob], `${safe}${blobs.length > 1 ? '-' + (i + 1) : ''}.png`, { type: 'image/png' }));
  let canShare = false;
  try { canShare = !!navigator.share && !!navigator.canShare && navigator.canShare({ files }); } catch { canShare = false; }
  if (canShare) {
    try { await navigator.share({ files, title: safe, text: shareText }); return ''; }
    catch (err) { if ((err as { name?: string })?.name === 'AbortError') return ''; return 'تعذّرت المشاركة المباشرة؛ احفظ الصورة وأرفقها يدويًا في واتساب.'; }
  }
  files.forEach((file) => {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a'); a.href = url; a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  const number = waNumber(phone);
  window.open(`${number ? `https://wa.me/${number}` : 'https://wa.me/'}?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer');
  return (files.length === 1
    ? 'فتحنا واتساب وبدأ حفظ الصورة؛ أرفقها في المحادثة قبل الإرسال.'
    : 'فتحنا واتساب برسالة جاهزة وحفظنا الصفحات؛ أرفقها قبل الإرسال.')
    + (number ? '' : ' لم نتمكن من تحديد رقم دولي؛ اختر جهة الاتصال يدويًا.');
}

export async function saveStatementImage(customer: Customer, rows: StatementRow[], short = false) {
  const stamp = await loadStamp();
  renderStatementImages(customer, rows, short, stamp).forEach((canvas, index) => download(canvas, `${customer.name}-${short ? 'كشف-مختصر' : 'كشف-كامل'}${index ? `-${index + 1}` : ''}`));
}

export async function saveReceiptImage(customer: Customer, row: StatementRow) {
  const stamp = await loadStamp();
  download(renderReceiptImage(customer, row, stamp), `${customer.name}-${row.src === 'payment' ? 'إيصال' : 'فاتورة'}-${row.id}`);
}

export async function shareStatementImage(customer: Customer, rows: StatementRow[], short = false): Promise<string> {
  const stamp = await loadStamp();
  const title = short ? 'كشف حساب منذ آخر دفعة' : 'كشف حساب كامل';
  const finalBalance = rows[rows.length - 1]?.balance || 0;
  return shareImages(renderStatementImages(customer, rows, short, stamp), `${customerLabel(customer)} - ${title}`, customer.phone,
    `سجل الديون — ${title} ${customerLabel(customer)}، الرصيد الحالي ${fmt(finalBalance)}`);
}

export async function shareReceiptImage(customer: Customer, row: StatementRow): Promise<string> {
  const stamp = await loadStamp();
  const incoming = row.kind === 'payment' || row.kind === 'settlement';
  const title = row.kind === 'payment' ? 'إيصال قبض' : row.kind === 'settlement' ? 'فاتورة سداد' : 'فاتورة دين';
  return shareImages([renderReceiptImage(customer, row, stamp)], `${customer.name} - ${title} ${row.id}`, customer.phone,
    `سجل الديون — ${title} رقم ${row.id} بمبلغ ${fmt(incoming ? row.credit : row.debit, true)}`);
}
