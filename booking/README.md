# ClinicFlow website booking pilot

Use synthetic records only. From this folder on Node 24+ run `node demo.mjs`. Open the two loopback URLs printed by the command. Use the temporary code in the staff page. Stop with Ctrl+C to erase demo records. Run `node --test *.test.mjs` for automated checks.

## Self-hosted pilot

Use a dedicated HTTPS origin per clinic, separate from the clinic website. Proxy to loopback, rate limit by source at the proxy, restrict the staff paths to staff and disable logging of request bodies, authorization and sensitive responses. Serve the following on the clinic website after replacing the example domain.

```html
<iframe src="https://booking.example.org/" title="בקשת תור במרפאה"
  width="100%" height="940" loading="lazy" referrerpolicy="no-referrer"></iframe>
```

Issue a signed website entitlement as described in ENTITLEMENT.md. Provide a private config file outside the web root with mode 0600. Generate independent random values for staffToken and dataKey using `openssl rand -base64 32` twice. Keep backups of the data key. The service account needs write access only to each doctor's dedicated ClinicFlow calendar. The desktop app must already sync that same calendar. Use test calendars and a separate test project first.

```json
{
  "clinic":"Example Clinic","clinicId":"example-clinic","embedOrigin":"https://www.example.org",
  "doctors":[{"id":"one","name":"Doctor One","calendarId":"dedicated-calendar-id"}],
  "database":"/private/requests.sqlite","serviceAccount":"/private/google.json",
  "publicKey":"/private/issuer-public.pem","license":"signed-token",
  "staffToken":"random-secret","dataKey":"base64-key","port":8787
}
```

Run `node server.mjs /private/config.json`. A server-to-server integration can POST application/json to /requests with the following shape. Use a new UUID for each intended request and the same UUID when retrying. Use an ISO time within 89 days, after obtaining consent. The public form uses Israel local time.

```json
{"requestId":"ae33ea95-3255-4366-9a85-6c4fbaaf615e","name":"Example","phone":"0500000000","email":"example@example.test","age":35,"doctor":"one","kind":"visit","start":"REPLACE_WITH_FUTURE_ISO_TIMESTAMP"}
```

A 201 or 200 response only acknowledges intake. Google receives a tentative event with a short reference. Staff review contact details at /staff/, edit time in Google Calendar, refresh, check availability and call the patient before confirming. Confirmation changes the event to NEW. Desktop imports it on sync as a slot requiring patient assignment. Declining cancels the event. No patient email or SMS is sent.

Before production use, verify real Google access and desktop import, implement conflict prevention across doctors and devices, durable reconciliation, per-user staff accounts with audit trails, retention and deletion policies, abuse controls and automated paid entitlement provisioning. This pilot uses one staff token per clinic. Protect the portal accordingly. A self-hosted clinic needs an always-on server.

## Named reception accounts (pilot)

Run a single server per clinic. Use the same issuer as the website entitlement. After checking payment manually, issue one credential per paid line on the offline issuer machine.

    node reception.mjs example-clinic desk-01 order-123-line-1 one,two /private/issuer.pem

Deliver only the credential to the named staff member through a private channel. Store only the signed seat string in the server config array `receptionSeats`. Remove `staffToken`. When the array is present, even empty, legacy access is disabled. Remove a seat and restart to revoke. To rotate, replace the seat and deliver the new credential. The order reference must be unique per seat. This does not process payments or verify refunds automatically.

The desk lists portal requests for assigned doctors. It supports intake, confirmation, rescheduling, cancellation and queue stages. Queue stages remain in the booking service. Desktop calendar sync imports confirmed bookings and reconciles changes on refresh. Existing desktop-only patient files and appointments are outside the directory. Staff must check Google availability and resolve conflicts before promising a time. External calendar writers can race the availability check. The audit table records actor, action, time and opaque booking reference. The browser clears the view after inactivity. Credentials remain valid until revoked.

Test with fictional data. Run the automated tests and the demo above. For an optional browser check install Playwright with Chromium in a development environment and run `node smoke.mjs`. Verify real calendar permissions, browser session management, retention, backup and restore of the booking service, hosting, and purchase/refund provisioning before onboarding real clinics.
