import { syncPostHog } from '@/lib/posthog';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { MARKETING_CONSENT_KEY, readConsent, hasMarketingConsent, hasReplayConsent, COOKIE_SETTINGS_EVENT, syncMetaPixel } from '@/lib/meta-pixel';
import { syncGoogleAnalytics } from '@/lib/google-analytics';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { allowHostedMetric } from '@/lib/hosted-metrics';
import { Cookie, X } from 'lucide-react';

const STORAGE_KEY = MARKETING_CONSENT_KEY;

export function CookieBanner() {
  const [visible, setVisible] = useState(false);
  const [custom, setCustom] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [replay, setReplay] = useState(false);
  const location = useLocation();
  const [measure, setMeasure] = useState(false);

  const sync = () => {
    syncPostHog();
    syncMetaPixel();
    syncGoogleAnalytics();
    setMeasure(Boolean(allowHostedMetric({url: window.location.href})));
  };
  useEffect(sync, [location.pathname, location.search, location.hash]);

  useEffect(() => {
    const open = () => {
      setCustom(false);
      setMarketing(hasMarketingConsent());
      setReplay(hasReplayConsent());
      setVisible(true);
    };
    if (!['accepted', 'rejected', 'marketing', 'replay'].includes(readConsent() ?? '')) open();
    window.addEventListener(COOKIE_SETTINGS_EVENT, open);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(COOKIE_SETTINGS_EVENT, open);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const save = (ads: boolean, record: boolean) => {
    const choice = ads ? (record ? 'accepted' : 'marketing') : (record ? 'replay' : 'rejected');
    try { localStorage.setItem(STORAGE_KEY, choice); } catch {}
    syncPostHog(record && readConsent() === choice);
    sync();
    setVisible(false);
  };
  const reject = () => save(false, false);
  const button = 'flex-1 border border-[#0d47a1] text-[#0d47a1] text-sm font-medium py-2 rounded-lg hover:bg-blue-50';

  if (!visible) return measure ? <><Analytics beforeSend={allowHostedMetric} /><SpeedInsights beforeSend={allowHostedMetric} /></> : null;

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="הגדרות עוגיות והודעה על הקלטת מסך"
      dir="rtl"
      className="fixed max-h-[85dvh] overflow-y-auto bottom-4 left-4 right-4 md:left-auto md:right-4 md:max-w-md z-40 bg-white rounded-2xl shadow-2xl border border-[#e1e6ec] p-5"
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-[#f0f4ff] flex items-center justify-center flex-shrink-0">
          <Cookie className="w-5 h-5 text-[#0d47a1]" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-[#1a2332] mb-1">עוגיות והקלטת מסך באתר</p>
          <p className="text-xs text-[#6b7c93] leading-relaxed mb-3">
            עוגיות חיוניות משמשות להתחברות ולשמירת הבחירה שלכם. באישורכם, PostHog תקליט את תצוגת האתר, הלחיצות והגלילה בעמודים ציבוריים נבחרים כדי שנוכל לאתר תקלות. לאחר התחברות ניתן לשייך פעילות לחשבון. אפשר לבחור בנפרד מדידה ושיווק.
            {' '}<Link to="/privacy" className="text-[#0d47a1] underline">מדיניות הפרטיות</Link>
          </p>
          {custom && <fieldset className="space-y-3 text-sm mb-4">
            <legend className="font-semibold mb-2">מה לאפשר באתר?</legend>
            <p>עוגיות חיוניות תמיד פעילות</p>
            <label className="block"><input type="checkbox" checked={marketing} onChange={e => setMarketing(e.target.checked)} /> מדידת ביקורים, ביצועים ופרסום באמצעות Google Analytics, Vercel ו־Meta</label>
            <label className="block"><input type="checkbox" checked={replay} onChange={e => setReplay(e.target.checked)} /> הקלטת מסך וניתוח שימוש באמצעות PostHog</label>
          </fieldset>}
          <div className="flex gap-2">
            <button onClick={() => custom ? save(marketing, replay) : save(true, true)} className={button}>
              {custom ? 'שמירת הבחירה' : 'אישור הכול'}
            </button>
            <button onClick={reject} className={button}>חיוניות בלבד</button>
          </div>
          <button className="w-full underline text-sm mt-3 text-[#0d47a1]" onClick={() => setCustom(!custom)}>
            {custom ? 'חזרה' : 'התאמה אישית'}
          </button>
        </div>
        <button
          onClick={reject}
          aria-label="סגור"
          className="text-[#6b7c93] hover:text-[#1a2332] transition flex-shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
