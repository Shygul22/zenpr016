import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { BookOpen, Users, GraduationCap, ChevronRight, Receipt, ClipboardCheck, MessageSquare, Megaphone, RefreshCw, AlertCircle } from "lucide-react";

const AdminDashboard = () => {
  const courseQuery = useQuery({
    queryKey: ["admin-course-count"],
    queryFn: async () => {
      const { count, error } = await supabase.from("courses").select("*", { count: "exact", head: true });
      if (error) throw error;
      return count || 0;
    },
  });

  const userQuery = useQuery({
    queryKey: ["admin-user-count"],
    queryFn: async () => {
      const { count, error } = await supabase.from("profiles").select("*", { count: "exact", head: true });
      if (error) throw error;
      return count || 0;
    },
  });

  const supportQuery = useQuery({
    queryKey: ["admin-pending-support-count"],
    queryFn: async () => {
      const { count, error } = await (supabase as unknown as {
        from: (table: string) => {
          select: (cols: string, opts: { count: "exact"; head: true }) => {
            in: (col: string, vals: string[]) => Promise<{ count: number | null; error: Error | null }>;
          };
        };
      })
        .from("support_requests")
        .select("*", { count: "exact", head: true })
        .in("status", ["pending", "in_review"]);
      if (error) throw error;
      return count || 0;
    },
  });

  const revenueQuery = useQuery({
    queryKey: ["admin-total-revenue"],
    queryFn: async () => {
      const { data, error } = await supabase.from("payments").select("amount").eq("status", "completed");
      if (error) throw error;
      return data?.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0) || 0;
    },
  });

  const requestsQuery = useQuery({
    queryKey: ["admin-pending-requests-count"],
    queryFn: async () => {
      const { count, error } = await (supabase as unknown as {
        from: (table: string) => {
          select: (cols: string, opts: { count: "exact"; head: true }) => {
            eq: (col: string, val: string) => Promise<{ count: number | null; error: Error | null }>;
          };
        };
      })
        .from("course_requests")
        .select("*", { count: "exact", head: true })
        .eq("status", "pending");
      if (error) throw error;
      return count || 0;
    },
  });

  const postQuery = useQuery({
    queryKey: ["admin-posts-count"],
    queryFn: async () => {
      const { count, error } = await supabase.from("posts").select("*", { count: "exact", head: true });
      if (error) throw error;
      return count || 0;
    },
  });

  const hasAnyError =
    courseQuery.isError ||
    userQuery.isError ||
    supportQuery.isError ||
    revenueQuery.isError ||
    requestsQuery.isError ||
    postQuery.isError;

  const retryAll = () => {
    void Promise.all([
      courseQuery.refetch(),
      postQuery.refetch(),
      userQuery.refetch(),
      revenueQuery.refetch(),
      requestsQuery.refetch(),
      supportQuery.refetch(),
    ]);
  };

  const stats = [
    { label: "Courses", value: courseQuery.data, loading: courseQuery.isLoading, error: courseQuery.isError, icon: BookOpen, href: "/admin/courses" },
    { label: "Home Posts", value: postQuery.data, loading: postQuery.isLoading, error: postQuery.isError, icon: Megaphone, href: "/admin/posts" },
    { label: "Users", value: userQuery.data, loading: userQuery.isLoading, error: userQuery.isError, icon: Users, href: "/admin/users" },
    { label: "Revenue", value: revenueQuery.data !== undefined ? `₹${revenueQuery.data.toLocaleString()}` : undefined, loading: revenueQuery.isLoading, error: revenueQuery.isError, icon: Receipt, href: "/admin/payments" },
    { label: "Pending Requests", value: requestsQuery.data, loading: requestsQuery.isLoading, error: requestsQuery.isError, icon: ClipboardCheck, href: "/admin/requests" },
    { label: "Support & Refunds", value: supportQuery.data !== undefined ? `${supportQuery.data} Open` : undefined, loading: supportQuery.isLoading, error: supportQuery.isError, icon: MessageSquare, href: "/admin/support" },
  ];

  return (
    <div className="min-h-screen">
      <main className="container py-10">
        <h1 className="text-3xl font-bold font-serif tracking-tight mb-8">Admin Dashboard</h1>

        {hasAnyError && (
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm">
            <div className="flex items-center gap-2 text-destructive font-medium">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>Some dashboard metrics failed to load from Supabase.</span>
            </div>
            <Button variant="outline" size="sm" onClick={retryAll} className="gap-1.5 self-start sm:self-auto">
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        )}

        <div className="grid gap-6 sm:grid-cols-3 mb-10">
          {stats.map((stat) => (
            <Link key={stat.label} to={stat.href}>
              <Card className="hover:shadow-md transition-shadow">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">{stat.label}</CardTitle>
                  <stat.icon className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  {stat.loading ? (
                    <div className="h-9 w-20 rounded-md bg-muted animate-pulse" />
                  ) : stat.error ? (
                    <p className="text-sm font-medium text-destructive">Failed to load</p>
                  ) : (
                    <p className="text-3xl font-bold">{stat.value ?? "—"}</p>
                  )}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        <div className="space-y-3">
          <h2 className="text-lg font-semibold">Quick Actions</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <Link to="/admin/courses" className="flex items-center justify-between rounded-lg border p-4 hover:bg-muted transition-colors">
              <div className="flex items-center gap-3">
                <BookOpen className="h-5 w-5 text-primary" />
                <span className="font-medium">Manage Courses</span>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>
            <Link to="/admin/users?action=manual-access" className="flex items-center justify-between rounded-lg border border-primary/20 bg-primary/5 p-4 hover:bg-primary/10 transition-colors">
              <div className="flex items-center gap-3">
                <GraduationCap className="h-5 w-5 text-primary" />
                <div>
                  <span className="font-medium block text-foreground">Manual Course Access</span>
                  <span className="text-[11px] text-muted-foreground">Grant/revoke student access by email</span>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-primary" />
            </Link>
            <Link to="/admin/posts" className="flex items-center justify-between rounded-lg border p-4 hover:bg-muted transition-colors">
              <div className="flex items-center gap-3">
                <Megaphone className="h-5 w-5 text-[#F37021]" />
                <span className="font-medium">Manage Home Posts</span>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>
            <Link to="/admin/users" className="flex items-center justify-between rounded-lg border p-4 hover:bg-muted transition-colors">
              <div className="flex items-center gap-3">
                <Users className="h-5 w-5 text-primary" />
                <span className="font-medium">View Users</span>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>
            <Link to="/admin/payments" className="flex items-center justify-between rounded-lg border p-4 hover:bg-muted transition-colors">
              <div className="flex items-center gap-3">
                <Receipt className="h-5 w-5 text-primary" />
                <span className="font-medium">Manage Payments</span>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>
            <Link to="/admin/requests" className="flex items-center justify-between rounded-lg border p-4 hover:bg-muted transition-colors">
              <div className="flex items-center gap-3">
                <ClipboardCheck className="h-5 w-5 text-primary" />
                <span className="font-medium">Access Requests</span>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>
            <Link to="/admin/support" className="flex items-center justify-between rounded-lg border p-4 hover:bg-muted transition-colors">
              <div className="flex items-center gap-3">
                <MessageSquare className="h-5 w-5 text-primary" />
                <span className="font-medium">Support Center</span>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
};

export default AdminDashboard;
