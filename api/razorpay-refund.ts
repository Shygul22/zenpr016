interface RefundRequestBody {
  paymentId?: string;
  amountPaise?: number;
}

interface ApiRequest {
  method?: string;
  body?: RefundRequestBody;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const { paymentId, amountPaise } = req.body || {};
  if (!paymentId || !paymentId.startsWith("pay_")) {
    res.status(400).json({ error: "Valid Razorpay paymentId (pay_...) is required" });
    return;
  }

  const keyId = process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID || "rzp_live_Tw5PL37EvvumV3";
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keySecret) {
    res.status(200).json({
      refunded: false,
      manualRequired: true,
      message: "RAZORPAY_KEY_SECRET is not configured in Vercel Environment Variables.",
    });
    return;
  }

  try {
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const response = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(amountPaise && amountPaise > 0 ? { amount: amountPaise } : {}),
    });

    const data = (await response.json()) as { id?: string; error?: { description?: string } };
    if (!response.ok) {
      res.status(response.status).json({
        refunded: false,
        error: data.error?.description || "Razorpay refund API failed",
      });
      return;
    }

    res.status(200).json({
      refunded: true,
      razorpayRefundId: data.id,
    });
  } catch (err: unknown) {
    res.status(500).json({
      refunded: false,
      error: err instanceof Error ? err.message : "Failed to reach Razorpay refund API",
    });
  }
}
