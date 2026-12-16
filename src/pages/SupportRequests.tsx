import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  supportRequestsTable,
  SupportRequestRow,
  SupportRequestStatus,
  SupportRequestType,
} from "@/lib/supportRequests";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  HelpCircle,
  Loader2,
  MessageSquarePlus,
  RotateCcw,
  Send,
} from "lucide-react";

const ISSUE_CATEGORIES = [
  "Video Playback Issue",
  "Payment / Access Issue",
  "Account / Login Issue",
  "Course Content Question",
  "Other Issue",
];

const getStatusBadge = (status: SupportRequestStatus) => {
  switch (status) {
    case "approved":
    case "resolved":
      return (
        <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white capitalize">
          {status.replace("_", " ")}
        </Badge>
      );
    case "in_review":
      return (
        <Badge className="bg-amber-500 hover:bg-amber-600 text-white capitalize">
          In Review
        </Badge>
      );
    case "rejected":
      return <Badge variant="destructive" className="capitalize">Rejected</Badge>;
    default:
      return <Badge variant="secondary" className="capitalize">Pending</Badge>;
  }
};

const SupportRequests = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const initialTab = searchParams.get("tab") === "refund" ? "refund" : "contact";
  const preselectedPaymentId = searchParams.get("paymentId") || "";

  const [requestType, setRequestType] = useState<SupportRequestType>(initialTab);
  const [selectedPaymentId, setSelectedPaymentId] = useState<string>(preselectedPaymentId);
  const [issueCategory, setIssueCategory] = useState<string>(ISSUE_CATEGORIES[0]);
  const [subject, setSubject] = useState<string>("");
  const [message, setMessage] = useState<string>("");

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam === "refund" || tabParam === "contact") {
      setRequestType(tabParam);
    }
    const payParam = searchParams.get("paymentId");
    if (payParam) {
      setSelectedPaymentId(payParam);
    }
  }, [searchParams]);

  const { data: userPayments } = useQuery({
    queryKey: ["user-completed-payments", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payments")
        .select("id, course_id, amount, created_at, status, courses:course_id (title)")
        .eq("user_id", user!.id)
        .eq("status", "completed")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const { data: myRequests, isLoading: requestsLoading, isError: requestsError, refetch: refetchRequests } = useQuery<SupportRequestRow[]>({
    queryKey: ["my-support-requests", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supportRequestsTable()
        .select("*, courses:course_id (title)")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });

      if (error) {
        if (error.message?.includes("does not exist")) return [];
        throw error;
      }
      return data || [];
    },
  });

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Please log in to submit a request.");

      const trimmedMessage = message.trim();
      if (!trimmedMessage) {
        throw new Error("Please describe your request or issue.");
      }

      if (requestType === "refund") {
        const selectedPayment = userPayments?.find((p) => p.id === selectedPaymentId);
        if (!selectedPayment) {
          throw new Error("Please select a paid course/transaction for your refund request.");
        }

        const finalSubject =
          subject.trim() ||
          `Refund Request: ${selectedPayment.courses?.title || "Course Purchase"}`;

        const { error } = await supportRequestsTable().insert({
          user_id: user.id,
          type: "refund",
          subject: finalSubject,
          message: trimmedMessage,
          course_id: selectedPayment.course_id,
          payment_id: selectedPayment.id,
          amount: Number(selectedPayment.amount) || 0,
        });
        if (error) throw error;
      } else {
        const finalSubject = subject.trim() || issueCategory;
        const { error } = await supportRequestsTable().insert({
          user_id: user.id,
          type: "contact",
          subject: finalSubject,
          message: trimmedMessage,
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(
        requestType === "refund"
          ? "Refund request submitted! Our team will review it shortly."
          : "Issue request submitted! Our support team will get back to you."
      );
      setSubject("");
      setMessage("");
      setSelectedPaymentId("");
      queryClient.invalidateQueries({ queryKey: ["my-support-requests", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["admin-support-requests"] });
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to submit request");
    },
  });

  return (
    <div className="min-h-screen">
      <main className="container py-10 max-w-5xl">
        <div className="flex flex-col gap-8">
          <div>
            <h1 className="text-3xl font-bold font-serif tracking-tight">
              Support, Issues & Refund Requests
            </h1>
            <p className="text-muted-foreground mt-1">
              Submit a contact issue or request a refund and track admin responses here.
            </p>
          </div>

          <div className="grid gap-8 lg:grid-cols-12">
            {/* Submit Request Form */}
            <div className="lg:col-span-5">
              <div className="glass-card rounded-3xl border border-white/50 dark:border-white/10 p-6 shadow-lg">
                <Tabs
                  value={requestType}
                  onValueChange={(v) => setRequestType(v as SupportRequestType)}
                >
                  <TabsList className="grid w-full grid-cols-2 mb-5 rounded-xl">
                    <TabsTrigger value="contact" className="gap-1.5 rounded-lg">
                      <HelpCircle className="h-4 w-4" />
                      Contact / Issue
                    </TabsTrigger>
                    <TabsTrigger value="refund" className="gap-1.5 rounded-lg">
                      <RotateCcw className="h-4 w-4" />
                      Refund Request
                    </TabsTrigger>
                  </TabsList>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      submitMutation.mutate();
                    }}
                    className="space-y-4"
                  >
                    <TabsContent value="contact" className="space-y-4 mt-0">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold">Issue Category</Label>
                        <Select value={issueCategory} onValueChange={setIssueCategory}>
                          <SelectTrigger className="rounded-xl">
                            <SelectValue placeholder="Select category" />
                          </SelectTrigger>
                          <SelectContent>
                            {ISSUE_CATEGORIES.map((cat) => (
                              <SelectItem key={cat} value={cat}>
                                {cat}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold">Subject (Optional)</Label>
                        <Input
                          value={subject}
                          onChange={(e) => setSubject(e.target.value)}
                          placeholder="Brief summary of your issue"
                          className="rounded-xl"
                        />
                      </div>
                    </TabsContent>

                    <TabsContent value="refund" className="space-y-4 mt-0">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold">Select Paid Course / Transaction *</Label>
                        <Select value={selectedPaymentId} onValueChange={setSelectedPaymentId}>
                          <SelectTrigger className="rounded-xl">
                            <SelectValue placeholder="Choose a completed payment" />
                          </SelectTrigger>
                          <SelectContent>
                            {userPayments && userPayments.length > 0 ? (
                              userPayments.map((p) => (
                                <SelectItem key={p.id} value={p.id}>
                                  {p.courses?.title || "Course"} — ₹{Number(p.amount).toLocaleString()} (
                                  {(() => {
                                    const d = p.created_at ? new Date(p.created_at) : null;
                                    return d && !isNaN(d.getTime()) ? format(d, "MMM d, yyyy") : "—";
                                  })()})
                                </SelectItem>
                              ))
                            ) : (
                              <SelectItem value="none" disabled>
                                No completed payments found
                              </SelectItem>
                            )}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold">Reason Title (Optional)</Label>
                        <Input
                          value={subject}
                          onChange={(e) => setSubject(e.target.value)}
                          placeholder="e.g. Accidental duplicate payment"
                          className="rounded-xl"
                        />
                      </div>
                    </TabsContent>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">
                        {requestType === "refund" ? "Refund Reason & Details *" : "Describe Your Issue *"}
                      </Label>
                      <Textarea
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder={
                          requestType === "refund"
                            ? "Please explain why you are requesting a refund..."
                            : "Explain your issue or question in detail..."
                        }
                        rows={4}
                        className="rounded-xl resize-none"
                        required
                      />
                    </div>

                    <Button
                      type="submit"
                      className="w-full h-11 rounded-xl font-semibold gap-2"
                      disabled={
                        submitMutation.isPending ||
                        (requestType === "refund" && (!userPayments || userPayments.length === 0))
                      }
                    >
                      {submitMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      {requestType === "refund" ? "Submit Refund Request" : "Submit Issue Request"}
                    </Button>
                  </form>
                </Tabs>
              </div>
            </div>

            {/* My Requests History */}
            <div className="lg:col-span-7">
              <div className="glass-card rounded-3xl border border-white/50 dark:border-white/10 p-6 shadow-lg">
                <div className="flex items-center gap-2.5 mb-5 pb-4 border-b border-border/50">
                  <div className="p-2 rounded-xl bg-primary/10 text-primary">
                    <MessageSquarePlus className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold font-serif">My Submitted Requests</h2>
                    <p className="text-xs text-muted-foreground">
                      Track the status and admin updates for your requests
                    </p>
                  </div>
                </div>

                {requestsLoading ? (
                  <div className="space-y-3 animate-pulse">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-24 bg-muted rounded-2xl" />
                    ))}
                  </div>
                ) : requestsError ? (
                  <div className="py-12 text-center space-y-3">
                    <p className="text-sm text-muted-foreground">Unable to load your support requests.</p>
                    <Button variant="outline" size="sm" onClick={() => refetchRequests()}>Retry</Button>
                  </div>
                ) : !myRequests || myRequests.length === 0 ? (
                  <div className="py-12 text-center text-muted-foreground space-y-2">
                    <Clock className="h-10 w-10 mx-auto text-muted-foreground/40" />
                    <p className="text-sm font-medium">No requests submitted yet.</p>
                    <p className="text-xs">Use the form on the left if you need help or a refund.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {myRequests.map((req) => (
                      <div
                        key={req.id}
                        className="p-4 rounded-2xl border border-border/60 bg-card/60 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="uppercase text-[10px] font-bold">
                              {req.type === "refund" ? "Refund" : "Contact / Issue"}
                            </Badge>
                            {req.amount !== null && req.amount !== undefined && (
                              <span className="text-xs font-bold text-primary">
                                ₹{Number(req.amount).toLocaleString()}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {getStatusBadge(req.status)}
                            <span className="text-[11px] text-muted-foreground">
                              {(() => {
                                const d = req.created_at ? new Date(req.created_at) : null;
                                return d && !isNaN(d.getTime()) ? format(d, "MMM d, yyyy") : "—";
                              })()}
                            </span>
                          </div>
                        </div>

                        <div>
                          <h3 className="font-semibold text-sm text-foreground">{req.subject}</h3>
                          {req.courses?.title && (
                            <p className="text-xs text-muted-foreground mt-0.5">
                              Course: {req.courses.title}
                            </p>
                          )}
                          <p className="text-sm text-muted-foreground mt-1.5 whitespace-pre-wrap">
                            {req.message}
                          </p>
                        </div>

                        {req.admin_note && (
                          <div className="p-3 rounded-xl bg-primary/5 border border-primary/20 text-xs space-y-1">
                            <div className="font-bold text-primary flex items-center gap-1.5">
                              {req.status === "rejected" ? (
                                <AlertCircle className="h-3.5 w-3.5" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              )}
                              Admin Response
                            </div>
                            <p className="text-foreground whitespace-pre-wrap">{req.admin_note}</p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default SupportRequests;
