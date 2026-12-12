import {
  ArrowLeft, CalendarDays, Check, ChevronDown, ClipboardList, FileText,
  HardDrive, MessageCircle, Monitor, ReceiptText, ShieldCheck, UsersRound,
} from "lucide-react";
import { Link } from "react-router";
import { PremiumContactForm } from "@/app/components/PremiumContactForm";
import { Seo } from "@/app/components/Seo";
import { CONTACT_WHATSAPP_URL } from "@/app/config/site";

const features = [
  { Icon: CalendarDays, title: "יומן תורים", copy: "מתכננים את היום, מזיזים תורים ורואים את לוח המרפאה במבט אחד." },
  { Icon: UsersRound, title: "תיקי מטופלים", copy: "הרקע הרפואי, הטיפולים הקבועים והתיעוד הקודם זמינים מתוך התיק." },
  { Icon: ClipboardList, title: "תיעוד ביקורים", copy: "מתעדים את הביקור בצורה מסודרת ושומרים אותו בתיק, לצד ביקורים קודמים." },
  { Icon: FileText, title: "מסמכים וסיכומים", copy: "מפיקים סיכום ביקור או מסמך PDF מתוך התיק ומוצאים אותו שוב בעת הצורך." },
  { Icon: ReceiptText, title: "קבלות ומעקב הכנסות", copy: "מנהלים קבלות וחשבוניות ועוקבים אחרי הפעילות הכספית של המרפאה." },
  { Icon: HardDrive, title: "גיבוי ושחזור", copy: "יוצרים גיבוי מוצפן ושומרים עותק במקום נפרד כדי שתוכלו לשחזר בעת הצורך." },
] as const;

const steps = [
  ["לפני הביקור", "פותחים את התור ביומן, נכנסים לתיק ורואים את התיעוד מהביקור הקודם."],
  ["במהלך הביקור", "מתעדים ממצאים ותוכנית טיפול בלי לדלג בין היומן, מסמכים ותיקיות."],
  ["בסיום הביקור", "מפיקים סיכום PDF, שומרים אותו בתיק, ואם צריך מפיקים גם קבלה."],
] as const;

const faq = [
  ["האם ClinicFlow מתאימה לקליניקה שלי?", "הגרסה הקיימת מתאימה במיוחד לרופאים עצמאיים שעובדים מעמדה אחת, גם לצד עבודה בקופה או בבית חולים. אם יש כמה עובדים שצריכים לעבוד על אותו תיק במקביל, כדאי לדבר איתנו לפני הרכישה."],
  ["איפה נשמר המידע והאם צריך אינטרנט?", "תיקי המטופלים נשמרים במחשב המרפאה, לא בענן. ניהול התורים והתיקים, כתיבת סיכומים והפקת מסמכים עובדים גם בלי אינטרנט. להתקנה, להתחברות ולהפעלת הרישיון נדרש חיבור."],
  ["אפשר לעבוד על אותו תיק משני מחשבים?", "לא במקביל. אפשר לרכוש רישיון לכל מחשב, אבל תיקי המטופלים אינם מסתנכרנים. במעבר למחשב חלופי משתמשים בגיבוי המוצפן ובפרטי השחזור."],
  ["האם יש חיבור לקופות או זימון תורים בווטסאפ?", "לא בגרסה הקיימת. היומן מיועד לתיאום תורים מתוך המרפאה. אם אתם צריכים שיתוף תיקים או חיבור למערכת קיימת, ספרו לנו על הצורך ונבדוק התאמה."],
  ["באילו מחשבים התוכנה עובדת?", "Windows 10 או 11 ב־64 סיביות (Intel או AMD), ו־macOS 12 ומעלה במחשבי Apple Silicon."],
  ["מה קורה אחרי השנה הראשונה?", "הרישיון לגרסה שרכשתם נשאר בתוקף ללא מנוי או חידוש אוטומטי. תמיכה טכנית בהתקנה ובשימוש כלולה ל־12 חודשים ממועד רכישה חדשה."],
] as const;

const cta = "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#0d47a1] px-5 py-3 font-bold text-white hover:bg-[#0a3880] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0d47a1]";
const section = "mx-auto max-w-6xl px-5 sm:px-8";
const heading = "text-3xl sm:text-4xl font-bold tracking-tight leading-tight";
const body = "leading-relaxed text-slate-600";

export function ClinicFlowOverviewPage() {
  return (
    <main dir="rtl" className="overflow-x-clip bg-white text-[#172a44]">
      <Seo
        title="הכירו את ClinicFlow | תוכנה לניהול מרפאה פרטית"
        description="סרטון, מחיר והדגמה של ClinicFlow, תוכנה מקומית בעברית לניהול תיקי מטופלים, תורים וסיכומי ביקור במרפאה פרטית."
        canonicalPath="/overview"
        noindex
      />
      <section className="border-b border-slate-200 bg-[radial-gradient(ellipse_at_top_left,#dceefa,transparent_64%)] bg-[#f3f8fc] pt-28 pb-14 lg:pt-36 lg:pb-20">
        <div className={`${section} grid items-center gap-9 lg:grid-cols-[0.95fr_1.05fr] lg:gap-12`}>
          <div>
            <p className="mb-4 font-bold text-[#0d47a1]">ClinicFlow · ניהול מרפאה פרטית</p>
            <h1 className="text-[clamp(2.4rem,5vw,4rem)] font-bold leading-[1.1] tracking-tight">כל הביקור.<br /> <span className="text-[#0d47a1]">ממחשב אחד.</span></h1>
            <p className={`${body} mt-5 max-w-prose text-lg sm:text-xl`}>
              תיקי מטופלים, יומן תורים וסיכומי ביקור בתוכנה אחת בעברית, על המחשב בקליניקה. נפתחת גם בלי אינטרנט, בלי מנוי חודשי.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <a className={cta} href="#book-demo">בקשת הדגמה <ArrowLeft size={18} aria-hidden="true" /></a>
              <a className="inline-flex min-h-12 items-center font-bold text-[#0d47a1] underline underline-offset-4" href="#overview-price">למחיר הרישיון</a>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-slate-700">
              <li className="flex items-center gap-1.5"><Monitor size={16} aria-hidden="true" /> Windows ו־Mac</li>
              <li className="flex items-center gap-1.5"><ShieldCheck size={16} aria-hidden="true" /> תיקי מטופלים נשמרים מקומית</li>
            </ul>
          </div>
          <figure className="min-w-0 rounded-3xl border border-slate-200 bg-white p-3 shadow-xl shadow-blue-950/10 sm:p-4">
            <video controls playsInline preload="none" poster="/og-image.png" aria-label="סרטון היכרות עם ClinicFlow"
              className="aspect-video w-full rounded-2xl bg-slate-950 object-contain">
              <source src="/clinicflow-promo.mp4" type="video/mp4" />
              <a href="/clinicflow-promo.mp4">פתיחת הסרטון</a>
            </video>
            <figcaption className="px-2 pt-3 pb-1 text-sm text-slate-600">39 שניות על הממשק ותהליך העבודה במרפאה</figcaption>
          </figure>
        </div>
      </section>

      <section aria-labelledby="overview-workflow" className={`${section} py-14 sm:py-20`}>
        <h2 id="overview-workflow" className={heading}>איך נראה ביקור ב־ClinicFlow?</h2>
        <ol className="mt-7 grid gap-4 sm:grid-cols-3">
          {steps.map(([title, copy], i) => (
            <li key={title} className="rounded-2xl border border-slate-200 bg-[#f8fafc] p-5 sm:p-6">
              <span aria-hidden="true" className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 font-bold text-[#0d47a1]">{i + 1}</span>
              <h3 className="mt-3 text-xl font-bold">{title}</h3>
              <p className={`${body} mt-2`}>{copy}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="overview-features" className="border-y border-slate-200 bg-[#f4f8fc] py-14 sm:py-20">
        <div className={section}>
          <h2 id="overview-features" className={heading}>כל מה שצריך לניהול היומיומי</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ Icon, title, copy }) => (
              <article key={title} className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                <Icon className="mb-3 text-[#0d47a1]" size={24} aria-hidden="true" />
                <h3 className="text-xl font-bold">{title}</h3>
                <p className={`${body} mt-2`}>{copy}</p>
              </article>
            ))}
          </div>
          <figure className="mt-8 grid items-center gap-5 overflow-hidden rounded-3xl border border-slate-200 bg-white p-4 sm:p-6 lg:grid-cols-[0.55fr_1fr] lg:gap-10">
            <figcaption className="px-2">
              <h3 className="text-2xl font-bold">המרפאה במבט אחד</h3>
              <p className={`${body} mt-2`}>לוח הבקרה של התוכנה מציג את מה שקורה במרפאה ומאפשר לעבור לעבודה בתיקים, בתורים ובמסמכים.</p>
            </figcaption>
            <img src="/preview/app-home-v3.png" width={1524} height={1032} loading="lazy" decoding="async" alt="צילום מסך של לוח הבקרה של ClinicFlow"
              className="h-auto w-full rounded-xl border border-slate-200" />
          </figure>
        </div>
      </section>

      <section id="overview-price" aria-labelledby="overview-price-title" className={`${section} scroll-mt-24 py-14 sm:py-20`}>
        <div className="grid gap-7 rounded-3xl bg-[#142d50] p-6 text-white sm:p-10 md:grid-cols-[1fr_1fr] md:items-center">
          <div>
            <h2 id="overview-price-title" className="text-lg font-bold text-blue-100">רישיון למחשב הראשון</h2>
            <p className="my-3 text-5xl font-bold"><bdi dir="ltr">₪1,499</bdi></p>
            <p className="text-lg text-blue-100">תשלום חד־פעמי. ללא מנוי.</p>
            <Link to="/pricing" className="mt-4 inline-flex min-h-11 items-center font-semibold text-white underline underline-offset-4">לכל פרטי הרישיון</Link>
          </div>
          <ul className="space-y-4 text-blue-50">
            {[
              "שימוש ללא הגבלת זמן בגרסה שנרכשה",
              "12 חודשי תמיכה טכנית בהתקנה ובשימוש ברכישה חדשה",
              "20% הנחה על כל רישיון נוסף באותו חשבון; הנתונים אינם מסתנכרנים בין מחשבים",
            ].map((copy) => <li key={copy} className="flex gap-2.5"><Check className="mt-0.5 shrink-0 text-emerald-300" size={20} aria-hidden="true" /><span>{copy}</span></li>)}
          </ul>
        </div>
      </section>

      <section aria-labelledby="overview-faq" className={`${section} pb-14 sm:pb-20`}>
        <h2 id="overview-faq" className={heading}>שאלות שכדאי לשאול לפני שבוחרים</h2>
        <div className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200">
          {faq.map(([question, answer]) => (
            <details key={question} className="group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 p-4 font-bold marker:content-none sm:px-6">
                {question}<ChevronDown size={20} aria-hidden="true" className="shrink-0 text-[#0d47a1] group-open:rotate-180" />
              </summary>
              <p className={`${body} px-4 pb-5 sm:px-6`}>{answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section id="book-demo" aria-labelledby="overview-demo" className="scroll-mt-24 border-t border-blue-100 bg-[#eef5fd] py-14 sm:py-20">
        <div className={`${section} grid gap-7 lg:grid-cols-[0.8fr_1.2fr] lg:gap-12`}>
          <div>
            <p className="mb-3 font-bold text-[#0d47a1]">הדגמה אישית · ללא התחייבות</p>
            <h2 id="overview-demo" className={heading}>בואו נראה אם ClinicFlow מתאימה למרפאה שלכם</h2>
            <p className={`${body} mt-4 text-lg`}>נראה איך פותחים תיק, מתעדים ביקור ומפיקים סיכום, ונענה על שאלות לגבי צורת העבודה שלכם.</p>
            <a href={CONTACT_WHATSAPP_URL} className="mt-5 inline-flex min-h-12 items-center gap-2 font-bold text-[#0d47a1] underline underline-offset-4">
              <MessageCircle size={19} aria-hidden="true" /> מעדיפים לשאול בוואטסאפ?
            </a>
          </div>
          <div className="min-w-0 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
            <PremiumContactForm placement="overview" />
          </div>
        </div>
      </section>
    </main>
  );
}
