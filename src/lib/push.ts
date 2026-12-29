import { sb } from './supabase';

// إشعارات Web Push للمديرين فقط، كما في js/push.js في التطبيق الحالي.
// مفاتيح VAPID السرية تبقى على الخادم؛ هنا يُجلب المفتاح العام فقط.

export interface PushView {
  status: string;
  buttonText: string;
  disabled: boolean;
}

export interface PushToggleResult {
  ok: boolean;
  message: string;
}

let vapidPublicKey: string | null = null;
let pushBusy = false;

function isIOSHomeScreenRequired(): boolean {
  const ios =
    /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const navigatorWithStandalone = navigator as Navigator & { standalone?: boolean };
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    navigatorWithStandalone.standalone === true;
  return ios && !standalone;
}

export function pushSupported(): boolean {
  return (
    window.isSecureContext &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function vapidKeyBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const binary = atob((base64Url + padding).replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function loadPushView(isAdmin: boolean): Promise<PushView | null> {
  if (!isAdmin) return null;
  if (isIOSHomeScreenRequired()) {
    return {
      status: 'على iPhone أو iPad، أضف التطبيق إلى الشاشة الرئيسية أولًا.',
      buttonText: 'تفعيل الإشعارات',
      disabled: true,
    };
  }
  if (!pushSupported()) {
    return {
      status: 'هذا المتصفح أو الاتصال لا يدعم Web Push؛ يلزم HTTPS ومتصفح يدعم الإشعارات.',
      buttonText: 'تفعيل الإشعارات',
      disabled: true,
    };
  }
  if (Notification.permission === 'denied') {
    return {
      status: 'إذن الإشعارات مرفوض. غيّر الإذن من إعدادات المتصفح لهذا الموقع.',
      buttonText: 'تفعيل الإشعارات',
      disabled: true,
    };
  }
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      const { error: rpcError } = await sb.rpc('has_push_subscription', { p_endpoint: '' });
      if (rpcError) throw rpcError;
      const { data, error } = await sb.functions.invoke<{ publicKey?: string }>('push-notify', {
        body: { action: 'public_key' },
      });
      if (error || !data?.publicKey) throw new Error('خدمة الإشعارات غير مهيأة على الخادم');
      vapidPublicKey = data.publicKey;
      return {
        status: 'يمكنك تفعيل إشعارات المتجر على هذا الجهاز.',
        buttonText: 'تفعيل الإشعارات',
        disabled: false,
      };
    }
    vapidPublicKey = null;
    const { data: active, error } = await sb.rpc('has_push_subscription', {
      p_endpoint: subscription.endpoint,
    });
    if (error) throw error;
    return {
      status: active
        ? 'هذا الجهاز مسجّل لاستقبال إشعارات المدير.'
        : 'يوجد اشتراك محلي غير مربوط بهذا الحساب.',
      buttonText: active ? 'إيقاف الإشعارات على هذا الجهاز' : 'تفعيل الإشعارات لهذا الحساب',
      disabled: false,
    };
  } catch {
    vapidPublicKey = null;
    return {
      status: 'خدمة الإشعارات غير مهيأة أو تعذر الوصول إليها؛ لن يُطلب إذن المتصفح قبل جاهزية الخادم.',
      buttonText: 'غير متاح قبل الإعداد',
      disabled: true,
    };
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'خطأ غير معروف';
}

export async function togglePush(isAdmin: boolean): Promise<PushToggleResult | null> {
  if (!isAdmin || !pushSupported() || pushBusy) return null;
  if (isIOSHomeScreenRequired()) {
    return { ok: false, message: 'أضف التطبيق إلى الشاشة الرئيسية أولًا على iPhone أو iPad' };
  }
  pushBusy = true;
  try {
    // اطلب الإذن مباشرة من ضغطة المستخدم، قبل أي انتظار شبكي، خصوصًا على iOS.
    if (Notification.permission === 'default') {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') throw new Error('لم يُمنح إذن الإشعارات');
    }
    if (Notification.permission !== 'granted') throw new Error('إذن الإشعارات غير متاح');
    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      const { data: active, error: statusError } = await sb.rpc('has_push_subscription', {
        p_endpoint: subscription.endpoint,
      });
      if (statusError) throw statusError;
      if (active) {
        const { error: deleteError } = await sb.rpc('delete_push_subscription', {
          p_endpoint: subscription.endpoint,
        });
        if (deleteError) throw deleteError;
        await subscription.unsubscribe();
        return { ok: true, message: 'تم إيقاف إشعارات هذا الجهاز' };
      }
    }
    if (!subscription) {
      if (!vapidPublicKey) throw new Error('خدمة الإشعارات غير مهيأة على الخادم بعد');
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: vapidKeyBytes(vapidPublicKey),
      });
    }
    const details = subscription.toJSON();
    const endpoint = details.endpoint;
    const p256dh = details.keys?.['p256dh'];
    const auth = details.keys?.['auth'];
    if (!endpoint || !p256dh || !auth) {
      throw new Error('بيانات اشتراك المتصفح غير مكتملة');
    }
    const { error: saveError } = await sb.rpc('save_push_subscription', {
      p_endpoint: endpoint,
      p_p256dh: p256dh,
      p_auth: auth,
    });
    if (saveError) {
      await subscription.unsubscribe();
      throw saveError;
    }
    return { ok: true, message: 'تم تفعيل إشعارات المدير على هذا الجهاز' };
  } catch (error) {
    return { ok: false, message: 'تعذر تحديث الإشعارات: ' + errorMessage(error) };
  } finally {
    pushBusy = false;
  }
}

export async function pushUnlink(isAdmin: boolean): Promise<void> {
  try {
    if (!isAdmin || !pushSupported()) return;
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) return;
    await sb.rpc('delete_push_subscription', { p_endpoint: subscription.endpoint });
    await subscription.unsubscribe();
  } catch {
    // لا نمنع الخروج
  }
}
