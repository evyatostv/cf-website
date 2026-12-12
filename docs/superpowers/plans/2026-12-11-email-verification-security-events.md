# Email Verification and Security Events Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Require email code verification for new website sessions and first desktop activation, then notify account owners about login and license activity without breaking offline PIN unlock.

**Architecture:** A Supabase Edge Function issues a rate-limited code to the authenticated user's email and verifies it against a session-bound server record. A restrictive RLS gate and explicit Edge Function checks enforce verification on all protected operations. The website and Electron activation paths share the challenge API; a durable notification outbox handles security events.

**Tech Stack:** Supabase Auth/Postgres RLS/Edge Functions, Resend, React/Vite, Electron/Node, existing project test runners.

**Spec:** `docs/superpowers/specs/2026-12-11-email-verification-security-events-design.md`

## Implementation checkpoint (11 Dec 2026)

The challenge API, selected table policies and Edge checks, website account gate,
desktop first-activation flow, and security-event outbox are implemented locally.
Typecheck and seven focused tests pass. No migration, function, workflow or new
installer has been deployed; the server enforcement switch is still OFF.

**Blocking design issue:** Supabase issues an Auth JWT after the password step.
Even while the new RLS/Edge gate blocks selected application resources, that JWT
can call GoTrue Auth APIs directly (including password/email changes and MFA
management). Auth event alerts notify after the change but do not prevent it.
Do not call the current implementation mandatory account-level 2FA, and do not
flip enforcement until an authentication architecture that closes this path is
implemented and tested. Also audit all production RLS policies and SECURITY
DEFINER functions, add a device-scoped binding check that does not require a
new email for each local PIN unlock, and validate the updater/installers.

Production delivery further requires deployed SQL/Edge functions and matching
CRON_SECRET in Supabase and GitHub. Password-change events are queued by an
auth.users trigger but live delivery has not been demonstrated.

## Global Constraints

- Preserve existing TOTP enrollment and require its challenge for enrolled users.
- A local PIN unlock never depends on email delivery or network access.
- Never store a plaintext code or accept the destination email from the client.
- Ship both updated clients and verify the direct installer before enforcing the server gate for existing accounts.
- Patient records and other clinical data stay local.
- The two repositories already contain unrelated working-tree edits; stage only this feature's files.

## Review Focus

- A new password-only session cannot invoke a SECURITY DEFINER license claim RPC or read purchases/orders.
- Google OAuth and password sign-in share the same pending challenge flow, including onboarding redirects.
- A user with TOTP enabled must still prove the TOTP factor; a mail code alone is insufficient.
- Restarting a new desktop activation halfway through cannot preserve a verified local activation.
- A delayed or duplicate outbox delivery cannot send repeated notifications or leak secret values.

---

### Task 1: Server challenge and authorization

**Files:** Create `supabase/migrations/20261211000000_email_step_up.sql`, `supabase/functions/email-step-up/index.ts`, `supabase/functions/_shared/email-step-up.ts`, `supabase/functions/_shared/email-step-up.test.ts`; modify `supabase/config.toml`.

**Interfaces:** `POST /functions/v1/email-step-up` with `action: 'status'|'send'|'verify'`, optional six-digit `code`; authenticated Supabase JWT, no client email. `public.email_step_up_verified()` checks the caller's `session_id`, returns boolean. Server response `{ verified, expiresAt?, retryAfter? }` without revealing code or existence of unrelated accounts.

- [ ] Write tests for issue/verify, expiry, cooldown, six wrong attempts, replay, other session and TOTP pending.
- [ ] Run tests and confirm they fail on missing implementation.
- [ ] Implement service-only challenge records, keyed hash, atomic verify, rate limits and Resend delivery; do not treat send failure as verification.
- [ ] Add a restrictive policy for protected tables and explicit gate for authenticated Edge Functions/RPCs, preserving the challenge endpoint's ability to run before verification.
- [ ] Run tests and local migration/Edge checks; test a raw unverified JWT against representative RLS reads and function calls.

### Task 2: Website sign-in and protected routes

**Files:** Create `src-2/app/components/EmailStepUpGate.tsx`, test `tests/email-step-up.test.mjs`; modify `src-2/app/routes.tsx`, `src-2/app/components/RequireAuth.tsx`, `src-2/app/components/MfaGate.tsx`, `src-2/app/pages/LoginPage.tsx`, `src-2/app/pages/CompleteProfilePage.tsx`, `src-2/app/pages/UpdatePasswordPage.tsx`.

**Interfaces:** The gate calls Task 1's `status/send/verify`; protected content is rendered only after verified status, with existing TOTP challenge first. A separate progress and retry state survives a page refresh in the same session, but not a new login session.

- [ ] Write a failing route test for aal1, existing TOTP, verified and server-error states.
- [ ] Implement the code field, resend cooldown, bounded error UI and route-level gate across all account pages.
- [ ] Run typecheck, build and targeted tests; manually inspect Google and password redirects.

### Task 3: Desktop first activation

**Files:** Modify `ClinicFlow/src/main/supabase.js`, `src/main/index.js`, `src/preload.js`, `src/renderer/app.js`, `src/renderer/sections/auth/activation/index.html`; add focused tests in `src/main/`.

**Interfaces:** Every online activation, transfer, recovery and legacy login path yields `{ code: 'email_verification_required' }` plus pending session context; `activation:sendEmailCode` and `activation:verifyEmailCode` complete Task 1, then resume the exact pending operation only after verified status. No token/machine binding is written before success.

- [ ] Write failing tests for first activation, Google, transfer, recovery, legacy route, wrong code, restart and offline PIN.
- [ ] Add IPC and a Hebrew code-entry screen; keep pending tokens only in the main process, not the renderer or persistent settings.
- [ ] Enforce the gate before any activation token or Keygen machine binding, and retain the existing TOTP challenge.
- [ ] Run targeted tests and package smoke test; validate the direct installer and updater behavior on a clean test machine.

### Task 4: Security notifications

**Files:** Create a migration for `security_event_outbox`, an Edge delivery worker, a shared typed email renderer and tests. Wire auth completion, desktop activation and license mutation sources, including payment webhooks and administrative changes.

**Interfaces:** `event_key` uniquely identifies an actual server event; worker sends once to the authenticated account email and records delivery/retry. Local PIN unlocks do not generate a cloud event.

- [ ] Write failing tests for first login, subsequent new session, password/2FA changes, license issue/activate/transfer/revoke, duplicate and failed delivery.
- [ ] Implement the outbox, branded Hebrew transactional template, event capture and bounded retry.
- [ ] Verify no patient data, code, full key or raw IP appears in message or logs.

### Task 5: Production rollout

**Files:** Operational documentation and config changes in both repos.

- [ ] Audit live Supabase policies/functions against migrations and stage the new endpoints without enforcing mandatory access.
- [ ] Test code delivery using test accounts; test the new website and direct installers on clean Windows/macOS and existing activated devices.
- [ ] Roll out the two client versions, confirm update/download paths, then turn on mandatory server enforcement.
- [ ] Verify live unverified-JWT denial, verified access, security emails, and rollback/monitoring.
