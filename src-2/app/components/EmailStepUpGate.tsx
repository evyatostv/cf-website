import { useEffect, useState } from 'react';
import { emailStepUp } from '@/lib/email-step-up';

export function EmailStepUpGate({ children }: { children: React.ReactNode }) {
  if (import.meta.env.VITE_EMAIL_STEP_UP_ENABLED !== 'true') return <>{children}</>;
  return <EmailStepUpChallenge>{children}</EmailStepUpChallenge>;
}

function EmailStepUpChallenge({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<'loading' | 'needed' | 'verified' | 'error'>('loading');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [lastSent, setLastSent] = useState(0);
  const [clock, setClock] = useState(Date.now());

  async function check() {
    setStatus('loading');
    try {
      const result = await emailStepUp('status');
      if (result.verified) { setStatus('verified'); return; }
      setStatus('needed');
      if (result.retryAfter) {
        setLastSent(Date.now() - (60 - result.retryAfter) * 1000);
        setMessage('קוד האימות נשלח למייל של החשבון.');
      } else await send();
    } catch { setStatus('error'); }
  }

  async function send() {
    setBusy(true);
    setMessage('');
    try {
      const result = await emailStepUp('send');
      if (result.verified) setStatus('verified');
      else { setLastSent(Date.now()); setMessage('שלחנו קוד אימות למייל של החשבון.'); }
    } catch { setMessage('לא הצלחנו לשלוח קוד. נסו שוב בעוד דקה.'); }
    finally { setBusy(false); }
  }

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const result = await emailStepUp('verify', code);
      if (result.verified) { setCode(''); setStatus('verified'); }
    } catch { setMessage('הקוד שגוי או שפג תוקפו. נסו שוב.'); }
    finally { setBusy(false); }
  }

  useEffect(() => { void check(); }, []);
  useEffect(() => {
    if (!lastSent) return;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [lastSent]);
  if (status === 'verified') return <>{children}</>;
  return <main dir="rtl" className="min-h-screen bg-[#f5f7f9] flex items-center justify-center p-5">
    <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl text-center">
      <h1 className="text-2xl font-bold mb-3">אימות הכניסה למייל</h1>
      {status === 'loading' ? <p>בודקים את ההתחברות…</p> : status === 'error' ? <>
        <p>לא הצלחנו לבדוק את האימות. בדקו את החיבור ונסו שוב.</p>
        <button onClick={check} className="mt-4 text-blue-700">נסה/י שוב</button>
      </> : <>
        <p className="text-gray-600 mb-4">הזינו את הקוד בן 6 הספרות שנשלח למייל של החשבון.</p>
        <form onSubmit={verify}>
          <input aria-label="קוד אימות מהמייל" inputMode="numeric" autoComplete="one-time-code" value={code}
            onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
            className="border rounded-lg p-3 w-full text-center text-xl tracking-widest" dir="ltr" />
          <button disabled={busy || code.length !== 6} className="mt-4 w-full rounded-lg bg-blue-800 text-white p-3 disabled:opacity-50">אימות</button>
        </form>
        <button type="button" disabled={busy || clock - lastSent < 60000} onClick={send}
          className="mt-4 text-blue-700 disabled:text-gray-400">שליחה מחדש</button>
        {message && <p role="status" className="mt-3 text-sm">{message}</p>}
      </>}
    </div>
  </main>;
}
