// إعداد Capacitor لتغليف نسخة React في تطبيق أندرويد.
// لا يعتمد على حزمة @capacitor/cli في فحص أنواع الويب، فهو كائن عادي
// تقرؤه أداة Capacitor وقت بناء التطبيق فقط.
const config = {
  appId: 'io.github.app87854.mystore',
  appName: 'سجل الديون',
  webDir: 'dist',
  backgroundColor: '#e9e0d1',
  android: {
    // التطبيق يتصل بقاعدة الإنتاج عبر HTTPS كما في الويب،
    // ولا حاجة لحركة غير مشفرة.
    allowMixedContent: false,
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
