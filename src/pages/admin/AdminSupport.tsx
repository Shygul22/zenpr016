import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { CourseChat } from "@/components/CourseChat";
import {
  supportRequestsTable,
  SupportRequestRow,
  SupportRequestStatus,
} from "@/lib/supportRequests";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card } from "@/components/ui/card";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  BookOpen,
  ChevronRight,
  HelpCircle,
  Layout,
  Loader2,
  MessageSquare,
  RotateCcw,
  Search,
} from "lucide-react";
import { cn } from "@/lib/utils";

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

const AdminSupport = () => {
  const queryClient = useQueryClient();
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Review / Reply Dialog state
  const [activeRequest, setActiveRequest] = useState<SupportRequestRow | null>(null);
  const [replyStatus, setReplyStatus] = useState<SupportRequestStatus>("in_review");
  const [replyNote, setReplyNote] = useState("");

  const { data: courses, isLoading: coursesLoading } = useQuery({
    queryKey: ["admin-chat-courses"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("courses")
        .select("id, title, description")
        .order("title");
      if (error) throw error;
      return data;
    },
  });

  const {
    data: supportRequests,
    isLoading: requestsLoading,
    error: requestsError,
  } = useQuery<SupportRequestRow[]>({
    queryKey: ["admin-support-requests"],
    queryFn: async () => {
      const { data, error } = await supportRequestsTable()
        .select("*, profiles:user_id (name, email, phone), courses:course_id (title)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const updateRequestMutation = useMutation({
    mutationFn: async () => {
      if (!activeRequest) return { razorpayMessage: "" };

      let razorpayMessage = "";

      // If approving a refund request, process Razorpay refund (if not already refunded), mark payment refunded, and revoke enrollment
      if (activeRequest.type === "refund" && replyStatus === "approved") {
        let targetPaymentId = activeRequest.payment_id;

        // Fallback: find the student's completed payment if payment_id wasn't linked on the request
        if (!targetPaymentId && activeRequest.course_id) {
          const { data: fallbackPayment } = await supabase
            .from("payments")
            .select("id")
            .eq("user_id", activeRequest.user_id)
            .eq("course_id", activeRequest.course_id)
            .eq("status", "completed")
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          targetPaymentId = fallbackPayment?.id || null;
        }

        if (targetPaymentId) {
          const { data: paymentRow } = await supabase
            .from("payments")
            .select("id, amount, payment_method, status")
            .eq("id", targetPaymentId)
            .maybeSingle();

          if (paymentRow && paymentRow.status !== "refunded") {
            const match = paymentRow.payment_method?.match(/pay_[A-Za-z0-9]+/);
            if (match) {
              const resp = await fetch("/api/razorpay-refund", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  paymentId: match[0],
                  amountPaise: Math.round(Number(paymentRow.amount || activeRequest.amount || 0) * 100),
                }),
              });
              const rawText = await resp.text();
              let result: {
                refunded?: boolean;
                razorpayRefundId?: string;
                manualRequired?: boolean;
                error?: string;
              } = {};
              try {
                result = rawText ? (JSON.parse(rawText) as typeof result) : {};
              } catch {
                result = {};
              }
              if (!resp.ok && !result.manualRequired) {
                throw new Error(result.error || `Refund API failed (${resp.status})`);
              }
              if (result.refunded) {
                razorpayMessage = `Razorpay refund processed (${result.razorpayRefundId}).`;
              } else if (result.manualRequired) {
                razorpayMessage = "Marked refunded in DB. Add RAZORPAY_KEY_SECRET in Vercel for automatic Razorpay refunds.";
              } else if (result.error) {
                throw new Error(result.error);
              }
            }

            const { error: payUpdateError } = await supabase
              .from("payments")
              .update({ status: "refunded" })
              .eq("id", targetPaymentId);
            if (payUpdateError) throw payUpdateError;
          }
        }

        if (activeRequest.course_id) {
          const { error: revokeError } = await supabase
            .from("enrollments")
            .delete()
            .match({ user_id: activeRequest.user_id, course_id: activeRequest.course_id });
          if (revokeError) throw revokeError;
        }
      }

      const { error } = await supportRequestsTable()
        .update({
          status: replyStatus,
          admin_note: replyNote.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", activeRequest.id);
      if (error) throw error;

      return { razorpayMessage };
    },
    onSuccess: (res) => {
      toast.success(res?.razorpayMessage || "Request updated");
      setActiveRequest(null);
      queryClient.invalidateQueries({ queryKey: ["admin-support-requests"] });
      queryClient.invalidateQueries({ queryKey: ["admin-pending-support-count"] });
      queryClient.invalidateQueries({ queryKey: ["my-support-requests"] });
      queryClient.invalidateQueries({ queryKey: ["admin-payments"] });
      queryClient.invalidateQueries({ queryKey: ["admin-total-revenue"] });
      queryClient.invalidateQueries({ queryKey: ["admin-enrollment-counts"] });
      queryClient.invalidateQueries({ queryKey: ["user-payments"] });
      queryClient.invalidateQueries({ queryKey: ["user-completed-payments"] });
      queryClient.invalidateQueries({ queryKey: ["enrollment"] });
      queryClient.invalidateQueries({ queryKey: ["enrollments"] });
      queryClient.invalidateQueries({ queryKey: ["my-courses"] });
      queryClient.invalidateQueries({ queryKey: ["my-courses-dashboard"] });
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to update request");
    },
  });

  const openReview = (req: SupportRequestRow) => {
    setActiveRequest(req);
    setReplyStatus(req.status);
    setReplyNote(req.admin_note || "");
  };

  const pendingCount =
    supportRequests?.filter((r) => r.status === "pending" || r.status === "in_review").length || 0;

  const filteredRequests = supportRequests?.filter((r) => {
    const matchesType = typeFilter === "all" || r.type === typeFilter;
    const matchesStatus = statusFilter === "all" || r.status === statusFilter;
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      (r.subject || "").toLowerCase().includes(q) ||
      (r.message || "").toLowerCase().includes(q) ||
      r.profiles?.name?.toLowerCase().includes(q) ||
      r.profiles?.email?.toLowerCase().includes(q) ||
      r.profiles?.phone?.toLowerCase().includes(q);
    return matchesType && matchesStatus && matchesSearch;
  });

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <main className="flex-1 container py-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <MessageSquare className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-3xl font-bold font-serif tracking-tight">Support Center</h1>
            <p className="text-sm text-muted-foreground">
              Manage student refund requests, contact issues, and course chats
            </p>
          </div>
        </div>

        <Tabs defaultValue="requests" className="space-y-6">
          <TabsList className="rounded-xl">
            <TabsTrigger value="requests" className="gap-2 rounded-lg">
              <RotateCcw className="h-4 w-4" />
              Refund & Issue Requests
              {pendingCount > 0 && (
                <Badge className="ml-1 h-5 px-1.5 text-[10px]">{pendingCount}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="chat" className="gap-2 rounded-lg">
              <MessageSquare className="h-4 w-4" />
              Course Chat
            </TabsTrigger>
          </TabsList>

          {/* Tab 1: Refund & Contact Issue Requests */}
          <TabsContent value="requests" className="space-y-5">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by student name, email, phone, or subject..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-10 rounded-xl"
                />
              </div>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-full md:w-[170px] rounded-xl">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="refund">Refund Requests</SelectItem>
                  <SelectItem value="contact">Contact / Issues</SelectItem>
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full md:w-[160px] rounded-xl">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="in_review">In Review</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="resolved">Resolved</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {requestsError ? (
              <div className="p-6 rounded-2xl border border-destructive/30 bg-destructive/5 text-sm text-destructive">
                Unable to load support requests. Make sure the <code>support_requests</code> table
                migration has been run in Supabase ({requestsError.message}).
              </div>
            ) : requestsLoading ? (
              <div className="space-y-3 animate-pulse">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-24 bg-muted rounded-2xl" />
                ))}
              </div>
            ) : !filteredRequests || filteredRequests.length === 0 ? (
              <div className="p-12 text-center rounded-2xl border border-dashed text-muted-foreground">
                <HelpCircle className="h-10 w-10 mx-auto mb-2 text-muted-foreground/40" />
                <p className="text-sm font-medium">No refund or contact issue requests found.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-5 rounded-2xl border bg-card shadow-sm flex flex-col md:flex-row md:items-start justify-between gap-4"
                  >
                    <div className="space-y-2 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="uppercase text-[10px] font-bold">
                          {req.type === "refund" ? "Refund Request" : "Contact / Issue"}
                        </Badge>
                        {getStatusBadge(req.status)}
                        {req.amount !== null && req.amount !== undefined && (
                          <span className="text-xs font-bold text-primary">
                            ₹{Number(req.amount).toLocaleString()}
                          </span>
                        )}
                        <span className="text-xs text-muted-foreground">
                          {(() => {
                            const d = req.created_at ? new Date(req.created_at) : null;
                            return d && !isNaN(d.getTime()) ? format(d, "MMM d, yyyy • h:mm a") : "—";
                          })()}
                        </span>
                      </div>

                      <div>
                        <h3 className="font-semibold text-base">{req.subject}</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Student: <span className="font-medium text-foreground">{req.profiles?.name || "Unknown"}</span>{" "}
                          ({req.profiles?.email || "—"}
                          {req.profiles?.phone ? ` • ${req.profiles.phone}` : ""})
                          {req.courses?.title ? ` • Course: ${req.courses.title}` : ""}
                        </p>
                      </div>

                      <p className="text-sm text-foreground/90 whitespace-pre-wrap bg-muted/40 p-3 rounded-xl">
                        {req.message}
                      </p>

                      {req.admin_note && (
                        <div className="text-xs bg-primary/5 border border-primary/20 p-3 rounded-xl">
                          <span className="font-bold text-primary">Admin Note: </span>
                          <span className="whitespace-pre-wrap">{req.admin_note}</span>
                        </div>
                      )}
                    </div>

                    <div className="shrink-0">
                      <Button variant="outline" size="sm" onClick={() => openReview(req)}>
                        Update / Reply
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Tab 2: Course Chat */}
          <TabsContent value="chat">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 h-[70vh]">
              {/* Course List */}
              <div className="md:col-span-4 lg:col-span-3 h-full">
                <Card className="h-full border-none shadow-sm overflow-hidden flex flex-col">
                  <div className="p-4 bg-muted/50 border-b">
                    <h3 className="text-sm font-semibold flex items-center gap-2">
                      <BookOpen className="h-4 w-4" />
                      Select a Course
                    </h3>
                  </div>
                  <ScrollArea className="flex-1">
                    <div className="p-2 space-y-1">
                      {coursesLoading ? (
                        [1, 2, 3].map((i) => (
                          <div key={i} className="h-12 w-full animate-pulse bg-muted rounded-lg" />
                        ))
                      ) : (
                        courses?.map((course) => (
                          <button
                            key={course.id}
                            onClick={() => setSelectedCourseId(course.id)}
                            className={cn(
                              "w-full flex items-center justify-between p-3 rounded-xl text-left transition-all group",
                              selectedCourseId === course.id
                                ? "bg-primary text-primary-foreground shadow-md"
                                : "hover:bg-muted"
                            )}
                          >
                            <div className="flex flex-col">
                              <span className="text-sm font-semibold line-clamp-1">{course.title}</span>
                              <span
                                className={cn(
                                  "text-[10px] uppercase tracking-wider font-bold",
                                  selectedCourseId === course.id
                                    ? "text-primary-foreground/70"
                                    : "text-muted-foreground/60"
                                )}
                              >
                                Course ID: {course.id.slice(0, 8)}
                              </span>
                            </div>
                            <ChevronRight
                              className={cn(
                                "h-4 w-4 transition-transform",
                                selectedCourseId === course.id
                                  ? "rotate-90"
                                  : "group-hover:translate-x-1"
                              )}
                            />
                          </button>
                        ))
                      )}
                    </div>
                  </ScrollArea>
                </Card>
              </div>

              {/* Chat Window */}
              <div className="md:col-span-8 lg:col-span-9 h-full">
                {selectedCourseId ? (
                  <Card className="h-full border-none shadow-sm overflow-hidden bg-background flex flex-col">
                    <div className="p-4 border-b flex items-center justify-between bg-card text-foreground">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                          <Layout className="h-4 w-4 text-primary" />
                        </div>
                        <h3 className="font-semibold text-sm">
                          {courses?.find((c) => c.id === selectedCourseId)?.title}
                        </h3>
                      </div>
                    </div>
                    <div className="flex-1 overflow-hidden">
                      <CourseChat courseId={selectedCourseId} />
                    </div>
                  </Card>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center p-12 bg-background/50 backdrop-blur-sm rounded-3xl border-2 border-dashed border-muted">
                    <div className="h-20 w-20 rounded-full bg-primary/5 flex items-center justify-center mb-6">
                      <MessageSquare className="h-10 w-10 text-primary/30" />
                    </div>
                    <h3 className="text-xl font-bold mb-2">No Course Selected</h3>
                    <p className="text-muted-foreground max-w-xs mx-auto text-sm">
                      Choose a course from the list on the left to view and manage its chat messages.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </TabsContent>
        </Tabs>

        {/* Review / Reply Modal */}
        <Dialog open={!!activeRequest} onOpenChange={(open) => !open && setActiveRequest(null)}>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle>Update Request Status</DialogTitle>
              <DialogDescription>
                {activeRequest?.subject} — {activeRequest?.profiles?.email}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select
                  value={replyStatus}
                  onValueChange={(v) => setReplyStatus(v as SupportRequestStatus)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="in_review">In Review</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="resolved">Resolved</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Admin Reply / Note (visible to student)</Label>
                <Textarea
                  value={replyNote}
                  onChange={(e) => setReplyNote(e.target.value)}
                  placeholder="Write an update or resolution note for the student..."
                  rows={4}
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setActiveRequest(null)}>
                Cancel
              </Button>
              <Button
                onClick={() => updateRequestMutation.mutate()}
                disabled={updateRequestMutation.isPending}
              >
                {updateRequestMutation.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Save Update
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
};

export default AdminSupport;
