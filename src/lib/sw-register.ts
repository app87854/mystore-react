// تسجيل عامل الخدمة: تحديث تلقائي مرة واحدة عند نسخة جديدة دون حلقة إعادة تحميل.
// نستخدم BASE_URL من Vite (المشتق من VITE_BASE) ليبقى النطاق والكاش لكل نسخة مستقلين.
export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;

  let reloaded = false;
  const hadController = !!navigator.serviceWorker.controller;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded || !hadController) return;
    reloaded = true;
    window.location.reload();
  });

  const register = () => {
    const base = import.meta.env.BASE_URL;
    void navigator.serviceWorker
      .register(`${base}sw.js`, { scope: base, updateViaCache: 'none' })
      .then((registration) => {
        void registration.update().catch(() => {});
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden) void registration.update().catch(() => {});
        });
      })
      .catch(() => {});
  };

  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
