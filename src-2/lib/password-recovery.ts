import type { AuthChangeEvent, Session } from '@supabase/supabase-js';

// Subscribe when the client is created. The initial recovery event can arrive
// before React Router finishes loading the password-reset page.
export function createPasswordRecoveryTracker() {
  let userId: string | null = null;
  const listeners = new Set<() => void>();

  const set = (next: string | null) => {
    if (userId === next) return;
    userId = next;
    listeners.forEach((listen) => listen());
  };

  return {
    observe(event: AuthChangeEvent, session: Session | null) {
      if (event === 'PASSWORD_RECOVERY') {
        set(session?.user.id ?? null);
      } else if (event === 'SIGNED_OUT' || (session && session.user.id !== userId)) {
        set(null);
      }
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    getUserId: () => userId,
    clear: () => set(null),
  };
}
