import { supabase, SUPABASE_ANON_KEY, SUPABASE_URL } from './supabase';

export async function emailStepUp(action: 'status' | 'send' | 'verify', code?: string): Promise<{ verified: boolean; expiresAt?: string; retryAfter?: number }> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error('יש להתחבר מחדש.');
  const response = await fetch(`${SUPABASE_URL}/functions/v1/email-step-up`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${session.access_token}`, apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, code }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error || 'האימות נכשל. נסו שוב.');
  return data;
}
