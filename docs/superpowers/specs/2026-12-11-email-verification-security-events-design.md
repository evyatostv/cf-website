# Email verification and security events

## Intent

Require a code delivered to the account email after a new website sign-in and before the first online activation of ClinicFlow on a computer. Keep subsequent local PIN unlocks available offline. Email the account owner about successful sign-ins and security or license changes, including a new machine activation.

## Constraints and decisions

- The website and desktop app share Supabase Auth. The website already offers optional TOTP, but Supabase's built-in MFA has no email factor. An email sign-in OTP by itself is not a second factor and must not be presented as one.
- Password or Google sign-in is the first step. A server-generated six-digit email code, valid for five minutes with a resend cooldown and a bounded number of attempts, is the second step. Store only a keyed hash of the code, never the code itself. Deliver through the existing Resend transactional sender. Do not send the code to an email address supplied by the client; use the verified Auth user email.
- On the website, each new Supabase session must pass the email step before access. Refreshing that session must not repeat it. Existing TOTP users must complete their enrolled TOTP as well; an email challenge cannot bypass their factor. Account recovery goes through identity-checked support, never a password-only bypass.
- In the desktop app, require this step before writing a new local activation token or machine binding. A previously activated machine can continue unlocking local clinical data using its PIN or device credential, without network access. Online reactivation on a new machine requires a fresh email challenge.
- A client-only screen is insufficient. Protect licensed account data, purchases, downloads and mutations at the Supabase RLS and Edge Function boundaries with a session-bound server-side verification record. Only the challenge endpoints can operate before verification. Recheck live production policies/functions before enforcing, because local migrations may not describe all dashboard-created objects.
- Authentication events: email after a verified new website sign-in and after initial desktop activation; email after password/2FA changes and license issued, activated, transferred or revoked. Include time and a coarse device/browser description and approximate network location only when reliable. Never include patient data, a full license key, OTP, or a raw IP. Send one notification per distinct event, not on every token refresh. A local PIN unlock is not a new cloud-account sign-in and generates no mail.
- Audit all website routes and backend entry points, including onboarding, payment, downloads, account deletion, license claims, desktop device transfer and recovery. License notifications must originate from durable server events, since a webhook or admin can change a license without an open client.

## Approaches

1. Supabase TOTP MFA is native and offers `aal2`, but does not meet the requested email delivery.
2. Supabase email OTP alone replaces a sign-in method and does not prove both steps.
3. Selected: a custom session-bound email challenge and server authorization gate alongside existing Supabase Auth, with the existing TOTP flow retained. This is more work but meets the requested experience without implying an `aal2` claim that Supabase never issued.

## Rollout and acceptance

Deploy the server gate and challenge endpoints with a controlled rollout so the existing sessions and installed desktop versions cannot be locked out before the new website and desktop builds are available. The known updater failure makes a working direct installer path a prerequisite. Verify a password-only token cannot read licensed rows or download an installer, while the verified session can. Test wrong, expired, replayed and rate-limited codes; Google sign-in; existing TOTP; offline PIN; first and returning machine; transfer and recovery; duplicate and failed notifications. Enable mandatory enforcement only after both clients and delivery are verified in production.
