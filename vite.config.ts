import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// مسار الأساس بمتغير بيئة كما تنص الخطة: النشر النهائي مكان الحالية يعني
// VITE_BASE=/mystore/، والمعاينة من مستودع mystore-react تعني مسارًا مختلفًا.
// الافتراضي '/' للمعاينة المحلية.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const rawBase = env['VITE_BASE'] || '/';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  return {
    base,
    plugins: [react()],
  };
});
