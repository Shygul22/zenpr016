import { useState, useEffect, useRef, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { openRazorpayCheckout } from "@/lib/razorpay";
import { ShieldCheck, Tag, X, ExternalLink, Loader2, CreditCard, CheckCircle2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  course: {
    id: string;
    title: string;
    price: number;
    thumbnail_url?: string;
  };
  user: {
    id: string;
    name?: string;
    email?: string;
    phone?: string;
  };
  firstLessonId?: string;
}

export const CheckoutModal = ({
  isOpen,
  onClose,
  course,
  user,
  firstLessonId,
}: CheckoutModalProps) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    type: "percentage" | "fixed";
    value: number;
    discountAmount: number;
  } | null>(null);
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [isRazorpayOpen, setIsRazorpayOpen] = useState(false);
  const [paymentConfirmed, setPaymentConfirmed] = useState<{ paymentId: string; amount: number } | null>(null);
  const hasFinalizedRef = useRef(false);

  // Mandatory Terms Acceptance Checkbox
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  // Additional fee from global settings (e.g. platform fee)
  const [additionalFee, setAdditionalFee] = useState<number>(0);
  const [additionalFeeLabel, setAdditionalFeeLabel] = useState<string>("Platform & Processing Fee");

  // Fetch fees & active settings
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        interface GlobalSettingsRow {
          additional_fee?: number | null;
          additional_fee_label?: string | null;
        }
        const { data, error } = await (supabase as unknown as {
          from: (table: string) => {
            select: (cols: string) => {
              eq: (col: string, val: string) => {
                maybeSingle: () => Promise<{ data: GlobalSettingsRow | null; error: Error | null }>;
              };
            };
          };
        })
          .from("settings")
          .select("additional_fee, additional_fee_label")
          .eq("id", "global")
          .maybeSingle();

        if (data && !error) {
          if (data.additional_fee !== undefined && data.additional_fee !== null) {
            setAdditionalFee(Number(data.additional_fee));
          }
          if (data.additional_fee_label) {
            setAdditionalFeeLabel(data.additional_fee_label);
          }
        }
      } catch (err) {
        console.error("Error fetching fee settings:", err);
      }
    };

    if (isOpen) {
      hasFinalizedRef.current = false;
      fetchSettings();
    } else {
      toast.dismiss("rzp-confirm");
      hasFinalizedRef.current = false;
      setCouponInput("");
      setAppliedCoupon(null);
      setAcceptedTerms(false);
      setIsProcessingPayment(false);
      setIsRazorpayOpen(false);
    }
  }, [isOpen, course.id]);

  const basePrice = Math.max(0, Number(course.price || 0));

  // Compute discount
  let discountAmount = 0;
  if (appliedCoupon) {
    if (appliedCoupon.type === "percentage") {
      discountAmount = Math.round((basePrice * appliedCoupon.value) / 100);
    } else {
      discountAmount = Math.min(basePrice, appliedCoupon.value);
    }
  }

  const discountedPrice = Math.max(0, basePrice - discountAmount);
  const effectiveAdditionalFee = discountedPrice > 0 ? additionalFee : 0;
  const finalTotal = Math.max(0, discountedPrice + effectiveAdditionalFee);

  // Apply Coupon logic
  const handleApplyCoupon = async () => {
    const cleanCode = couponInput.trim().toUpperCase();
    if (!cleanCode) {
      toast.error("Please enter a coupon code");
      return;
    }

    setIsValidatingCoupon(true);
    try {
      // 1. Check Supabase coupons table
      interface CouponRow {
        discount_value: number;
        discount_type?: string | null;
      }
      const { data: couponData, error } = await (supabase as unknown as {
        from: (table: string) => {
          select: (cols: string) => {
            eq: (col: string, val: string | boolean) => {
              eq: (col: string, val: string | boolean) => {
                maybeSingle: () => Promise<{ data: CouponRow | null; error: Error | null }>;
              };
            };
          };
        };
      })
        .from("coupons")
        .select("*")
        .eq("code", cleanCode)
        .eq("active", true)
        .maybeSingle();

      if (couponData && !error) {
        const discountVal = Number(couponData.discount_value);
        const discountType = (couponData.discount_type || "fixed") as "percentage" | "fixed";
        let calcDiscount = 0;
        if (discountType === "percentage") {
          calcDiscount = Math.round((basePrice * discountVal) / 100);
        } else {
          calcDiscount = Math.min(basePrice, discountVal);
        }

        setAppliedCoupon({
          code: cleanCode,
          type: discountType,
          value: discountVal,
          discountAmount: calcDiscount,
        });
        toast.success(`Coupon "${cleanCode}" applied! Saved ₹${calcDiscount}`);
        setCouponInput("");
        return;
      }

      // 2. Built-in promo fallback (e.g. WELCOME10 for 10% off)
      if (cleanCode === "WELCOME10" || cleanCode === "OTT10") {
        const calcDiscount = Math.round((basePrice * 10) / 100);
        setAppliedCoupon({
          code: cleanCode,
          type: "percentage",
          value: 10,
          discountAmount: calcDiscount,
        });
        toast.success(`Coupon "${cleanCode}" applied! 10% OFF (Saved ₹${calcDiscount})`);
        setCouponInput("");
        return;
      }

      toast.error("Invalid or expired coupon code");
    } catch (err: unknown) {
      console.error("Coupon verification error:", err);
      toast.error("Failed to verify coupon code");
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    toast.info("Coupon removed");
  };

  const finalizeEnrollment = useCallback(
    async (razorpayPaymentId: string, paidAmount: number) => {
      if (hasFinalizedRef.current) return;
      hasFinalizedRef.current = true;

      const paymentMethodStr = appliedCoupon
        ? `Razorpay (${razorpayPaymentId}) [Coupon: ${appliedCoupon.code}]`
        : `Razorpay (${razorpayPaymentId})`;

      // Retry enrollment up to 2 times if transient network failure occurs
      let lastErr: unknown = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          let alreadyRecorded = false;
          if (attempt > 0) {
            const { data: existingPay } = await supabase
              .from("payments")
              .select("id")
              .eq("user_id", user.id)
              .ilike("payment_method", `%${razorpayPaymentId}%`)
              .maybeSingle();
            alreadyRecorded = Boolean(existingPay);
          }

          const [{ error: paymentError }, { data: enrollmentRow, error: enrollError }] = await Promise.all([
            alreadyRecorded
              ? Promise.resolve({ error: null })
              : supabase.from("payments").insert({
                  user_id: user.id,
                  course_id: course.id,
                  amount: paidAmount,
                  status: "completed",
                  payment_method: paymentMethodStr,
                }),
            supabase
              .from("enrollments")
              .upsert(
                { user_id: user.id, course_id: course.id },
                { onConflict: "user_id,course_id" }
              )
              .select()
              .maybeSingle(),
          ]);

          if (paymentError) {
            console.error("Payment record note:", paymentError);
          }
          if (enrollError) throw enrollError;

          if (enrollmentRow) {
            queryClient.setQueryData(["enrollment", course.id, user.id], enrollmentRow);
          }
          localStorage.removeItem("ott_pending_checkout");

          // Trigger background cache invalidations without blocking UI close/navigation
          void Promise.all([
            queryClient.invalidateQueries({ queryKey: ["enrollment", course.id, user.id] }),
            queryClient.invalidateQueries({ queryKey: ["enrollments", user.id] }),
            queryClient.invalidateQueries({ queryKey: ["user-payments", user.id] }),
            queryClient.invalidateQueries({ queryKey: ["user-completed-payments", user.id] }),
            queryClient.invalidateQueries({ queryKey: ["all-progress", user.id] }),
            queryClient.invalidateQueries({ queryKey: ["completed-lessons", user.id] }),
            queryClient.invalidateQueries({ queryKey: ["my-courses", user.id] }),
            queryClient.invalidateQueries({ queryKey: ["my-courses-dashboard", user.id] }),
            queryClient.invalidateQueries({ queryKey: ["admin-payments"] }),
            queryClient.invalidateQueries({ queryKey: ["admin-total-revenue"] }),
            queryClient.invalidateQueries({ queryKey: ["admin-enrollment-counts"] }),
          ]);

          setIsProcessingPayment(false);
          setIsRazorpayOpen(false);
          setPaymentConfirmed({ paymentId: razorpayPaymentId, amount: paidAmount });
          toast.dismiss("rzp-confirm");
          setTimeout(() => {
            setPaymentConfirmed(null);
            onClose();
            if (firstLessonId) {
              navigate(`/courses/${course.id}/learn/${firstLessonId}`);
            }
          }, 1500);
          return;
        } catch (err) {
          lastErr = err;
          if (attempt === 0) {
            await new Promise((r) => setTimeout(r, 500));
          }
        }
      }
      hasFinalizedRef.current = false;
      throw lastErr;
    },
    [appliedCoupon, course.id, firstLessonId, navigate, onClose, queryClient, user.id]
  );

  // Auto-verify immediately when returning from external UPI app (GPay/PhonePe/Paytm) or while Razorpay modal is open
  useEffect(() => {
    if (!isOpen || !isRazorpayOpen || hasFinalizedRef.current) return;

    let isChecking = false;
    let isMounted = true;

    const checkLivePayment = async () => {
      if (!isMounted || isChecking || hasFinalizedRef.current) return;
      isChecking = true;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      try {
        const resp = await fetch("/api/razorpay-verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            email: user.email,
            courseId: course.id,
            userId: user.id,
          }),
        });
        if (resp.ok) {
          const data = (await resp.json()) as { verified?: boolean; paymentId?: string; amountInr?: number };
          if (isMounted && data.verified && data.paymentId && !hasFinalizedRef.current) {
            toast.loading("Confirming enrollment...", { id: "rzp-confirm" });
            await finalizeEnrollment(data.paymentId, data.amountInr ?? finalTotal);
          }
        }
      } catch {
        // Ignore transient timeout while user is still paying
      } finally {
        clearTimeout(timer);
        isChecking = false;
      }
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        void checkLivePayment();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);
    const pollInterval = setInterval(() => {
      void checkLivePayment();
    }, 4000);

    return () => {
      isMounted = false;
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      clearInterval(pollInterval);
    };
  }, [isOpen, isRazorpayOpen, user.email, user.id, course.id, finalTotal, finalizeEnrollment]);

  // Payment Execution
  const handleProceedToPayment = async () => {
    if (!acceptedTerms) {
      toast.error("Please accept the Terms of Service, Refund Policy, and Privacy Policy to proceed.");
      return;
    }

    if (finalTotal <= 0) {
      // Free or 100% discounted course
      setIsProcessingPayment(true);
      try {
        const { error: enrollError } = await supabase.from("enrollments").upsert(
          {
            user_id: user.id,
            course_id: course.id,
          },
          { onConflict: "user_id,course_id" }
        );

        if (enrollError) throw enrollError;

        const { error: paymentError } = await supabase.from("payments").insert({
          user_id: user.id,
          course_id: course.id,
          amount: 0,
          status: "completed",
          payment_method: appliedCoupon ? `Coupon 100% (${appliedCoupon.code})` : "Free Enrollment",
        });

        if (paymentError) {
          console.error("Free payment record error:", paymentError);
        }

        queryClient.invalidateQueries({ queryKey: ["enrollment", course.id, user.id] });
        queryClient.invalidateQueries({ queryKey: ["enrollments", user.id] });
        queryClient.invalidateQueries({ queryKey: ["user-payments", user.id] });
        queryClient.invalidateQueries({ queryKey: ["my-courses", user.id] });
        queryClient.invalidateQueries({ queryKey: ["my-courses-dashboard", user.id] });
        queryClient.invalidateQueries({ queryKey: ["admin-enrollment-counts"] });

        toast.success(`🎉 Congratulations! You are enrolled in ${course.title}.`);
        onClose();

        if (firstLessonId) {
          navigate(`/courses/${course.id}/learn/${firstLessonId}`);
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Unknown error";
        toast.error("Enrollment failed: " + message);
      } finally {
        setIsProcessingPayment(false);
      }
      return;
    }

    if (finalTotal > 0 && finalTotal < 1) {
      toast.error("Minimum payable amount for online payment is ₹1.");
      return;
    }

    // Razorpay Paid Checkout
    hasFinalizedRef.current = false;
    setIsProcessingPayment(true);
    setIsRazorpayOpen(true);

    localStorage.setItem(
      "ott_pending_checkout",
      JSON.stringify({ userId: user.id, courseId: course.id, amount: finalTotal, startedAt: Date.now() })
    );

    try {
      await openRazorpayCheckout({
        amount: Math.round(finalTotal * 100), // in paise
        currency: "INR",
        name: "Option Tamil Trader",
        description: course.title,
        image: course.thumbnail_url || "/logo.jpeg",
        prefill: {
          name: user.name || "",
          email: user.email || "",
          contact: user.phone || "",
        },
        notes: {
          course_id: course.id,
          user_id: user.id,
          coupon_code: appliedCoupon?.code || "",
          additional_fee: effectiveAdditionalFee.toString(),
        },
        handler: async (response) => {
          toast.loading("Confirming enrollment...", { id: "rzp-confirm" });
          try {
            await finalizeEnrollment(response.razorpay_payment_id, finalTotal);
          } catch (err: unknown) {
            setIsRazorpayOpen(false);
            console.error("Payment finalize error:", err);
            toast.error("Payment received, but error recording access. Tap 'Verify & Unlock' on the course page.", {
              id: "rzp-confirm",
            });
          } finally {
            setIsProcessingPayment(false);
          }
        },
        onError: (err) => {
          setIsRazorpayOpen(false);
          setIsProcessingPayment(false);
          toast.error(err?.description || "Payment was cancelled or failed.");
        },
        modal: {
          ondismiss: async () => {
            setIsRazorpayOpen(false);
            setIsProcessingPayment(false);
            // If user exited mid-flow after UPI/bank deducted amount, verify in background with timeout
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 8000);
            try {
              const resp = await fetch("/api/razorpay-verify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                signal: controller.signal,
                body: JSON.stringify({
                  email: user.email,
                  courseId: course.id,
                  userId: user.id,
                }),
              });
              if (resp.ok) {
                const data = (await resp.json()) as { verified?: boolean; paymentId?: string; amountInr?: number };
                if (data.verified && data.paymentId) {
                  await finalizeEnrollment(data.paymentId, data.amountInr ?? finalTotal);
                }
              }
            } catch {
              // Ignore timeout/offline
            } finally {
              clearTimeout(timer);
            }
          },
        },
      });
    } catch (err: unknown) {
      setIsRazorpayOpen(false);
      console.error("Razorpay initiation error:", err);
      const message = err instanceof Error ? err.message : "Failed to start Razorpay. Please check connection.";
      toast.error(message);
      setIsProcessingPayment(false);
    }
  };

  if (paymentConfirmed) {
    return (
      <div className="fixed inset-0 z-[120] flex items-center justify-center bg-background p-6 text-center">
        <div className="max-w-md w-full rounded-3xl border border-primary/20 bg-card p-8 shadow-2xl space-y-5">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600">
            <CheckCircle2 className="h-12 w-12" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-bold font-serif">Payment Successful!</h2>
            <p className="text-sm text-muted-foreground">
              You are now enrolled in <span className="font-semibold text-foreground">{course.title}</span>.
            </p>
            <p className="text-xs font-mono text-muted-foreground">
              ₹{paymentConfirmed.amount.toLocaleString()} • {paymentConfirmed.paymentId}
            </p>
          </div>
          <Button
            className="w-full h-11 rounded-xl font-semibold"
            onClick={() => {
              setPaymentConfirmed(null);
              onClose();
              if (firstLessonId) {
                navigate(`/courses/${course.id}/learn/${firstLessonId}`);
              }
            }}
          >
            Opening Course...
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Dialog open={isOpen && !isRazorpayOpen} onOpenChange={(open) => { if (!open && !isProcessingPayment) onClose(); }}>
      <DialogContent className="max-w-md p-0 overflow-hidden rounded-3xl border border-white/40 dark:border-white/10 shadow-2xl glass-card">
        {/* Header with gradient shimmer */}
        <div className="relative p-6 pb-4 bg-gradient-to-r from-primary/10 via-primary/5 to-[#F37021]/10 border-b border-border/50">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold font-serif flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-primary" />
              Course Checkout
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Review your purchase details and complete your enrollment securely.
            </DialogDescription>
          </DialogHeader>

          {/* Course Summary Pill */}
          <div className="mt-4 p-3 rounded-2xl bg-card/80 backdrop-blur-md border border-white/50 dark:border-white/10 flex items-center gap-3">
            <div className="h-12 w-16 rounded-xl overflow-hidden bg-muted shrink-0">
              {course.thumbnail_url ? (
                <img src={course.thumbnail_url} alt={course.title} className="h-full w-full object-cover" />
              ) : (
                <img src="/logo.jpeg" alt="Logo" className="h-full w-full object-cover" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="font-semibold text-sm truncate text-foreground">{course.title}</h4>
              <p className="text-xs text-muted-foreground">Full Course Lifetime Access</p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Coupon Code Section */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Have a Coupon Code?
            </Label>
            {appliedCoupon ? (
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#006837]/10 border border-[#006837]/20 text-[#006837] dark:text-[#20B76A]">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Tag className="h-4 w-4" />
                  <span>{appliedCoupon.code}</span>
                  <span className="text-xs font-medium">
                    ({appliedCoupon.type === "percentage" ? `${appliedCoupon.value}% OFF` : `₹${appliedCoupon.value} OFF`})
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 rounded-lg text-muted-foreground hover:text-destructive"
                  onClick={handleRemoveCoupon}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Enter coupon (e.g. OTT10)"
                  className="rounded-xl h-10 uppercase font-mono text-sm"
                  disabled={isValidatingCoupon}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-xl h-10 px-4 font-semibold shrink-0"
                  onClick={handleApplyCoupon}
                  disabled={isValidatingCoupon || !couponInput.trim()}
                >
                  {isValidatingCoupon ? <Loader2 className="h-4 w-4 animate-spin" /> : "Apply"}
                </Button>
              </div>
            )}
          </div>

          {/* Bill Breakdown / Summary */}
          <div className="p-4 rounded-2xl bg-muted/40 border border-border/60 space-y-2.5 text-sm">
            <div className="flex justify-between items-center text-muted-foreground">
              <span>Course Base Price</span>
              <span className="font-medium text-foreground">₹{basePrice.toLocaleString()}</span>
            </div>

            {appliedCoupon && (
              <div className="flex justify-between items-center text-[#006837] dark:text-[#20B76A] font-medium">
                <span className="flex items-center gap-1">
                  <Tag className="h-3.5 w-3.5" />
                  Coupon Discount ({appliedCoupon.code})
                </span>
                <span>- ₹{discountAmount.toLocaleString()}</span>
              </div>
            )}

            {effectiveAdditionalFee > 0 && (
              <div className="flex justify-between items-center text-muted-foreground">
                <span>{additionalFeeLabel}</span>
                <span className="font-medium text-foreground">+ ₹{effectiveAdditionalFee.toLocaleString()}</span>
              </div>
            )}

            <div className="pt-2 border-t border-border/60 flex justify-between items-baseline">
              <span className="font-bold text-base text-foreground">Total Payable Amount</span>
              <div className="flex items-baseline gap-1 text-right">
                <span className="text-2xl font-extrabold font-serif text-[#006837] dark:text-[#20B76A]">
                  ₹{finalTotal.toLocaleString()}
                </span>
                <span className="text-xs font-semibold text-muted-foreground">INR</span>
              </div>
            </div>
          </div>

          {/* Mandatory Terms & Policy Checkbox */}
          <div className="p-3.5 rounded-2xl bg-primary/5 border border-primary/15 space-y-2">
            <div className="flex items-start gap-3">
              <Checkbox
                id="terms"
                checked={acceptedTerms}
                onCheckedChange={(checked) => setAcceptedTerms(checked === true)}
                className="mt-0.5 rounded-md data-[state=checked]:bg-[#006837] border-primary/40"
              />
              <label htmlFor="terms" className="text-xs text-foreground leading-relaxed cursor-pointer select-none">
                I have read and agree to the{" "}
                <a
                  href="https://optiontamiltrader.sbs/terms"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-primary underline hover:text-[#F37021] inline-flex items-center gap-0.5"
                >
                  Terms of Service <ExternalLink className="h-2.5 w-2.5" />
                </a>
                ,{" "}
                <a
                  href="https://optiontamiltrader.sbs/refund-policy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-primary underline hover:text-[#F37021] inline-flex items-center gap-0.5"
                >
                  Refund Policy <ExternalLink className="h-2.5 w-2.5" />
                </a>
                , and{" "}
                <a
                  href="https://optiontamiltrader.sbs/privacy-policy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-primary underline hover:text-[#F37021] inline-flex items-center gap-0.5"
                >
                  Privacy Policy <ExternalLink className="h-2.5 w-2.5" />
                </a>
                .
              </label>
            </div>
          </div>

          {/* CTA Action Button */}
          <Button
            type="button"
            variant="secondary"
            className="w-full h-12 rounded-xl text-base font-bold shadow-xl shadow-orange-500/25 active:scale-[0.98] transition-all disabled:opacity-50"
            disabled={!acceptedTerms || isProcessingPayment}
            onClick={handleProceedToPayment}
          >
            {isProcessingPayment ? (
              <span className="flex items-center gap-2">
                <Loader2 className="h-5 w-5 animate-spin" />
                Connecting to Razorpay...
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                <CreditCard className="h-5 w-5" />
                {finalTotal > 0 ? `Pay Now • ₹${finalTotal.toLocaleString()}` : "Complete Free Enrollment"}
              </span>
            )}
          </Button>

          {/* Secure Trust Note */}
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground text-center">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
            <span>256-bit Secure Razorpay Checkout (UPI, Cards, NetBanking)</span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

