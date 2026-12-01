import { toast } from "sonner";

export interface RazorpayResponse {
  razorpay_payment_id: string;
  razorpay_order_id?: string;
  razorpay_signature?: string;
}

export interface RazorpayError {
  code?: string;
  description?: string;
  source?: string;
  step?: string;
  reason?: string;
}

export interface RazorpayOptions {
  key?: string;
  amount: number; // in paise (e.g. ₹500 = 50000)
  currency?: string;
  name?: string;
  description?: string;
  image?: string;
  order_id?: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  notes?: Record<string, string>;
  theme?: {
    color?: string;
  };
  handler?: (response: RazorpayResponse) => void;
  onError?: (error: RazorpayError) => void;
  modal?: {
    ondismiss?: () => void;
  };
}

interface RazorpayInstance {
  on: (event: string, callback: (response: { error: RazorpayError }) => void) => void;
  open: () => void;
}

declare global {
  interface Window {
    Razorpay: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

/**
 * Dynamically loads the Razorpay checkout script
 */
export const loadRazorpayScript = (): Promise<boolean> => {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && window.Razorpay) {
      resolve(true);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      script.remove();
      resolve(false);
    };
    document.body.appendChild(script);
  });
};

/**
 * Initiates Razorpay checkout
 */
export const openRazorpayCheckout = async (options: RazorpayOptions): Promise<void> => {
  const loaded = await loadRazorpayScript();
  if (!loaded) {
    throw new Error("Razorpay SDK failed to load. Please check your internet connection.");
  }

  const razorpayKey =
    options.key ||
    import.meta.env.VITE_RAZORPAY_KEY_ID ||
    "rzp_live_Tw5PL37EvvumV3";

  const resolveRazorpayImage = (img?: string): string | undefined => {
    if (!img || img.startsWith("data:")) return undefined;
    if (img.startsWith("https://")) return img;
    if (img.startsWith("/") && typeof window !== "undefined" && window.location.protocol === "https:") {
      return `${window.location.origin}${img}`;
    }
    return undefined;
  };

  const sanitizedContact = (options.prefill?.contact || "").replace(/[^\d+]/g, "");
  const resolvedImage = resolveRazorpayImage(options.image || "/logo.jpeg");

  const rzpOptions: Record<string, unknown> = {
    key: razorpayKey,
    amount: options.amount,
    currency: options.currency || "INR",
    name: options.name || "Option Tamil Trader",
    description: options.description || "Course Enrollment",
    ...(resolvedImage ? { image: resolvedImage } : {}),
    ...(options.order_id ? { order_id: options.order_id } : {}),
    prefill: {
      name: options.prefill?.name || "",
      email: options.prefill?.email || "",
      contact: sanitizedContact,
    },
    notes: options.notes || {},
    theme: {
      color: options.theme?.color || "#006837", // Forest Green brand color
    },
    handler: options.handler,
    modal: {
      ondismiss: options.modal?.ondismiss,
    },
  };

  const razorpayInstance = new window.Razorpay(rzpOptions);

  razorpayInstance.on("payment.failed", function (response: { error: RazorpayError }) {
    console.warn("Razorpay Payment Failed:", response.error);
    const reason = response.error?.description || "Payment was cancelled or failed.";
    if (options.onError) {
      options.onError(response.error);
    } else {
      toast.error(reason);
    }
  });

  razorpayInstance.open();
};
