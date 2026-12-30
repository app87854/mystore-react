import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// حقن رقم إصدار مولّد وقت البناء في dist/sw.js مكان __BUILD_VERSION__،
// فيتغير ملف عامل الخدمة مع كل نشر ويعمل التحديث التلقائي مرة واحدة
// دون رفع يدوي لرقم إصدار قد يُنسى. الرقم بصمة أسماء ملفات الحزمة
// وطابع وقت البناء.
function swBuildVersion(): Plugin {
  let outDir = 'dist';
  let bundleFiles: string[] = [];
  return {
    name: 'sw-build-version',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    generateBundle(_options, bundle) {
      bundleFiles = Object.keys(bundle).sort();
    },
    closeBundle() {
      const hash = createHash('sha256')
        .update(bundleFiles.join('\n'))
        .digest('hex')
        .slice(0, 8);
      const version = `${hash}-${Date.now().toString(36)}`;
      const swPath = join(outDir, 'sw.js');
      const source = readFileSync(swPath, 'utf8');
      if (!source.includes('__BUILD_VERSION__')) {
        throw new Error('__BUILD_VERSION__ placeholder missing in dist/sw.js');
      }
      writeFileSync(swPath, source.replaceAll('__BUILD_VERSION__', version));
    },
  };
}

// مسار الأساس بمتغير بيئة كما تنص الخطة: النشر النهائي مكان الحالية يعني
// VITE_BASE=/mystore/، والمعاينة من مستودع mystore-react تعني مسارًا مختلفًا.
// الافتراضي '/' للمعاينة المحلية.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const rawBase = env['VITE_BASE'] || '/';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  return {
    base,
    plugins: [react(), swBuildVersion()],
    build: {
      rollupOptions: {
        output: {
          // فصل مكتبات الطرف الثالث في قطع مستقلة تُخزّن في ذاكرة
          // المتصفح ولا تُعاد مع كل تحديث لكود التطبيق.
          manualChunks(id) {
            if (id.includes('node_modules/react') || id.includes('node_modules/scheduler')) {
              return 'react';
            }
            if (id.includes('node_modules/@supabase')) return 'supabase';
            return undefined;
          },
        },
      },
    },
  };
});
