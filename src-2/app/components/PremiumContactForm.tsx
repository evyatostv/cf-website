import { useEffect, useId, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Mail, Phone, User, Building2 } from 'lucide-react';
import { useSubmitLead } from '@/lib/leads';
import { captureAttribution } from '@/app/components/AttributionCapture';
import { DemoAvailability } from '@/app/components/DemoAvailability';
import { trackMarketingEvent } from '@/lib/marketing-analytics';

export function PremiumContactForm({ mode = 'demo', placement }: { mode?: 'demo' | 'enterprise'; placement?: 'overview' }) {
  const formId = useId();
  const submitLead = useSubmitLead();
  const [searchParams] = useSearchParams();
  const [storedAttribution, setStoredAttribution] = useState<Record<string, string>>({});
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    clinicName: '',
    message: '',
  });
  const sending = useRef(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setStoredAttribution(captureAttribution(searchParams, 'clinicflow_attribution'));
  }, [searchParams]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    if (placement === 'overview') setSuccess(false);
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sending.current) return;
    sending.current = true;
    try {
      setLoading(true);
      setError('');

      const isEnterprise = mode === 'enterprise';
      const attribution = {
        source: storedAttribution.utm_source || searchParams.get('utm_source') || undefined,
        medium: storedAttribution.utm_medium || searchParams.get('utm_medium') || undefined,
        campaign: storedAttribution.utm_campaign || searchParams.get('utm_campaign') || undefined,
        content: storedAttribution.utm_content || searchParams.get('utm_content') || undefined,
      };
      const attributionLabel = Object.values(attribution).filter(Boolean).join('/');
      const landingPath = placement === 'overview' ? '/overview' : storedAttribution.landing_path || window.location.pathname;
      const res = await submitLead({
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        clinicName: formData.clinicName,
        message: `${isEnterprise ? '[פניית Enterprise]' : '[בקשת הדגמה מהאתר]'}\n${formData.message || 'אשמח לקבל הדגמה קצרה של ClinicFlow.'}${attributionLabel ? `\n\nמקור: ${attributionLabel}` : ''}`,
        source: [isEnterprise ? 'enterprise-lead-form' : 'website-demo-form', `landing:${landingPath}`, attributionLabel]
          .filter(Boolean)
          .join('/'),
        attribution,
      });

      if (!res.ok) {
        setError(res.error || 'שגיאה בשליחה. נסו שוב מאוחר יותר.');
        return;
      }
      trackMarketingEvent('contact_submitted', 'premium_contact_form');
      setSuccess(true);
      setFormData({ name: '', email: '', phone: '', clinicName: '', message: '' });
      if (placement !== 'overview') setTimeout(() => setSuccess(false), 5000);
    } catch {
      setError("לא התקבל אישור שליחה. הפרטים נשארו בטופס ואפשר לנסות שוב.");
    } finally {
      sending.current = false;
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="w-full" aria-label="בקשת הדגמה">
      <div className="mb-6">
        <h3 className="text-2xl font-bold text-[#1a2332] mb-2">השאר/י פרטים</h3>
        <p className="text-[#6b7c93]">אנחנו נחזור אליך בקרוב</p>
      </div>

      {mode === 'demo' && <DemoAvailability />}

      {success && (
        <div role="status" className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
          <p className="text-green-600 text-sm">✓ קיבלנו את פרטיך! ניצור איתך קשר בקרוב.</p>
        </div>
      )}

      {error && (
        <div role="alert" className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-red-600 text-sm">{error}</p>
        </div>
      )}

      <div className="space-y-4">
        {/* Name */}
        <div>
          <label htmlFor={`${formId}-name`} className="block text-sm font-medium text-[#1a2332] mb-2">
            שם מלא
          </label>
          <div className="flex items-center h-12 px-3 border border-[#e1e6ec] rounded-lg focus-within:ring-2 focus-within:ring-[#0d47a1] transition-colors overflow-hidden bg-white">
            <User className="w-5 h-5 text-[#6b7c93] flex-shrink-0" />
            <input disabled={loading}
              type="text"
              name="name" id={`${formId}-name`} maxLength={120} autoComplete="name"
              value={formData.name}
              onChange={handleChange}
              className="h-full px-3 w-full outline-none bg-transparent text-base text-[#1a2332]"
              placeholder="שמך המלא"
              required
            />
          </div>
        </div>

        {/* Email */}
        <div>
          <label htmlFor={`${formId}-email`} className="block text-sm font-medium text-[#1a2332] mb-2">
            דוא"ל
          </label>
          <div className="flex items-center h-12 px-3 border border-[#e1e6ec] rounded-lg focus-within:ring-2 focus-within:ring-[#0d47a1] transition-colors overflow-hidden bg-white">
            <Mail className="w-5 h-5 text-[#6b7c93] flex-shrink-0" />
            <input disabled={loading}
              type="email"
              name="email" id={`${formId}-email`} maxLength={254} autoComplete="email"
              value={formData.email}
              onChange={handleChange}
              className="h-full px-3 w-full outline-none bg-transparent text-base text-[#1a2332]"
              placeholder="your@email.com"
              required
            />
          </div>
        </div>

        {/* Phone */}
        <div>
          <label htmlFor={`${formId}-phone`} className="block text-sm font-medium text-[#1a2332] mb-2">
            טלפון <span className="text-[#9aa7b8] text-sm font-normal">(לא חובה)</span>
          </label>
          <div className="flex items-center h-12 px-3 border border-[#e1e6ec] rounded-lg focus-within:ring-2 focus-within:ring-[#0d47a1] transition-colors overflow-hidden bg-white">
            <Phone className="w-5 h-5 text-[#6b7c93] flex-shrink-0" />
            <input disabled={loading}
              type="tel"
              name="phone" id={`${formId}-phone`} maxLength={40} autoComplete="tel"
              value={formData.phone}
              onChange={handleChange}
              className="h-full px-3 w-full outline-none bg-transparent text-base text-[#1a2332]"
              placeholder="05X-XXX-XXXX"
            />
          </div>
        </div>

        {/* Clinic Name */}
        <div>
          <label htmlFor={`${formId}-clinicName`} className="block text-sm font-medium text-[#1a2332] mb-2">
            שם הקליניקה <span className="text-[#9aa7b8] text-sm font-normal">(לא חובה)</span>
          </label>
          <div className="flex items-center h-12 px-3 border border-[#e1e6ec] rounded-lg focus-within:ring-2 focus-within:ring-[#0d47a1] transition-colors overflow-hidden bg-white">
            <Building2 className="w-5 h-5 text-[#6b7c93] flex-shrink-0" />
            <input disabled={loading}
              type="text"
              name="clinicName" id={`${formId}-clinicName`} maxLength={160} autoComplete="organization"
              value={formData.clinicName}
              onChange={handleChange}
              className="h-full px-3 w-full outline-none bg-transparent text-base text-[#1a2332]"
              placeholder="שם הקליניקה"
            />
          </div>
        </div>

        {/* Message */}
        <div>
          <label htmlFor={`${formId}-message`} className="block text-sm font-medium text-[#1a2332] mb-2">
            הודעה <span className="text-[#9aa7b8] text-sm font-normal">(לא חובה)</span>
          </label>
          <textarea disabled={loading}
            name="message" id={`${formId}-message`} maxLength={placement === 'overview' ? 2500 : undefined}
            value={formData.message}
            onChange={handleChange}
            rows={4}
            className="w-full px-3 py-3 bg-white border border-[#e1e6ec] rounded-lg resize-none outline-none focus:ring-2 focus:ring-[#0d47a1] transition-colors text-base text-[#1a2332]"
            placeholder="ספר/י לנו יותר על הצרכים שלך..."
          />
        </div>

        {placement === 'overview' && (
          <p className="text-sm leading-relaxed text-slate-600">
            הפרטים ישמשו לחזרה אליכם לגבי הפנייה. אין להזין פרטים רפואיים או מידע על מטופלים.
            {' '}<a className="font-medium text-[#0d47a1] underline" href="/privacy">מדיניות הפרטיות</a>
          </p>
        )}

        {/* Submit Button */}
        <button
          type="submit"
          disabled={loading}
          className="flex items-center justify-center gap-2 w-full bg-[#0d47a1] hover:bg-[#0a3880] text-white font-semibold py-3.5 rounded-xl shadow-xs hover:shadow-md transition-colors disabled:opacity-50 cursor-pointer text-base"
        >
          {loading ? 'שולח...' : 'שליחת פנייה להדגמה'}
        </button>
      </div>
    </form>
  );
}
