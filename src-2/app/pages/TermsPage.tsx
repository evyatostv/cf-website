import { Seo } from "@/app/components/Seo";

export function TermsPage() {
  return (
    <div className="pt-32 pb-20 min-h-screen" dir="rtl">
      <Seo
        title="תנאי שימוש — ClinicFlow"
        description="תנאי השימוש של ClinicFlow — תוכנה לניהול קליניקה בתשלום חד־פעמי וללא מנוי: תנאי הרישיון, אספקת המוצר, אחריות ושימוש מותר במערכת."
        canonicalPath="/terms"
      />
      <div className="container mx-auto px-6 max-w-4xl">
        <h1 className="text-4xl font-bold text-[#1a2332] mb-2">תנאי שימוש</h1>
        <p className="text-sm text-[#6b7c93] mb-10">עדכון אחרון: 23 בדצמבר 2026 | גרסת מדיניות: 1.2</p>

        <div className="prose prose-lg max-w-none space-y-10 text-[#1a2332]">

          <section>
            <h2 className="text-2xl font-semibold mb-3">1. כללי</h2>
            <p className="text-[#4a5568] leading-relaxed">
              ClinicFlow (להלן: "החברה" או "אנחנו") היא תוכנת ניהול קליניקות לשימוש עצמאי עבור אנשי מקצוע רפואיים בישראל.
              השימוש בתוכנה ו/או באתר clinic-flow.co.il מהווה הסכמה מלאה לתנאים אלו.
              אם אינך מסכים/ה לתנאים, אינך רשאי/ת לעשות שימוש בתוכנה או בשירות.
            </p>
            <h3 className="text-lg font-semibold mt-4">הקלטת מסך באתר באמצעות PostHog</h3>
            <p className="text-[#4a5568] leading-relaxed">
              אנחנו משתמשים ב־PostHog לאבחון תקלות ולשיפור האתר. הקלטת מסך באתר (Session Replay) מאפשרת לצוות שלנו לשחזר את תצוגת העמוד, תנועות הסמן, לחיצות וגלילה. ההקלטה מוגבלת לאתר ואינה כוללת את שולחן העבודה או את תוכנת המרפאה. נפעיל את PostHog רק לאחר בחירה ב״אישור הכול״ או שמירת בחירה מפורשת בהקלטת מסך וניתוח שימוש דרך ״התאמה אישית״. קבלת תנאי השימוש אינה אישור להקלטה. ההקלטה מוגבלת לעמודים ציבוריים נבחרים ואינה פועלת בעמודי החשבון והתשלום. אפשר לסרב או לעצור הקלטות עתידיות בכל עת דרך שינוי העדפות העוגיות במדיניות הפרטיות.
              {' '}<a href="/privacy#session-replay" className="text-[#0d47a1] underline">פרטים על ההקלטות ובקשות מחיקה במדיניות הפרטיות</a>.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">2. הרישיון</h2>
            <p className="text-[#4a5568] leading-relaxed mb-3">
              בעת רכישת הרישיון, ניתן לך רישיון אישי, בלתי-עביר, ללא-בלעדיות, לשימוש בתוכנה על מחשב יחיד.
            </p>
            <ul className="list-disc list-inside space-y-2 text-[#4a5568]">
              <li>הרישיון הוא ליחיד — אסור לשתף, להפיץ, או להשכיר את התוכנה.</li>
              <li>הרישיון מקושר לכתובת ה-MAC של המחשב שבו הופעלה התוכנה לראשונה.</li>
              <li>העברת הרישיון למחשב אחר מחייבת פנייה בכתב אל contact@clinic-flow.co.il.</li>
              <li>אסור לבצע הנדסה לאחור, פירוק קוד, או ניסיון להעתיק את התוכנה.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">2א. הגבלת גיל</h2>
            <p className="text-[#4a5568] leading-relaxed">
              רכישת רישיון דרך אתר clinic-flow.co.il מותרת לבני 18 ומעלה בלבד.
              ביצוע רכישה מהווה הצהרה שהרוכש/ת מלאו לו/ה 18 שנים.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">2ב. אספקת המוצר</h2>
            <p className="text-[#4a5568] leading-relaxed">
              לאחר השלמת התשלום, הרישיון מופעל מיידית. קובץ ההתקנה זמין להורדה מיד עם אישור העסקה.
              לא יחולו עיכובים בהספקת הרישיון — השירות ניתן לאלתר עם אישור חברת האשראי.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">3. רישיון ותכונות</h2>
            <p className="text-[#4a5568] leading-relaxed mb-3">
              ClinicFlow מוצעת כרישיון יחיד הכולל את כל יכולות המערכת, במחיר של 1,499 ₪ למחשב הראשון ו־1,199 ₪ לכל מחשב נוסף באותו חשבון, בתשלום חד־פעמי, וכן כפתרון ארגוני בהתאמה אישית לפי הצורך.
              רכישת הרישיון מקנה גישה לכל יכולות הגרסה הסטנדרטית של המערכת.
            </p>
            <p className="text-[#4a5568] leading-relaxed">
              תיאור התכונות המלא מפורט בעמוד התמחור בעת הרכישה ומהווה חלק בלתי-נפרד מהסכם זה.
              התאמות, אינטגרציות או שירותים מיוחדים במסגרת פתרון Enterprise כפופים להצעה נפרדת ולתנאים שייקבעו בה.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">4. "רישיון לנצח" — הגדרה</h2>
            <p className="text-[#4a5568] leading-relaxed">
              "רישיון לנצח" מתייחס לגרסה שנרכשה של התוכנה. הרישיון אינו מבטיח עדכונים עתידיים, גרסאות חדשות, או המשך פיתוח.
              במקרה שהחברה תפסיק את פיתוח התוכנה, תינתן הודעה מוקדמת של לא פחות מ-90 יום. לא יינתנו החזרים על רישיונות קיימים בסיטואציה זו.
              הגרסה שרכשת תמשיך לעבוד על מחשבך ללא הגבלת זמן כל עוד מערכת ההפעלה שלך תומכת בה.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">5. תמיכה טכנית ושאלות</h2>
            <p className="text-[#4a5568] leading-relaxed">
              ברכישות חדשות החל מ־7 בדצמבר 2026, הרכישה כוללת תמיכה טכנית בהתקנה ובשימוש בתוכנה למשך 12 חודשים ממועד הרכישה.
              רישיון לצמיתות אינו כולל תמיכה טכנית ללא הגבלת זמן. סיום תקופת התמיכה אינו מבטל את הרישיון לגרסה שנרכשה.
              לאחר תקופה זו, תמיכה נוספת כפופה לזמינות ולהסכמה נפרדת מראש על היקף השירות ומחירו, ככל שיוצע. אין חידוש או חיוב אוטומטי.
              התמיכה אינה כוללת התחייבות לפיתוח מותאם אישית, לעדכונים עתידיים או לגרסאות חדשות.
              לגבי רכישות קודמות, אין בעדכון זה כדי לגרוע מהתחייבויות שניתנו בעת הרכישה או מזכויות על פי דין.
              לשאלות כלליות ניתן לפנות ל-<a href="mailto:contact@clinic-flow.co.il" className="text-[#0d47a1] hover:underline">contact@clinic-flow.co.il</a> — אין התחייבות לזמן תגובה.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">6. הגבלת אחריות</h2>
            <p className="text-[#4a5568] leading-relaxed mb-3">
              התוכנה מסופקת "כפי שהיא" (AS-IS). החברה אינה מתחייבת שהתוכנה תהיה נקייה מתקלות, רציפה, או מתאימה למטרה ספציפית.
            </p>
            <p className="text-[#4a5568] leading-relaxed">
              האחריות המקסימלית של החברה בכל מקרה מוגבלת לסכום ששולם על ידי המשתמש עבור הרישיון.
              החברה לא תישא באחריות לנזקים עקיפים, תוצאתיים, אובדן נתונים, הפסד הכנסות, או נזקים מיוחדים.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">7. אחריות המשתמש</h2>
            <ul className="list-disc list-inside space-y-2 text-[#4a5568]">
              <li>המשתמש אחראי בלעדית לגיבוי הנתונים שלו (ראו מדיניות נתונים).</li>
              <li>המשתמש אחראי לציית לחוקי הפרטיות, הרישוי המקצועי, ותקנות הרשומות הרפואיות הרלוונטיות.</li>
              <li>ClinicFlow היא כלי ניהול בלבד — אינה מכשיר רפואי ואינה מספקת המלצות קליניות.</li>
              <li>המשתמש אחראי לשמור על אבטחת המחשב שעליו מותקנת התוכנה.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">8. ביטול רישיון</h2>
            <p className="text-[#4a5568] leading-relaxed">
              החברה רשאית לבטל רישיון ללא החזר כספי במקרים של: הפרת תנאי שימוש, שימוש לרעה, העברת הרישיון ללא אישור, או ביצוע chargeback ללא פנייה מוקדמת לתמיכה.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">9. עדכון תנאים</h2>
            <p className="text-[#4a5568] leading-relaxed">
              החברה רשאית לעדכן תנאים אלו בכל עת. שינויים מהותיים יובאו לידיעת המשתמשים בדוא״ל.
              המשך השימוש לאחר קבלת ההודעה מהווה הסכמה לתנאים המעודכנים.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">10. דין ושיפוט</h2>
            <p className="text-[#4a5568] leading-relaxed">
              הסכם זה כפוף לדין הישראלי. סמכות השיפוט הבלעדית תהיה לבתי המשפט המוסמכים בישראל.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">11. יצירת קשר</h2>
            <p className="text-[#4a5568] leading-relaxed">
              לכל שאלה בנוגע לתנאים אלו: <a href="mailto:contact@clinic-flow.co.il" className="text-[#0d47a1] hover:underline">contact@clinic-flow.co.il</a>
            </p>
          </section>

        </div>
      </div>
    </div>
  );
}
