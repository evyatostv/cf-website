import { createClient } from 'npm:@supabase/supabase-js@2';
import { sendEmail } from '../_shared/send-email.ts';

const respond = (status: number, body: unknown) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

const labels: Record<string, string> = {
  sign_in: 'בוצעה כניסה חדשה לחשבון',
  password_changed: 'סיסמת החשבון שונתה',
  email_changed: 'כתובת האימייל של החשבון שונתה',
  mfa_enabled: 'אימות באפליקציית קודים הופעל',
  mfa_disabled: 'אימות באפליקציית קודים בוטל',
  license_issued: 'הונפק רישיון לחשבון',
  license_activated: 'הרישיון הופעל במחשב',
  license_transferred: 'הרישיון הועבר למחשב אחר',
  license_revoked: 'הרישיון בוטל',
  license_reactivated: 'הרישיון הופעל מחדש',
  license_changed: 'פרטי הרישיון השתנו',
};

Deno.serve(async req => {
  if (req.method !== 'POST') return respond(405, { error: 'Method not allowed' });
  const secret = Deno.env.get('CRON_SECRET');
  if (!secret || req.headers.get('x-cron-secret') !== secret) return respond(401, { error: 'Unauthorized' });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const now = new Date().toISOString();
  const { data: pending, error } = await db.from('security_event_outbox')
    .select('event_key,recipient,event_type,device_label,occurred_at,attempts')
    .is('sent_at', null).lte('next_attempt_at', now).lt('attempts', 8).limit(50);
  if (error) return respond(503, { error: 'Outbox unavailable' });
  let delivered = 0;
  for (const item of pending || []) {
    const { data: claimed, error: claimError } = await db.from('security_event_outbox')
      .update({ attempts: item.attempts + 1, next_attempt_at: new Date(Date.now() + 5 * 60000).toISOString() })
      .eq('event_key', item.event_key).eq('attempts', item.attempts)
      .is('sent_at', null).lte('next_attempt_at', now).select('event_key');
    if (claimError || !claimed?.length) continue;
    const action = labels[item.event_type] || 'בוצעה פעולת אבטחה בחשבון';
    const when = new Intl.DateTimeFormat('he-IL', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jerusalem' })
      .format(new Date(item.occurred_at));
    const device = item.device_label ? `\nמכשיר: ${item.device_label}` : '';
    try {
      await sendEmail({ to: item.recipient, subject: `ClinicFlow: ${action}`,
        text: `${action}\nמועד: ${when} (שעון ישראל)${device}\nאם הפעולה לא בוצעה על ידך, יש לשנות סיסמה ולפנות לתמיכה.`,
        html: `<div dir="rtl" style="font-family:Arial,sans-serif"><h1>התראת אבטחה מ־ClinicFlow</h1><p>${action}</p><p>מועד: ${when} (שעון ישראל)</p>${device ? `<p>${device.slice(1)}</p>` : ''}<p>אם הפעולה לא בוצעה על ידך, יש לשנות סיסמה ולפנות לתמיכה.</p></div>`,
        idempotencyKey: item.event_key,
      });
      await db.from('security_event_outbox').update({ sent_at: new Date().toISOString() }).eq('event_key', item.event_key);
      delivered++;
    } catch {
      await db.from('security_event_outbox')
        .update({ next_attempt_at: new Date(Date.now() + Math.min(60, 2 ** item.attempts) * 60000).toISOString() })
        .eq('event_key', item.event_key);
    }
  }
  return respond(200, { delivered });
});
