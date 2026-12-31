import { useState } from 'react';
import { THEMES, loadTheme, readable, saveTheme } from '../lib/theme';
import type { Theme } from '../lib/theme';
import './theme.css';

const PARTS = [
  ['bg', '60% الخلفية'],
  ['main', '30% الرئيسي'],
  ['accent', '10% الأزرار'],
] as const;

export function ThemePicker() {
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const [draft, setDraft] = useState<Theme>(theme);

  const choose = (t: Theme) => {
    setDraft(t);
    if (!readable(t)) return;
    setTheme(t);
    saveTheme(t);
  };

  return (
    <div className="card stack">
      <h2>ألوان التطبيق</h2>
      <p className="hint">يُحفظ اختيارك على هذا الجهاز فقط.</p>
      <div className="theme-grid">
        {THEMES.map((t) => (
          <button key={t.id} type="button" className="theme-tile" aria-pressed={theme.id === t.id} onClick={() => choose(t)}>
            <span className="theme-bar" aria-hidden="true">
              {PARTS.map(([k]) => <i key={k} style={{ background: t[k] }} />)}
            </span>
            {t.name}
          </button>
        ))}
      </div>
      <h3>ألوان مخصصة</h3>
      <div className="theme-custom">
        {PARTS.map(([k, label]) => (
          <label key={k}>
            <input type="color" value={draft[k]} onChange={(e) => choose({ ...draft, id: 'custom', name: 'مخصص', [k]: e.target.value })} />
            {label}
          </label>
        ))}
      </div>
      {!readable(draft) && <p className="error">لم يُطبّق: اجعل الخلفية واللون الرئيسي متباينين بما يكفي لتبقى النصوص مقروءة.</p>}
    </div>
  );
}
