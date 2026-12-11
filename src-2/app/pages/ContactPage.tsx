import { motion } from "motion/react";
import { Mail, MessageCircle, Send, CheckCircle } from "lucide-react";
import { useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { useSubmitLead } from "@/lib/leads";
import { CONTACT_EMAIL, CONTACT_WHATSAPP_URL } from "@/app/config/site";
import { Seo, SITE_NAME, SITE_ORIGIN } from "@/app/components/Seo";
import { readStoredAttribution } from "@/app/components/AttributionCapture";
import { DemoAvailability } from "@/app/components/DemoAvailability";
import { trackMarketingEvent } from '@/lib/marketing-analytics';
import { capturePostHogEvent } from '@/lib/posthog';

const CONTACT_COPY = {
  general: {
    heading: "בוא נדבר",
    accent: "איך נוכל לעזור?",
    intro: "שאלה על האפליקציה, על ההתקנה, או רוצים לראות אותה עובדת? כתבו ונחזור אליכם.",
    formHeading: "שלח/י הודעה",
    submitLabel: "שלח/י הודעה",
    messagePlaceholder: "ספר/י לנו איך נוכל לעזור...",
    defaultMessage: "פנייה מטופס יצירת הקשר.",
    messageTag: "פנייה מהאתר",
    source: "",
  },
  demo: {
    heading: "בואו לראות את ClinicFlow",
    accent: "בהדגמה קצרה",
    intro: "השאירו שם ואימייל ונחזור אליכם לתיאום — בלי התחייבות.",
    formHeading: "בקשת הדגמה",
    submitLabel: "בקשת הדגמה קצרה",
    messagePlaceholder: "אפשר לציין שעה נוחה או שאלה שחשוב לך שנראה בהדגמה",
    defaultMessage: "אשמח לקבל הדגמה קצרה של ClinicFlow.",
    messageTag: "בקשת הדגמה",
    source: "doctor-demo-request",
  },
  recovery: {
    heading: "עזרה בשחזור גישה למרפאה",
    accent: "אנחנו כאן לעזור",
    intro: "אם ClinicFlow מבקשת לשחזר גישה, אל תמחקו את נתוני המרפאה. כתבו לנו מה מופיע על המסך ונעזור לכם לבדוק את אפשרויות השחזור.",
    formHeading: "פנייה דחופה לתמיכה",
    submitLabel: "שליחת בקשה לעזרה",
    messagePlaceholder: "מה קרה לפני שהמסך הופיע? אפשר לציין אם זה Windows או Mac ואם יש גיבוי, בלי לצרף אותו.",
    defaultMessage: "נדרשת עזרה בשחזור גישה למרפאה (CF-DATA-RESET).",
    messageTag: "שחזור גישה למרפאה · CF-DATA-RESET",
    source: "clinic-recovery-request",
  },
  partnership: {
    heading: "בואו נכיר",
    accent: "ונדבר על שיתוף פעולה",
    intro: "השאירו פרטים ונחזור אליכם לתיאום שיחת היכרות קצרה.",
    formHeading: "פנייה לשיתוף פעולה",
    submitLabel: "שליחת פנייה",
    messagePlaceholder: "אפשר לספר בקצרה על חדרי הקליניקה שאתם משכירים",
    defaultMessage: "נשמח לתאם שיחת היכרות לבדיקת שיתוף פעולה.",
    messageTag: "פנייה לשיתוף פעולה",
    source: "partnership-request",
  },
};

export function ContactPage() {
  const submitLead = useSubmitLead();
  const [searchParams] = useSearchParams();
  const requestedIntent = searchParams.get("intent");
  const intent = requestedIntent === "demo" || requestedIntent === "partnership" || requestedIntent === "recovery" ? requestedIntent : "general";
  const copy = CONTACT_COPY[intent];
  const isRecoveryRequest = intent === "recovery";
  const isPartnershipRequest = intent === "partnership";
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    clinicName: "",
    message: "",
  });
  const sending = useRef(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  // Reset the success banner whenever the user starts a fresh submission or edits
  // a field (WEB-006 — the banner used to persist forever after the first send).
  const updateField = (field: keyof typeof formData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (success) setSuccess(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending.current) return;
    sending.current = true;
    try {
      setLoading(true);
      setError("");
      setSuccess(false);

      const storedAttribution = readStoredAttribution();
      const attribution = ["utm_source", "utm_medium", "utm_campaign", "utm_content"]
        .map((key) => [key, searchParams.get(key) || storedAttribution[key]] as const)
        .filter((entry): entry is readonly [string, string] => Boolean(entry[1]));
      const attributionSource = attribution.map(([, value]) => value).join("/");
      const landingPath = storedAttribution.landing_path || window.location.pathname;
      const source = copy.source
        ? [copy.source, attributionSource, `landing:${landingPath}`].filter(Boolean).join("/")
        : [attributionSource || "contact-page", `landing:${landingPath}`].join("/");
      const message = formData.message.trim() || copy.defaultMessage;

      const res = await submitLead({
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        message: `[${copy.messageTag}]\n${message}\n\nמקור: ${source}`,
        clinicName: formData.clinicName,
        source,
        attribution: {
          source: searchParams.get("utm_source") || storedAttribution.utm_source || undefined,
          medium: searchParams.get("utm_medium") || storedAttribution.utm_medium || undefined,
          campaign: searchParams.get("utm_campaign") || storedAttribution.utm_campaign || undefined,
          content: searchParams.get("utm_content") || storedAttribution.utm_content || undefined,
        },
      });


      if (!res.ok) {
        setError(res.error || "שגיאה בשליחה. נסה/י שוב מאוחר יותר.");
        return;
      }

      if (!isRecoveryRequest) trackMarketingEvent('contact_submitted', 'contact_form');
      capturePostHogEvent('contact_form_submitted', { inquiry_type: intent });
      setSuccess(true);
      setFormData({ name: "", email: "", phone: "", clinicName: "", message: "" });
    } catch {
      setError("לא התקבל אישור שליחה. הפרטים נשארו בטופס ואפשר לנסות שוב.");
    } finally {
      sending.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="pt-32 pb-20">
      <Seo
        title={isRecoveryRequest ? "עזרה בשחזור גישה למרפאה | ClinicFlow" : "צור קשר | ClinicFlow"}
        description="שאלות על ClinicFlow, על ההתקנה או על הרישיון? צרו קשר במייל או בוואטסאפ, או בקשו הדגמה קצרה ללא התחייבות."
        canonicalPath="/contact"
        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "Organization",
            name: SITE_NAME,
            url: SITE_ORIGIN,
            logo: { "@type": "ImageObject", url: `${SITE_ORIGIN}/og-image.png` },
            description:
              "ClinicFlow — תוכנה לניהול קליניקה שעובדת אופליין על המחשב שלך, בתשלום חד־פעמי וללא מנוי. הנתונים נשארים אצלך, בהתאם לתיקון 13.",
            contactPoint: {
              "@type": "ContactPoint",
              contactType: "customer support",
              email: "info@clinic-flow.co.il",
              availableLanguage: ["Hebrew"],
            },
          },
        ]}
      />
      <div className="container mx-auto px-6 max-w-7xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold text-[#1a2332] mb-6">
            {copy.heading}
            <br />
            <span className="text-[#0d47a1]">
              {copy.accent}
            </span>
          </h1>
          <p className="text-xl text-[#6b7c93] max-w-2xl mx-auto">
            {copy.intro}
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-12 max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
          >
            <div className="bg-white rounded-3xl p-5 sm:p-8 border border-[#e1e6ec] mb-8">
              <h2 className="text-2xl font-bold text-[#1a2332] mb-6">צור/י קשר</h2>

              <div className="space-y-6">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-[#e8f4f8] flex items-center justify-center flex-shrink-0">
                    <Mail className="w-6 h-6 text-[#0d47a1]" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-[#1a2332] mb-1">אימייל</h3>
                    <a href={`mailto:${CONTACT_EMAIL}`} className="text-[#6b7c93] hover:text-[#0d47a1] transition-colors">{CONTACT_EMAIL}</a>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-[#e8f4f8] flex items-center justify-center flex-shrink-0">
                    <MessageCircle className="w-6 h-6 text-[#0d47a1]" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-[#1a2332] mb-1">WhatsApp</h3>
                    <a href={CONTACT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="text-[#6b7c93] hover:text-[#0d47a1] transition-colors">שלחו לנו הודעה בוואטסאפ</a>
                  </div>
                </div>

              </div>
            </div>

            <div className="bg-gradient-to-br from-[#0d47a1] to-[#00838f] rounded-3xl p-5 sm:p-8 text-white">
              <h3 className="text-2xl font-bold mb-4">שעות פעילות</h3>
              <div className="space-y-2 text-white/90">
                <p>ראשון - חמישי: 9:00 - 18:00</p>
                <p>יום שישי: 9:00 - 13:00</p>
                <p>שבת: סגור</p>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="bg-white rounded-3xl p-5 sm:p-8 border border-[#e1e6ec]"
          >
            <h2 className="text-2xl font-bold text-[#1a2332] mb-6">{copy.formHeading}</h2>

            {intent === "demo" && <DemoAvailability />}
            {isRecoveryRequest ? (
              <div className="mb-6 rounded-xl border border-[#c9dfee] bg-[#f0f7fc] p-4 text-sm leading-6 text-[#1a2332]">
                <p className="font-semibold">אין צורך לשלוח גיבוי או קוד שחזור</p>
                <p>אל תשלחו פרטי מטופלים, סיסמאות או קבצי מרפאה. קוד המסך <bdi dir="ltr">CF-DATA-RESET</bdi> כבר יתווסף לפנייה.</p>
              </div>
            ) : intent === "general" && (
              <a href="/contact?intent=recovery" className="mb-5 inline-block font-medium text-[#0d47a1] underline underline-offset-4">
                נדרש שחזור גישה למרפאה? לטופס התמיכה
              </a>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label htmlFor="contact-name" className="block text-[#1a2332] mb-2">שם מלא</label>
                <input disabled={loading}
                  id="contact-name"
                  type="text"
                  required
                  autoComplete="name"
                  value={formData.name}
                  onChange={(e) => updateField("name", e.target.value)}
                  className="w-full px-4 py-3 text-base bg-[#f5f7f9] border border-[#e1e6ec] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0d47a1] transition-colors"
                  placeholder="הכנס/י את שמך"
                />
              </div>

              <div>
                <label htmlFor="contact-email" className="block text-[#1a2332] mb-2">אימייל</label>
                <input disabled={loading}
                  id="contact-email"
                  type="email"
                  required
                  autoComplete="email"
                  inputMode="email"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  value={formData.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  className="w-full px-4 py-3 text-base bg-[#f5f7f9] border border-[#e1e6ec] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0d47a1] transition-colors"
                  placeholder="your@email.com"
                />
              </div>

              <div>
                <label htmlFor="contact-phone" className="block text-[#1a2332] mb-2">טלפון <span className="text-[#9aa7b8] text-sm font-normal">(לא חובה)</span></label>
                <input disabled={loading}
                  id="contact-phone"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  value={formData.phone}
                  onChange={(e) => updateField("phone", e.target.value)}
                  className="w-full px-4 py-3 text-base bg-[#f5f7f9] border border-[#e1e6ec] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0d47a1] transition-colors"
                  placeholder="050-1234567"
                />
              </div>

              <div>
                <label htmlFor="contact-clinic" className="block text-[#1a2332] mb-2">{isPartnershipRequest ? "שם החברה" : "שם המרפאה"} <span className="text-[#9aa7b8] text-sm font-normal">(לא חובה)</span></label>
                <input disabled={loading}
                  id="contact-clinic"
                  type="text"
                  autoComplete="organization"
                  value={formData.clinicName}
                  onChange={(e) => updateField("clinicName", e.target.value)}
                  className="w-full px-4 py-3 text-base bg-[#f5f7f9] border border-[#e1e6ec] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0d47a1] transition-colors"
                  placeholder={isPartnershipRequest ? "שם החברה שלכם" : "שם המרפאה שלך"}
                />
              </div>

              <div>
                <label htmlFor="contact-message" className="block text-[#1a2332] mb-2">הודעה <span className="text-[#9aa7b8] text-sm font-normal">(לא חובה)</span></label>
                <textarea disabled={loading}
                  id="contact-message"
                  value={formData.message}
                  onChange={(e) => updateField("message", e.target.value)}
                  rows={4}
                  className="w-full px-4 py-3 text-base bg-[#f5f7f9] border border-[#e1e6ec] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0d47a1] transition-colors resize-y min-h-[120px] sm:min-h-[150px]"
                  placeholder={copy.messagePlaceholder}
                />
              </div>

              {error && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-red-600 text-sm">{error}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 bg-gradient-to-r from-[#0d47a1] to-[#00838f] text-white rounded-xl font-semibold hover:shadow-lg hover:shadow-[#0d47a1]/30 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Send className="w-5 h-5" />
                {loading ? "שולח/ת..." : copy.submitLabel}
              </button>
            </form>

            {success && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-6 p-4 bg-green-50 border border-green-200 rounded-xl flex items-center gap-3"
              >
                <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
                <p className="text-green-700 font-medium" role="status">{isRecoveryRequest ? "הפנייה התקבלה וסומנה כדחופה לצוות התמיכה. בינתיים אל תמחקו את נתוני המרפאה." : "תודה על פנייתך! ניצור איתך קשר בקרוב."}</p>
              </motion.div>
            )}
          </motion.div>
        </div>
      </div>
    </div>
  );
}
