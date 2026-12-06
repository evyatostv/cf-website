// vite-react-ssg evaluates the entry during static rendering, so load the browser SDK
// only after the app reaches a browser. Auth waits for this initialized singleton
// before it establishes a person's identity.
let posthogClient: Promise<(typeof import("posthog-js"))["default"] | null> = Promise.resolve(null);

if (typeof window !== "undefined") {
  const posthogToken = import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();

  if (posthogToken) {
    posthogClient = import("posthog-js")
      .then(({ default: posthog }) => {
        posthog.init(posthogToken, {
          api_host: import.meta.env.VITE_PUBLIC_POSTHOG_HOST,
          defaults: "2026-08-30",
          capture_exceptions: true,
          logs: {
            serviceName: "clinicflow-web",
            environment: import.meta.env.MODE,
          },
        });
        return posthog;
      })
      .catch(() => null);
  } else if (import.meta.env.DEV) {
    console.error(
      "VITE_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once VITE_PUBLIC_POSTHOG_PROJECT_TOKEN is configured",
    );
  }
}

export function getPostHogClient() {
  return posthogClient;
}

// Custom product events use the already-initialized browser singleton. Capture is
// intentionally fire-and-forget so analytics never delays the user action.
export function capturePostHogEvent(event: string, properties?: Record<string, unknown>) {
  void posthogClient.then((posthog) => posthog?.capture(event, properties));
}

// This dedicated PostHog Logs path exports only purpose-written records from this
// integration. It deliberately does not forward the application's console output.
export function logPostHogInfo(message: string, attributes?: Record<string, string | number | boolean | null>) {
  void posthogClient.then((posthog) => posthog?.logger.info(message, attributes));
}

// React Router route boundaries catch rendering and data errors before browser-level
// exception autocapture sees them. Wait for the same initialized browser client so
// the route-level handler can report those exceptions without affecting rendering.
export function captureRouteException(error: unknown) {
  void posthogClient.then((posthog) => posthog?.captureException(error));
}
