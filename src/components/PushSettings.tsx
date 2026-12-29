import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../lib/auth';
import { loadPushView, togglePush } from '../lib/push';
import type { PushView } from '../lib/push';
import { Button, Card } from './ui';

interface Feedback {
  ok: boolean;
  message: string;
}

export function PushSettings() {
  const { profile } = useAuth();
  const isAdmin = profile?.role === 'admin';
  const [view, setView] = useState<PushView | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showFeedback = useCallback((next: Feedback | null) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    setFeedback(next);
    if (next) {
      timerRef.current = setTimeout(() => setFeedback(null), 3500);
    }
  }, []);

  const refresh = useCallback(async (): Promise<PushView | null> => {
    const next = await loadPushView(isAdmin);
    setView(next);
    return next;
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    void loadPushView(true).then((next) => {
      if (!cancelled) setView(next);
    });
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string } | null;
      if (data?.type === 'push-resync') void refresh();
    };
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onMessage);
    }
    return () => {
      cancelled = true;
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onMessage);
      }
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isAdmin, refresh]);

  if (!isAdmin) return null;

  const status = view?.status ?? 'إشعارات المتجر اختيارية لهذا الجهاز.';
  const buttonText = busy ? 'جارٍ تحديث الإعداد…' : (view?.buttonText ?? 'تفعيل الإشعارات');
  const disabled = busy || (view?.disabled ?? false);

  const handleToggle = async () => {
    if (busy) return;
    setBusy(true);
    setView((current) => (current ? { ...current, disabled: true } : current));
    const result = await togglePush(isAdmin);
    if (result) showFeedback(result);
    await refresh();
    setBusy(false);
  };

  return (
    <Card>
      <h2>
        <span className="push-title">
          <svg className="bell-ico" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M18 16v-5a6 6 0 1 0-12 0v5l-2 2h16z" />
            <path d="M10 20a2 2 0 0 0 4 0" />
          </svg>
          إشعارات المدير
        </span>
      </h2>
      <div className="push-row">
        <div className="hint" aria-live="polite">
          {status}
        </div>
        <Button
          type="button"
          variant="alt"
          className="btn-sm"
          disabled={disabled}
          onClick={() => void handleToggle()}
        >
          {buttonText}
        </Button>
      </div>
      {feedback ? (
        <p className={feedback.ok ? 'success' : 'error'} role="status">
          {feedback.message}
        </p>
      ) : null}
    </Card>
  );
}
