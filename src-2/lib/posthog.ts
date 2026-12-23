import { hasReplayConsent } from './meta-pixel';

type Client = (typeof import('posthog-js'))['default'];
const token = import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
const replayPages = new Set(['/', '/features', '/pricing', '/about', '/partners', '/blog', '/terms', '/privacy']);
let client: Client | null = null;
let loading: Promise<void> | undefined;
let enabled = false;
let recording = false;
let blocked = false;
export const POSTHOG_CONSENT_EVENT = 'clinicflow:posthog-consent';

function agreed() {
  return typeof window !== 'undefined' && !blocked && hasReplayConsent();
}

function stopReplay() {
  if (recording) client?.stopSessionRecording();
  recording = false;
}

function applyConsent() {
  if (!client) return;
  if (!agreed()) {
    stopReplay();
    if (enabled) {
      client.reset();
      client.opt_out_capturing();
    }
    enabled = false;
    return;
  }
  if (!enabled) {
    client.opt_in_capturing();
    enabled = true;
    window.dispatchEvent(new Event(POSTHOG_CONSENT_EVENT));
  }
  const { pathname, search, hash } = window.location;
  if (!replayPages.has(pathname) || search || hash) stopReplay();
  else if (!recording) {
    client.startSessionRecording();
    recording = true;
  }
}

export function syncPostHog(choice?: boolean) {
  // A failed storage write must still stop recording in this tab.
  if (choice !== undefined) blocked = !choice;
  if (!token) return;
  if (client) return applyConsent();
  if (!agreed() || loading) return;
  loading = import('posthog-js').then(({ default: sdk }) => {
    if (!agreed()) return;
    sdk.init(token, {
      api_host: import.meta.env.VITE_PUBLIC_POSTHOG_HOST,
      defaults: '2026-08-30',
      disable_session_recording: true,
      session_recording: { maskAllInputs: true, maskTextSelector: '*' },
      capture_exceptions: true,
      logs: { serviceName: 'clinicflow-web', environment: import.meta.env.MODE },
    });
    client = sdk;
    enabled = !sdk.has_opted_out_capturing();
    applyConsent();
    window.dispatchEvent(new Event(POSTHOG_CONSENT_EVENT));
  }).catch(() => {}).finally(() => { loading = undefined; });
}

if (typeof window !== 'undefined') {
  // Stop before React renders a new route. The banner rechecks after navigation.
  for (const method of ['pushState', 'replaceState'] as const) {
    const original = history[method];
    history[method] = function (...args) {
      if (args[2] != null && new URL(String(args[2]), location.href).href !== location.href) stopReplay();
      return original.apply(history, args);
    } as typeof original;
  }
  window.addEventListener('popstate', stopReplay);
  window.addEventListener('hashchange', () => syncPostHog());
  window.addEventListener('pagehide', stopReplay);
  window.addEventListener('pageshow', () => syncPostHog());
  window.addEventListener('storage', () => syncPostHog());
  syncPostHog();
}

export async function getPostHogClient() {
  if (!agreed()) return null;
  await loading;
  return enabled && agreed() ? client : null;
}

// Custom product events use the already-initialized browser singleton. Capture is
// intentionally fire-and-forget so analytics never delays the user action.
export function capturePostHogEvent(event: string, properties?: Record<string, unknown>) {
  void getPostHogClient().then((posthog) => posthog?.capture(event, properties));
}

// This dedicated PostHog Logs path exports only purpose-written records from this
// integration. It deliberately does not forward the application's console output.
export function logPostHogInfo(message: string, attributes?: Record<string, string | number | boolean | null>) {
  void getPostHogClient().then((posthog) => posthog?.logger.info(message, attributes));
}

// React Router route boundaries catch rendering and data errors before browser-level
// exception autocapture sees them. Wait for the same initialized browser client so
// the route-level handler can report those exceptions without affecting rendering.
export function captureRouteException(error: unknown) {
  void getPostHogClient().then((posthog) => posthog?.captureException(error));
}
