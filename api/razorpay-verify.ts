interface VerifyRequestBody {
  email?: string;
  courseId?: string;
  userId?: string;
  paymentId?: string;
}

interface RazorpayPaymentEntity {
  id: string;
  status: string;
  amount: number;
  email?: string;
  notes?: Record<string, string>;
  created_at?: number;
}

interface ApiRequest {
  method?: string;
  body?: VerifyRequestBody;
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

  const { email, courseId, userId, paymentId } = req.body || {};
  const keyId = process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID || "rzp_live_Tw5PL37EvvumV3";
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keySecret) {
    res.status(200).json({
      verified: false,
      secretMissing: true,
      message: "RAZORPAY_KEY_SECRET not configured in Vercel.",
    });
    return;
  }

  try {
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

    if (paymentId && paymentId.startsWith("pay_")) {
      const r = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
        headers: { Authorization: `Basic ${auth}` },
      });
      if (r.ok) {
        const p = (await r.json()) as RazorpayPaymentEntity;
        if (p.status === "captured" || p.status === "authorized") {
          res.status(200).json({
            verified: true,
            paymentId: p.id,
            amountInr: p.amount / 100,
          });
          return;
        }
      }
    }

    // Search recent Razorpay payments for matching course_id + user/email
    const listResp = await fetch("https://api.razorpay.com/v1/payments?count=25", {
      headers: { Authorization: `Basic ${auth}` },
    });

    if (!listResp.ok) {
      res.status(listResp.status).json({ verified: false, error: "Unable to query Razorpay payments" });
      return;
    }

    const listData = (await listResp.json()) as { items?: RazorpayPaymentEntity[] };
    const cleanEmail = email?.trim().toLowerCase();

    const matched = (listData.items || []).find((p) => {
      const isPaid = p.status === "captured" || p.status === "authorized";
      if (!isPaid) return false;
      const matchesCourse = courseId && p.notes?.course_id === courseId;
      const matchesUser =
        (userId && p.notes?.user_id === userId) ||
        (cleanEmail && p.email?.trim().toLowerCase() === cleanEmail);
      return Boolean(matchesCourse && matchesUser);
    });

    if (matched) {
      res.status(200).json({
        verified: true,
        paymentId: matched.id,
        amountInr: matched.amount / 100,
      });
      return;
    }

    res.status(200).json({ verified: false });
  } catch (err: unknown) {
    res.status(500).json({
      verified: false,
      error: err instanceof Error ? err.message : "Failed to verify Razorpay payment",
    });
  }
}
