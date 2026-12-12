import { useEffect } from "react";
import { isRouteErrorResponse, useRouteError } from "react-router";
import * as Sentry from "@sentry/react";
import type { RouteRecord } from "vite-react-ssg";
import { captureRouteException } from "@/lib/posthog";
function RedirectToNoSubscription() {
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.location.replace("/clinic-software-no-subscription");
    }
  }, []);
  return <meta httpEquiv="refresh" content="0; url=/clinic-software-no-subscription" />;
}
function RedirectToDemo() {
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const source = params.get("utm_source") || "organic";
      const medium = params.get("utm_medium") || "social";
      const campaign = params.get("utm_campaign") || "doctor_hospital_private";
      const content = params.get("utm_content") || "short_demo_link";
      const target = `/contact?intent=demo&utm_source=${encodeURIComponent(source)}&utm_medium=${encodeURIComponent(medium)}&utm_campaign=${encodeURIComponent(campaign)}&utm_content=${encodeURIComponent(content)}`;
      window.location.replace(target);
    }
  }, []);
  return (
    <>
      <title data-rh="true">ClinicFlow — דמו</title>
      <meta data-rh="true" name="robots" content="noindex, follow" />
      <meta data-rh="true" name="description" content="בקשו הדגמה קצרה של ClinicFlow — תוכנה מקומית לניהול הפעילות הפרטית של רופאים בישראל." />
      <link data-rh="true" rel="canonical" href="https://www.clinic-flow.co.il/demo" />
      <meta httpEquiv="refresh" content="0; url=/contact?intent=demo" />
    </>
  );
}
import { Layout } from "@/app/components/Layout";
import { RequireAuth } from "@/app/components/RequireAuth";
import { AuthProvider } from "@/lib/auth-context";
import { PaymentProvider } from "@/lib/payment-context";
import { ContentPage } from "@/app/components/ContentPage";
import { contentPages } from "@/app/content/registry";
import { blogPosts } from "@/app/data/blog-posts";
import { AttributionCapture } from "@/app/components/AttributionCapture";

// Root element for every route: the app-wide providers + error boundary wrap
// the visual <Layout /> (which itself renders <Navigation/>, <Outlet/>,
// <Footer/>). This replaces the old App.tsx <RouterProvider> tree so that
// vite-react-ssg owns the router while our providers still wrap it.
function RootProviders() {
  return (
    <Sentry.ErrorBoundary
      fallback={
        <div dir="rtl" style={{ padding: 24, textAlign: "center" }}>
          <p style={{ marginBottom: 12 }}>אירעה תקלה — רעננו את העמוד.</p>
          <button
            onClick={() => window.location.reload()}
            style={{
              padding: "8px 20px",
              borderRadius: 8,
              border: "none",
              background: "#0d47a1",
              color: "#fff",
              cursor: "pointer",
            }}
          >
            רענון העמוד
          </button>
        </div>
      }
    >
      <AuthProvider>
        <PaymentProvider>
          <Layout />
          <AttributionCapture />
        </PaymentProvider>
      </AuthProvider>
    </Sentry.ErrorBoundary>
  );
}

// React Router catches route rendering and data errors before browser-level
// exception autocapture. This single root boundary reports genuine exceptions;
// intentionally thrown route responses and SSR's redacted error are not errors to ingest.
function RootRouteErrorBoundary() {
  const error = useRouteError();
  const shouldCapture = !isRouteErrorResponse(error) && !(error instanceof Error && error.message === "Unexpected Server Error");

  useEffect(() => {
    if (shouldCapture) captureRouteException(error);
  }, [error, shouldCapture]);

  return (
    <div dir="rtl" style={{ padding: 24, textAlign: "center" }}>
      <p style={{ marginBottom: 12 }}>אירעה תקלה — רעננו את העמוד.</p>
      <button
        onClick={() => window.location.reload()}
        style={{
          padding: "8px 20px",
          borderRadius: 8,
          border: "none",
          background: "#0d47a1",
          color: "#fff",
          cursor: "pointer",
        }}
      >
        רענון העמוד
      </button>
    </div>
  );
}

// Content-page routes are auto-collected from the registry (see
// src-2/app/content/registry.ts). Each renders <ContentPage data={...} />
// with the site chrome (they are children of the Layout root).
const contentRoutes: RouteRecord[] = contentPages.map((page) => ({
  path: page.path.replace(/^\//, ""),
  element: <ContentPage data={page} />,
  entry: "src-2/app/components/ContentPage.tsx",
}));

export const routes: RouteRecord[] = [
  {
    path: "/",
    element: <RootProviders />,
    ErrorBoundary: RootRouteErrorBoundary,
    children: [
      { path: "start", lazy: () => import("@/app/pages/DoctorLeadPage").then((m) => ({ Component: m.DoctorLeadPage })) },
      { path: "start/thanks", lazy: () => import("@/app/pages/DoctorLeadPage").then((m) => ({ Component: m.DoctorLeadPage })) },
      {
        index: true,
        lazy: () => import("@/app/pages/HomePage").then((m) => ({ Component: m.HomePage })),
      },
      {
        path: "pricing",
        lazy: () => import("@/app/pages/PricingPage").then((m) => ({ Component: m.PricingPage })),
      },
      {
        path: "features",
        lazy: () => import("@/app/pages/FeaturesPage").then((m) => ({ Component: m.FeaturesPage })),
      },
      { path: "template-guide", lazy: () => import("@/app/pages/TemplateGuidePage").then((m) => ({ Component: m.TemplateGuidePage })) },
      {
        path: "about",
        lazy: () => import("@/app/pages/AboutPage").then((m) => ({ Component: m.AboutPage })),
      },
      {
        path: "contact",
        lazy: () => import("@/app/pages/ContactPage").then((m) => ({ Component: m.ContactPage })),
      },
      {
        path: "partners",
        lazy: () => import("@/app/pages/PartnersPage").then((m) => ({ Component: m.PartnersPage })),
      },
      { path: "demo", element: <RedirectToDemo /> },
      { path: "overview", lazy: () => import("@/app/pages/ClinicFlowOverviewPage").then((m) => ({ Component: m.ClinicFlowOverviewPage })) },
      {
        path: "terms",
        lazy: () => import("@/app/pages/TermsPage").then((m) => ({ Component: m.TermsPage })),
      },
      {
        path: "privacy",
        lazy: () => import("@/app/pages/PrivacyPage").then((m) => ({ Component: m.PrivacyPage })),
      },
      {
        path: "disclaimer",
        lazy: () => import("@/app/pages/DisclaimerPage").then((m) => ({ Component: m.DisclaimerPage })),
      },
      {
        path: "refund",
        lazy: () => import("@/app/pages/RefundPage").then((m) => ({ Component: m.RefundPage })),
      },
      {
        path: "blog",
        lazy: () => import("@/app/pages/BlogPage").then((m) => ({ Component: m.BlogPage })),
      },
      {
        path: "blog/:slug",
        lazy: () => import("@/app/pages/BlogPostPage").then((m) => ({ Component: m.BlogPostPage })),
        // Prerender one static page per blog post that has real content.
        getStaticPaths: () =>
          blogPosts
            .filter((p) => !!p.content?.trim())
            .map((p) => `/blog/${p.slug}`),
      },

      // Competitor comparison redirects to generic no-subscription page
      { path: "clinicflow-vs-tipulog", element: <RedirectToNoSubscription /> },
      { path: "tipulog-alternatives", element: <RedirectToNoSubscription /> },
      { path: "clinicflow-vs-my-cliniq", element: <RedirectToNoSubscription /> },
      { path: "clinicflow-vs-medform", element: <RedirectToNoSubscription /> },
      { path: "best-clinic-software-israel", element: <RedirectToNoSubscription /> },

      ...contentRoutes,

      // --- Excluded from prerender (stay SPA). Kept in the router so client-side
      //     navigation still works; filtered out by `includedRoutes` in main.tsx. ---
      {
        path: "login",
        lazy: () => import("@/app/pages/LoginPage").then((m) => ({ Component: m.LoginPage })),
      },
      {
        path: "signup",
        lazy: () => import("@/app/pages/SignupPage").then((m) => ({ Component: m.SignupPage })),
      },
      {
        path: "beta",
        lazy: () => import("@/app/pages/BetaPage").then((m) => ({ Component: m.BetaPage })),
      },
      {
        path: "dashboard",
        element: (
          <RequireAuth requireOnboarded requireMfa>
            <DashboardLazy />
          </RequireAuth>
        ),
      },
      {
        path: "dashboard/support/devices",
        element: (
          <RequireAuth requireMfa>
            <SupportDevicesLazy />
          </RequireAuth>
        ),
      },
      {
        path: "campaign-dashboard",
        element: (
          <RequireAuth>
            <CampaignDashboardLazy />
          </RequireAuth>
        ),
      },
      {
        path: "payment",
        element: (
          <RequireAuth requireOnboarded requireMfa>
            <PaymentLazy />
          </RequireAuth>
        ),
      },
      {
        path: "thank-you",
        element: (
          <RequireAuth>
            <ThankYouLazy />
          </RequireAuth>
        ),
      },
      { path: "checkout/success", element: <CheckoutSuccessLazy /> },
      { path: "checkout/cancel", element: <CheckoutCancelLazy /> },
      {
        path: "reset-password",
        lazy: () => import("@/app/pages/ResetPasswordPage").then((m) => ({ Component: m.ResetPasswordPage })),
      },
      {
        path: "update-password",
        lazy: () => import("@/app/pages/UpdatePasswordPage").then((m) => ({ Component: m.UpdatePasswordPage })),
      },
      {
        path: "complete-profile",
        element: (
          <RequireAuth>
            <CompleteProfileLazy />
          </RequireAuth>
        ),
      },
      {
        path: "download",
        element: <DownloadLazy />,
      },
      {
        path: "account/orders",
        element: <RequireAuth><OrdersLazy /></RequireAuth>,
      },
      {
        path: "account/renew",
        element: <EmailActionLazy variant="renew" />,
      },
      {
        path: "premium",
        element: <EmailActionLazy variant="premium" />,
      },
      {
        path: "checkout/retry",
        element: <EmailActionLazy variant="retry" />,
      },
      {
        path: "whats-new",
        element: <EmailActionLazy variant="whats-new" />,
      },
      {
        path: "unsubscribe",
        element: <UnsubscribeLazy />,
      },
      {
        path: "*",
        lazy: () => import("@/app/pages/NotFoundPage").then((m) => ({ Component: m.NotFoundPage })),
      },
    ],
  },
];

// Excluded routes that need a wrapper (RequireAuth) can't use route.lazy on the
// same node, so lazy-load their page component with React.lazy + Suspense. These
// paths are never prerendered, so the SSG-vs-Suspense caveat does not apply.
import { lazy, Suspense } from "react";

const SpaFallback = () => (
  <div style={{ minHeight: "60vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
    <div style={{ width: 32, height: 32, border: "3px solid #e1e6ec", borderTopColor: "#1a56db", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} />
    <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
  </div>
);

const DashboardPage = lazy(() => import("@/app/pages/DashboardPage").then((m) => ({ default: m.DashboardPage })));
const SupportDevicesPage = lazy(() => import("@/app/pages/SupportDevicesPage").then((m) => ({ default: m.SupportDevicesPage })));
const CampaignDashboardPage = lazy(() => import("@/app/pages/CampaignDashboardPage").then((m) => ({ default: m.CampaignDashboardPage })));
const PaymentPage = lazy(() => import("@/app/pages/PaymentPage").then((m) => ({ default: m.PaymentPage })));
const CheckoutSuccessPage = lazy(() => import("@/app/pages/CheckoutStatusPages").then((m) => ({ default: m.CheckoutSuccessPage })));
const CheckoutCancelPage = lazy(() => import("@/app/pages/CheckoutStatusPages").then((m) => ({ default: m.CheckoutCancelPage })));
const ThankYouPage = lazy(() => import("@/app/pages/ThankYouPage").then((m) => ({ default: m.ThankYouPage })));
const CompleteProfilePage = lazy(() => import("@/app/pages/CompleteProfilePage").then((m) => ({ default: m.CompleteProfilePage })));
const DownloadPage = lazy(() => import("@/app/pages/EmailDestinationPages").then((m) => ({ default: m.DownloadPage })));
const OrdersPage = lazy(() => import("@/app/pages/EmailDestinationPages").then((m) => ({ default: m.OrdersPage })));
const EmailActionPage = lazy(() => import("@/app/pages/EmailDestinationPages").then((m) => ({ default: m.EmailActionPage })));
const UnsubscribePage = lazy(() => import("@/app/pages/EmailDestinationPages").then((m) => ({ default: m.UnsubscribePage })));

function DashboardLazy() {
  return <Suspense fallback={<SpaFallback />}><DashboardPage /></Suspense>;
}
function SupportDevicesLazy() {
  return <Suspense fallback={<SpaFallback />}><SupportDevicesPage /></Suspense>;
}
function CampaignDashboardLazy() {
  return <Suspense fallback={<SpaFallback />}><CampaignDashboardPage /></Suspense>;
}
function PaymentLazy() {
  return <Suspense fallback={<SpaFallback />}><PaymentPage /></Suspense>;
}
function CheckoutSuccessLazy() { return <Suspense fallback={<SpaFallback />}><CheckoutSuccessPage /></Suspense>; }
function CheckoutCancelLazy() { return <Suspense fallback={<SpaFallback />}><CheckoutCancelPage /></Suspense>; }
function ThankYouLazy() {
  return <Suspense fallback={<SpaFallback />}><ThankYouPage /></Suspense>;
}
function DownloadLazy() {
  return <Suspense fallback={<SpaFallback />}><DownloadPage /></Suspense>;
}
function OrdersLazy() {
  return <Suspense fallback={<SpaFallback />}><OrdersPage /></Suspense>;
}
function EmailActionLazy({ variant }: { variant: "renew" | "premium" | "retry" | "whats-new" }) {
  return <Suspense fallback={<SpaFallback />}><EmailActionPage variant={variant} /></Suspense>;
}
function UnsubscribeLazy() {
  return <Suspense fallback={<SpaFallback />}><UnsubscribePage /></Suspense>;
}
function CompleteProfileLazy() {
  return <Suspense fallback={<SpaFallback />}><CompleteProfilePage /></Suspense>;
}
