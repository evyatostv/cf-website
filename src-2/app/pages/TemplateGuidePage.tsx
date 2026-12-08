import { useState } from "react";
import { Seo } from "@/app/components/Seo";

export const templateAIPrompt = `את/ה עוזר/ת לי, רופא/ה המשתמש/ת ב-ClinicFlow, לתכנן תבנית מסמך אישית. נהל/י איתי שיחה לפני יצירת הקובץ. אל תייצר/י תבנית בתשובה הראשונה.

תחילה שאל/י שאלות מדויקות על: סוג המסמך והמטרה שלו; תחום ההתמחות והקשר השימוש; מי יקרא את המסמך; אילו סעיפים נדרשים ובאיזה סדר; מה קבוע בכל מסמך ומה ישתנה ממטופל לביקור; איזה מידע יוזן אוטומטית ואילו מקומות למילוי ידני דרושים; ניסוח, שפה, טון, כותרות, חתימה, לוגו, מבנה העמוד ודוגמה קיימת שאפשר לתאר ללא פרטי מטופל. שאל/י שאלות המשך ממוקדות לפי התשובות שלי. אם מידע חסר או אינו נתמך במשתני ClinicFlow, הצע/י שדה ריק למילוי ידני ושאל/י כיצד לסמן אותו. אל תמציא/י עובדות רפואיות, משפטיות או הנחיות טיפול.

לפני היצירה, סכם/י את הדרישות בקצרה ובקש/י ממני לאשר אותן. רק לאחר שאאשר, צור/י את הקובץ. אל תבקש/י פרטים מזהים או רפואיים של מטופלים אמיתיים; השתמש/י בדוגמאות מומצאות בלבד.

בסיום החזר/י קובץ JSON תקין בקידוד UTF-8, ללא הסבר בתוך הקובץ, במבנה:
{"schemaVersion":1,"name":"שם התבנית","type":"visit_summary","htmlBody":"<div>תוכן התבנית</div>"}

בחר/י type אחד בלבד מבין: visit_summary, referral_letter, medical_certificate, prescription, general_letter, receipt, invoice, receipt_invoice. סוג זה חייב להיות זהה לסוג שאבחר במסך התבניות באפליקציה. תבניות חוות דעת משתמשות במסלול נפרד; אם זו חוות דעת, הסבר/י זאת ועצור/י לפני יצירת JSON בפורמט הזה. השתמש/י רק ב-HTML סטטי פשוט בתוך htmlBody: כותרות, פסקאות, טבלאות ורשימות. אין לכלול JavaScript, תגי script, iframe, טפסים, אירועי on*, קישורים או תמונות ממקורות חיצוניים, CSS חיצוני, או נתוני מטופל אמיתיים. אין להמציא משתנים. אין להשתמש בלוגיקה, בלוקים או לולאות של תבניות.

משתנים כלליים לדוגמה: {{patient.fullName}}, {{patient.birthDate}}, {{doctor.name}}, {{doctor.license}}, {{doctor.specialty}}, {{print.date}}. למסמכים קליניים שאינם אישור רפואי אפשר להשתמש גם ב-{{visit.visitDate}}, {{visit.chiefComplaint}}, {{visit.history}}, {{visit.exam}}, {{visit.assessment}}, {{visit.plan}}. באישור רפואי השתמש/י רק במשתני certificate.* שמופיעים באפליקציה, ובמסמך כספי רק במשתני receipt.*, invoice.* או receiptInvoice.* לפי סוגו. בקש/י ממני להעתיק לך את רשימת המשתנים מתוך מסך התבניות אם נדרש משתנה שלא מופיע כאן. בחר/י רק משתנים שמתאימים לסוג המסמך; השאר/י מידע אחר כטקסט גלוי או מקום ריק ברור. דאג/י שכל המרכאות, שורות חדשות ותווי HTML מקודדים כראוי ב-JSON. אם אפשר, ספק/י קובץ להורדה עם סיומת .json; אחרת הצג/י את ה-JSON בלבד בתוך בלוק קוד שאוכל לשמור כקובץ. סיים/י בהוראה קצרה לבחור באפליקציה את אותו סוג תבנית, לייבא את הקובץ ולבדוק תצוגה מקדימה ומסמך לדוגמה.`;

export function TemplateGuidePage() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(templateAIPrompt);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  };
  return (
    <main dir="rtl" className="mx-auto max-w-4xl px-6 py-16 text-[#1a2332]">
      <Seo title="יצירת תבנית מסמך אישית | ClinicFlow" description="מדריך ליצירת תבנית JSON אישית וייבואה ל-ClinicFlow." canonicalPath="/template-guide" />
      <h1 className="text-3xl font-bold mb-5">תבנית מסמך שמתאימה למרפאה שלך</h1>
      <p className="mb-5 leading-7">העתיקו את ההנחיה לכלי AI. הכלי ישאל על סוג המסמך, הסעיפים, המשתנים והעיצוב, יסכם את הדרישות לאישורכם, ואז ייצור קובץ JSON. בחרו באפליקציה את אותו סוג תבנית וייבאו את הקובץ במסך ״תבניות״.</p>
      <p className="mb-6 rounded-xl bg-amber-50 p-4">אל תעלו לכלי AI פרטים של מטופלים אמיתיים. בדקו את הנוסח, המשתנים והתצוגה המקדימה לפני שימוש במסמך רפואי.</p>
      <p className="mb-6"><a className="text-[#2756A6] underline" href="https://docs.clinic-flow.co.il/#/app/ai-templates" target="_blank" rel="noopener noreferrer">מדריך מלא: שמירת הקובץ, ייבוא, משתנים ופתרון תקלות</a></p>
      <button type="button" onClick={copy} className="rounded-lg bg-[#2756A6] px-5 py-3 font-semibold text-white">{copied ? "הפרומפט הועתק" : "העתקת הפרומפט ל־AI"}</button>
      <pre dir="rtl" className="mt-5 whitespace-pre-wrap rounded-xl bg-slate-100 p-5 text-sm leading-7 font-sans">{templateAIPrompt}</pre>
    </main>
  );
}
