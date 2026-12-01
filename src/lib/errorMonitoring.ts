/**
 * Lightweight Sentry-compatible error monitoring.
 * Set VITE_SENTRY_DSN in environment variables to forward runtime errors to Sentry.
 */

interface ParsedDsn {
  endpoint: string;
  publicKey: string;
}

const parseSentryDsn = (dsn: string): ParsedDsn | null => {
  try {
    const url = new URL(dsn);
    const projectId = url.pathname.replace(/\//g, "");
    const publicKey = url.username;
    if (!projectId || !publicKey) return null;
    return {
      endpoint: `${url.protocol}//${url.host}/api/${projectId}/store/`,
      publicKey,
    };
  } catch {
    return null;
  }
};

export const captureError = (error: unknown, context?: Record<string, unknown>): void => {
  const err = error instanceof Error ? error : new Error(String(error));
  console.error("[Security/ErrorMonitor]", err.message, context || "");

  const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined;
  if (!dsn) return;

  const parsed = parseSentryDsn(dsn);
  if (!parsed) return;

  const payload = {
    event_id: crypto.randomUUID().replace(/-/g, ""),
    timestamp: new Date().toISOString(),
    platform: "javascript",
    level: "error",
    exception: {
      values: [
        {
          type: err.name || "Error",
          value: err.message,
          stacktrace: err.stack ? { frames: [{ filename: err.stack.slice(0, 1000) }] } : undefined,
        },
      ],
    },
    extra: context,
  };

  fetch(`${parsed.endpoint}?sentry_version=7&sentry_key=${parsed.publicKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {
    // Ignore telemetry network errors
  });
};

export const initErrorMonitoring = (): void => {
  if (typeof window === "undefined") return;

  window.addEventListener("error", (event) => {
    captureError(event.error || event.message, {
      source: "window.error",
      filename: event.filename,
      lineno: event.lineno,
    });
  });

  window.addEventListener("unhandledrejection", (event) => {
    captureError(event.reason, { source: "unhandledrejection" });
  });
};
