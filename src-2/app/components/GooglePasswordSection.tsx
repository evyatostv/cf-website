import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { User } from '@supabase/supabase-js';
import { KeyRound } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { mapAuthError } from '@/lib/auth-errors';
import { evaluatePassword } from '@/lib/password';
import { PasswordStrength } from '@/app/components/ui/password-strength';

function isGooglePasswordSetupEligible(user: User | null) {
  if (!user || user.is_anonymous || !user.email || !user.email_confirmed_at) return false;
  const providers = new Set([
    ...(user.identities?.map(identity => identity.provider) ?? []),
    ...(Array.isArray(user.app_metadata.providers) ? user.app_metadata.providers : []),
    user.app_metadata.provider,
  ]);
  return providers.has('google') && !providers.has('email');
}

// Some hosted GoTrue versions add the password but omit the email identity.
// Save a UX-only completion marker with the password update; it is never trusted
// for authentication, MFA, entitlements, or enabling this operation.
const PASSWORD_SETUP_MARKER = 'clinicflow_password_setup_completed';
const wasSetupCompleted = (user: User) => user.user_metadata?.[PASSWORD_SETUP_MARKER] === true;

const GENERIC_ERROR = 'לא הצלחנו לשמור את הסיסמה. אפשר לנסות שוב.';
function setupError(error: unknown) {
  const code = (error as { code?: string } | null)?.code;
  if (code === 'insufficient_aal') return 'צריך להשלים את האימות הדו־שלבי, ואז לנסות שוב.';
  if (code === 'current_password_required' || code === 'same_password') {
    return 'כבר מוגדרת סיסמה לחשבון. כדי להחליף אותה, אפשר להשתמש באיפוס סיסמה במסך הכניסה.';
  }
  if (code === 'reauthentication_not_valid') return 'קוד האימות לא תקין או שפג תוקפו. נסו שוב או בקשו קוד חדש.';
  return mapAuthError(error);
}

export function GooglePasswordSection({ user }: { user: User }) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [nonce, setNonce] = useState('');
  const [needsCode, setNeedsCode] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const working = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  if (!done && (!isGooglePasswordSetupEligible(user) || wasSetupCompleted(user)) && !open) return null;

  function clearForm() {
    setPassword('');
    setConfirmation('');
    setNonce('');
    setNeedsCode(false);
    setCodeSent(false);
    setError('');
    setOpen(false);
  }

  async function run(work: () => Promise<void>) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError('');
    try {
      // Confirm the current account against Auth. Never accept an editable email.
      const { data, error: authError } = await supabase.auth.getUser();
      if (!mounted.current) return;
      if (authError) throw authError;
      if (data.user?.id !== user.id || data.user.email !== user.email) {
        clearForm();
        setError('החשבון הפעיל השתנה. יש להתחבר לחשבון המתאים ולנסות שוב.');
        return;
      }
      if (!isGooglePasswordSetupEligible(data.user) || wasSetupCompleted(data.user)) {
        setError('לא ניתן להגדיר סיסמה חדשה לחשבון הזה מכאן. אם כבר קיימת סיסמה, אפשר לאפס אותה במסך הכניסה.');
        return;
      }
      await work();
    } catch (err) {
      setError(setupError(err));
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  const sendCode = () => run(async () => {
    const { error: mailError } = await supabase.auth.reauthenticate();
    if (mailError) throw mailError;
    setNonce('');
    setCodeSent(true);
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working.current) return;
    if (!evaluatePassword(password).valid) {
      setError('הסיסמה עדיין לא עומדת בדרישות.');
      return;
    }
    if (password !== confirmation) {
      setError('הסיסמאות אינן תואמות.');
      return;
    }
    if (needsCode && (!codeSent || !/^\d{6}$/.test(nonce))) {
      setError('יש להזין את קוד האימות בן שש הספרות מהמייל.');
      return;
    }
    void run(async () => {
      const { data, error: updateError } = await supabase.auth.updateUser({
        password,
        data: { [PASSWORD_SETUP_MARKER]: true },
        ...(needsCode ? { nonce } : {}),
      });
      if (updateError?.code === 'reauthentication_needed') {
        setNeedsCode(true);
        setCodeSent(false);
        setNonce('');
        return;
      }
      if (updateError) throw updateError;
      if (data.user?.id !== user.id) {
        setError(GENERIC_ERROR);
        return;
      }
      clearForm();
      setDone(true);
    });
  }

  return (
    <section aria-labelledby={`${uid}-title`} className="mt-6 bg-white rounded-2xl shadow-sm border border-[#e1e6ec] p-5 sm:p-6 ph-no-capture" dir="rtl">
      <h2 id={`${uid}-title`} className="flex items-center gap-2 text-lg font-bold text-[#1a2332]">
        <KeyRound className="w-5 h-5 text-[#0d47a1]" aria-hidden="true" />
        הגדרת סיסמה לאפליקציה
      </h2>
      {done ? (
        <p role="status" className="mt-2 text-sm text-green-800">
          הסיסמה נשמרה. אפשר להיכנס לאתר ולאפליקציה עם אותו אימייל והסיסמה החדשה. הכניסה עם Google עדיין זמינה באתר.
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm text-[#53657a]">
            התחברת עם Google. אפשר להוסיף סיסמה לאותו חשבון כדי להיכנס גם עם האימייל והסיסמה, בלי לפתוח חשבון נוסף.
          </p>
          {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
          {!open ? (
            <button type="button" onClick={() => { setError(''); setOpen(true); }} className="mt-4 rounded-lg bg-[#0d47a1] px-4 py-2.5 text-sm font-semibold text-white">
              יצירת סיסמה
            </button>
          ) : (
            <form onSubmit={submit} className="mt-4 max-w-md space-y-4 ph-no-capture" data-sentry-block aria-busy={busy}>
              <p className="text-sm text-[#53657a] ph-mask">האימייל של החשבון: <bdi>{user.email}</bdi></p>
              <div>
                <label className="mb-1 block text-sm font-medium" htmlFor={`${uid}-password`}>סיסמה חדשה</label>
                <input type="password" className="w-full rounded-lg border border-[#e1e6ec] px-4 py-3" dir="ltr" spellCheck={false} id={`${uid}-password`} value={password} onChange={e => setPassword(e.target.value)} required autoComplete="new-password" />
                <PasswordStrength value={password} />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium" htmlFor={`${uid}-confirmation`}>אימות סיסמה</label>
                <input type="password" className="w-full rounded-lg border border-[#e1e6ec] px-4 py-3" dir="ltr" spellCheck={false} id={`${uid}-confirmation`} value={confirmation} onChange={e => setConfirmation(e.target.value)} required autoComplete="new-password" />
              </div>
              {needsCode && (
                <div>
                  <p className="mb-2 text-sm text-[#53657a]">כדי לשמור את הסיסמה בחיבור הזה, נדרש קוד אימות מהמייל.</p>
                  <button type="button" onClick={sendCode} disabled={busy} className="text-sm font-semibold text-[#0d47a1] underline disabled:opacity-60">
                    {codeSent ? 'שליחת קוד חדש' : 'שליחת קוד למייל'}
                  </button>
                  {codeSent && (
                    <>
                      <p role="status" className="mt-2 text-sm text-[#53657a]">הקוד נשלח לכתובת של החשבון.</p>
                      <label className="mt-2 mb-1 block text-sm font-medium" htmlFor={`${uid}-nonce`}>קוד אימות</label>
                      <input type="password" id={`${uid}-nonce`} className="w-full rounded-lg border border-[#e1e6ec] px-4 py-3" dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={nonce} onChange={e => setNonce(e.target.value.replace(/\D/g, ''))} required />
                    </>
                  )}
                </div>
              )}
              <div className="flex flex-wrap gap-3">
                <button type="submit" disabled={busy || (needsCode && !codeSent)} className="rounded-lg bg-[#0d47a1] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
                  {busy ? 'רק רגע…' : 'שמירת סיסמה'}
                </button>
                <button type="button" onClick={clearForm} disabled={busy} className="rounded-lg border border-[#e1e6ec] px-4 py-2.5 text-sm font-semibold disabled:opacity-60">ביטול</button>
              </div>
            </form>
          )}
        </>
      )}
    </section>
  );
}
