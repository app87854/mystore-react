import { sb } from './supabase';

/** اشتراك لحظي بجداول المتجر كما subscribe في النسخة الحية، مع تجميع التحديثات. */
export function subscribeStoreTables(name: string, onChange: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const again = () => {
    clearTimeout(timer);
    timer = setTimeout(onChange, 300);
  };
  const channel = sb.channel(name);
  for (const table of ['invoices', 'customers', 'payments'] as const) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, again);
  }
  channel.subscribe();
  return () => {
    clearTimeout(timer);
    void sb.removeChannel(channel);
  };
}
