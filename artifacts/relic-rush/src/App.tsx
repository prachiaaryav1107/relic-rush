import { ClerkProvider } from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { dark } from "@clerk/themes";
import { Switch, Route, useLocation, Router as WouterRouter } from "wouter";
import GamePage from "@/pages/GamePage";
import SignInPage from "@/pages/SignInPage";
import SignUpPage from "@/pages/SignUpPage";
import InfoPage from "@/pages/InfoPage";

// Resolve the publishable key from window.location.hostname so the same
// build can serve multiple Clerk custom domains. Falls back to the
// Vite-injected env var when the host doesn't map to a custom domain.
const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);

// Set automatically in production by the deployment system. Empty in dev.
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

if (!clerkPubKey) {
  throw new Error(
    "Missing VITE_CLERK_PUBLISHABLE_KEY — Clerk auth was not provisioned correctly.",
  );
}

/**
 * Clerk passes full paths to routerPush/routerReplace, but wouter's
 * setLocation prepends the base. Strip the base prefix from incoming paths
 * to avoid doubling (e.g. `/relic-rush/relic-rush/sign-in`).
 */
function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

/**
 * Relic Rush Clerk theme. Matches the game's dark amber + cyan palette so
 * the sign-in card feels like part of the title screen rather than a
 * generic third-party page.
 */
const clerkAppearance = {
  baseTheme: dark,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: "#ffd700",
    colorForeground: "#fff3d6",
    colorMutedForeground: "#9ec0c8",
    colorDanger: "#ff6b6b",
    colorBackground: "#1a0e08",
    colorInput: "#2a1810",
    colorInputForeground: "#fff3d6",
    colorNeutral: "#7ce0ff",
    fontFamily: "'Segoe UI', system-ui, sans-serif",
    borderRadius: "0.75rem",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox:
      "bg-[#1a0e08] border-2 border-amber-500/40 rounded-2xl w-[440px] max-w-full overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.6)]",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "text-amber-200 font-bold tracking-wide",
    headerSubtitle: "text-cyan-200/80",
    socialButtonsBlockButton:
      "bg-[#2a1810] border border-cyan-300/30 hover:bg-[#3a2418] transition",
    socialButtonsBlockButtonText: "text-cyan-100 font-semibold",
    formFieldLabel: "text-amber-100 font-semibold",
    formFieldInput:
      "bg-[#2a1810] border border-amber-500/30 text-amber-50 placeholder:text-cyan-200/40",
    formButtonPrimary:
      "bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-stone-900 font-bold tracking-wider shadow-lg",
    footerActionLink: "text-cyan-300 hover:text-cyan-200 font-semibold",
    footerActionText: "text-stone-300",
    dividerLine: "bg-amber-500/20",
    dividerText: "text-cyan-200/70 text-xs tracking-widest",
    identityPreviewEditButton: "text-cyan-300 hover:text-cyan-200",
    formFieldSuccessText: "text-emerald-300",
    alert: "bg-red-900/30 border border-red-500/40 rounded-lg",
    alertText: "text-red-200",
    otpCodeFieldInput:
      "bg-[#2a1810] border border-amber-500/30 text-amber-50",
    formFieldRow: "space-y-1",
    main: "px-2 py-2",
    logoBox: "flex justify-center mb-2",
    logoImage: "h-12 w-12",
  },
};

const clerkLocalization = {
  signIn: {
    start: {
      title: "Welcome, runner",
      subtitle: "Sign in to sync your relics across devices",
    },
  },
  signUp: {
    start: {
      title: "Join the rush",
      subtitle: "Create an account to save your progress",
    },
  },
};

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={clerkLocalization}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <Switch>
        <Route path="/sign-in/*?" component={SignInPage} />
        <Route path="/sign-up/*?" component={SignUpPage} />
        <Route path="/info" component={InfoPage} />
        {/* The game itself is a public landing page — no gating. */}
        <Route component={GamePage} />
      </Switch>
    </ClerkProvider>
  );
}

export default function App() {
  return (
    <WouterRouter base={basePath}>
      <ClerkProviderWithRoutes />
    </WouterRouter>
  );
}
