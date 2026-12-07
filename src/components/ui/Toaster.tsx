import { useEffect, useState } from 'react';
import { Check, Info } from 'lucide-react';
import { onToast, type ToastMsg } from '../../lib/fx';
import { useT, type TKey } from '../../i18n';

/** Notifications discrètes en bas de l'écran ; une seule à la fois, elle s'efface toute seule. */
export default function Toaster() {
  const { t } = useT();
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => onToast((m) => { setLeaving(false); setMsg(m); }), []);
  useEffect(() => {
    if (!msg) return;
    const a = setTimeout(() => setLeaving(true), 2600);
    const b = setTimeout(() => setMsg(null), 2950);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [msg]);
  if (!msg) return null;
  const tr = (s: string) => (msg.i18n ? t(s as TKey) : s);
  return (
    <div className={leaving ? 'fx-toast leaving' : 'fx-toast'} role="status" key={msg.id}>
      <span className={`fx-toast-icon ${msg.tone ?? 'ok'}`}>{msg.tone === 'info' ? <Info size={14} /> : <Check size={14} />}</span>
      <span>{tr(msg.text)}</span>
      {msg.action && <button onClick={() => { msg.action!.run(); setLeaving(true); }}>{tr(msg.action.label)}</button>}
    </div>
  );
}
