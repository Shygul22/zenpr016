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

  const cleanEmail = email?.trim().toLowerCase();
  if (!paymentId && (!courseId || (!userId && !cleanEmail))) {
    res.status(400).json({ verified: false, error: "paymentId or courseId with userId/email is required" });
    return;
  }

  const fetchWithTimeout = async (url: string, auth: string) => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10_000);
    try {
      return await fetch(url, {
        headers: { Authorization: `Basic ${auth}` },
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeoutId);
    }
  };

  try {
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

    if (paymentId && paymentId.startsWith("pay_")) {
      const r = await fetchWithTimeout(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, auth);
      if (r.ok) {
        const p = (await r.json()) as RazorpayPaymentEntity;
        const isPaid = p.status === "captured" || p.status === "authorized";
        const courseMatches = !courseId || !p.notes?.course_id || p.notes.course_id === courseId;
        const userMatches =
          (!userId && !cleanEmail) ||
          (userId && p.notes?.user_id === userId) ||
          (cleanEmail && p.email?.trim().toLowerCase() === cleanEmail);

        if (isPaid && courseMatches && userMatches) {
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
    const listResp = await fetchWithTimeout("https://api.razorpay.com/v1/payments?count=25", auth);

    if (!listResp.ok) {
      res.status(listResp.status).json({ verified: false, error: "Unable to query Razorpay payments" });
      return;
    }

    const listData = (await listResp.json()) as { items?: RazorpayPaymentEntity[] };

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
    const isTimeout = err instanceof Error && err.name === "AbortError";
    res.status(isTimeout ? 504 : 500).json({
      verified: false,
      error: err instanceof Error ? err.message : "Failed to verify Razorpay payment",
    });
  }
}
