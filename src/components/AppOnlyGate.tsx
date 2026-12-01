import React, { useEffect } from "react";
import { ShieldAlert, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

const isAllowedClient = (): boolean => {
  if (typeof window === "undefined") return true;
  const host = window.location.hostname;
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "zenpr016.vercel.app"
  ) {
    return true;
  }
  return navigator.userAgent.includes("OptionTamilTraderApp");
};

export const AppOnlyGate = ({ children }: { children: React.ReactNode }) => {
  const allowed = isAllowedClient();
  const isOAuthCallback =
    typeof window !== "undefined" &&
    (window.location.search.includes("code=") ||
      window.location.hash.includes("access_token="));

  const appDeepLink =
    typeof window !== "undefined"
      ? `com.optiontamiltraider.app://open${window.location.search}${window.location.hash}`
      : "com.optiontamiltraider.app://open";

  useEffect(() => {
    if (!allowed && isOAuthCallback) {
      window.location.href = appDeepLink;
    }
  }, [allowed, isOAuthCallback, appDeepLink]);

  if (!allowed) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-background">
        <div className="max-w-md w-full rounded-3xl border border-border/60 bg-card p-8 shadow-xl space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold font-serif">
            {isOAuthCallback ? "Returning to App..." : "Access Restricted"}
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {isOAuthCallback
              ? "Sign-in complete. Tap below if the Option Tamil Trader app does not open automatically."
              : "Direct web browser access is disabled. Please open the official Option Tamil Trader Android app to continue."}
          </p>
          <Button asChild className="w-full rounded-xl gap-2">
            <a href={appDeepLink}>
              <ExternalLink className="h-4 w-4" /> Open in Option Tamil Trader App
            </a>
          </Button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
