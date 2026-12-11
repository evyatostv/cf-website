import { createClient } from 'npm:@supabase/supabase-js@2';
import { sendEmail } from '../_shared/send-email.ts';
import { assertCode, createCode, hashCode } from '../_shared/email-code.mjs';

const allowedOrigins = new Set(['https://clinic-flow.co.il', 'https://www.clinic-flow.co.il',
  'http://localhost:5173', 'http://127.0.0.1:5173',
  Deno.env.get('SITE_ORIGIN')].filter(Boolean));
Deno.serve(async (req) => {
  const origin = req.headers.get('Origin');
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': origin && allowedOrigins.has(origin) ? origin : 'https://clinic-flow.co.il',
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Vary': 'Origin' };
  const respond = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === 'OPTIONS') return new Response(null, { headers });
  if (req.method !== 'POST') return respond({ error: 'Method not allowed' }, 405);
  const url = Deno.env.get('SUPABASE_URL');
  const anon = Deno.env.get('SUPABASE_ANON_KEY');
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const secret = Deno.env.get('EMAIL_STEP_UP_HMAC_KEY');
  if (!url || !anon || !service || !secret) return respond({ error: 'Verification unavailable' }, 503);
  const authHeader = req.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return respond({ error: 'Unauthorized' }, 401);
  const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user?.id || !user.email || !user.email_confirmed_at) return respond({ error: 'Unauthorized' }, 401);

  // getUser validates the same JWT that carries this session ID. Decode only
  // after successful server validation; never trust a client-provided session.
  let sessionId: string;
  let assurance: string;
  try {
    const payload = JSON.parse(atob(authHeader.slice(7).split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    sessionId = payload.session_id;
    assurance = payload.aal;
    if (!/^[\da-f]{8}-[\da-f-]{27,}$/.test(sessionId)) throw new Error('Missing session');
  } catch { return respond({ error: 'Invalid session' }, 401); }
  if (user.factors?.some(f => f.status === 'verified' && f.factor_type === 'totp') && assurance !== 'aal2') {
    return respond({ error: 'Authenticator verification required first' }, 403);
  }

  const admin = createClient(url, service);
  const { data: row, error: rowError } = await admin.from('email_step_up_sessions')
    .select('verified_at,sent_at,expires_at,attempts').eq('user_id', user.id).eq('session_id', sessionId).maybeSingle();
  if (rowError) return respond({ error: 'Verification unavailable' }, 503);
  const verified = !!row?.verified_at;
  const recordSignIn = async () => {
    const agent = req.headers.get('user-agent') || '';
    const device = /Windows/i.test(agent) ? 'Windows' : /Macintosh/i.test(agent) ? 'Mac' :
      /iPhone|iPad/i.test(agent) ? 'iPhone/iPad' : /Android/i.test(agent) ? 'Android' : 'מכשיר לא מזוהה';
    const browser = /Firefox/i.test(agent) ? 'Firefox' : /Edg\//i.test(agent) ? 'Edge' :
      /Chrome/i.test(agent) ? 'Chrome' : /Safari/i.test(agent) ? 'Safari' : '';
    return await admin.from('security_event_outbox').upsert({
      event_key: `sign_in:${sessionId}`, user_id: user.id, recipient: user.email,
      event_type: 'sign_in', device_label: browser ? `${device} · ${browser}` : device,
    }, { onConflict: 'event_key', ignoreDuplicates: true });
  };
  let body: { action?: string; code?: string };
  try { body = await req.json(); } catch { return respond({ error: 'Invalid request' }, 400); }
  if (body.action === 'status') {
    if (verified && (await recordSignIn()).error) return respond({ error: 'Notification unavailable' }, 503);
    return respond({ verified, expiresAt: row?.expires_at || null,
      retryAfter: row?.sent_at ? Math.max(0, 60 - Math.floor((Date.now() - Date.parse(row.sent_at)) / 1000)) : 0 });
  }
  if (body.action === 'send') {
    if (verified) return respond({ verified: true });
    const code = createCode();
    const digest = await hashCode(secret, user.id, sessionId, code);
    const { data: allowed, error } = await admin.rpc('begin_email_step_up',
      { p_user: user.id, p_session: sessionId, p_hash: digest });
    if (error) return respond({ error: 'Verification unavailable' }, 503);
    if (!allowed) return respond({ error: 'Please wait before resending', retryAfter: 60 }, 429);
    try {
      await sendEmail({ to: user.email, subject: 'קוד אימות הכניסה ל־ClinicFlow',
        text: `קוד האימות שלך: ${code}\nהקוד תקף ל־5 דקות. אם לא ניסית להתחבר, החלף/י את סיסמתך ופנה/י לתמיכה.`,
        html: `<div dir="rtl" style="font-family:Arial,sans-serif"><h1>אימות כניסה ל־ClinicFlow</h1><p>קוד האימות שלך:</p><p style="font-size:28px;letter-spacing:5px">${code}</p><p>הקוד תקף ל־5 דקות. אם לא ניסית להתחבר, החלף/י את סיסמתך ופנה/י לתמיכה.</p></div>`,
      });
    } catch {
      // A failed delivery cannot grant access. Do not log the code or email.
      await admin.from('email_step_up_sessions').delete().eq('user_id', user.id).eq('session_id', sessionId);
      return respond({ error: 'Could not send verification email' }, 503);
    }
    return respond({ verified: false, expiresAt: new Date(Date.now() + 300000).toISOString() });
  }
  if (body.action === 'verify') {
    try { assertCode(body.code); } catch { return respond({ error: 'Invalid code' }, 400); }
    const digest = await hashCode(secret, user.id, sessionId, body.code!);
    const { data: success, error } = await admin.rpc('verify_email_step_up',
      { p_user: user.id, p_session: sessionId, p_hash: digest });
    if (error) return respond({ error: 'Verification unavailable' }, 503);
    if (!success) return respond({ error: 'Invalid or expired code' }, 400);
    if ((await recordSignIn()).error) return respond({ error: 'Notification unavailable' }, 503);
    return respond({ verified: true });
  }
  return respond({ error: 'Invalid action' }, 400);
});
