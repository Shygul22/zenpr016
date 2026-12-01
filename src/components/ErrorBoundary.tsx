import React from "react";
import { Button } from "@/components/ui/button";
import { ShieldAlert } from "lucide-react";
import { captureError } from "@/lib/errorMonitoring";

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    // Auto-reload once if a lazy-loaded route chunk fails after a new deployment
    const msg = error?.message || "";
    if (
      (msg.includes("Failed to fetch dynamically imported module") ||
        msg.includes("Importing a module script failed")) &&
      !sessionStorage.getItem("ott_chunk_reloaded")
    ) {
      sessionStorage.setItem("ott_chunk_reloaded", "1");
      window.location.reload();
      return;
    }
    captureError(error, { componentStack: errorInfo.componentStack });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-background">
          <ShieldAlert className="h-12 w-12 text-destructive mb-4" />
          <h1 className="text-2xl font-bold font-serif mb-2">Something went wrong</h1>
          <p className="text-sm text-muted-foreground mb-6 max-w-md">
            An unexpected error occurred and has been logged. Please reload the page to continue.
          </p>
          <Button onClick={() => window.location.reload()}>Reload App</Button>
        </div>
      );
    }
    return this.props.children;
  }
}
