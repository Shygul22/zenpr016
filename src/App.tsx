import { Suspense, lazy } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Preloader } from "@/components/Preloader";
import { NetworkStatus } from "@/components/NetworkStatus";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AppOnlyGate } from "@/components/AppOnlyGate";
import { MainLayout } from "./components/MainLayout";

const Index = lazy(() => import("./pages/Index"));
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const CourseDetail = lazy(() => import("./pages/CourseDetail"));
const LessonPlayer = lazy(() => import("./pages/LessonPlayer"));
const MyCourses = lazy(() => import("./pages/MyCourses"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminCourses = lazy(() => import("./pages/admin/AdminCourses"));
const AdminLessons = lazy(() => import("./pages/admin/AdminLessons"));
const AdminUsers = lazy(() => import("./pages/admin/AdminUsers"));
const AdminPayments = lazy(() => import("./pages/admin/AdminPayments"));
const AdminPosts = lazy(() => import("./pages/admin/AdminPosts"));
const AdminRequests = lazy(() => import("./pages/admin/AdminRequests"));
const AdminSupport = lazy(() => import("./pages/admin/AdminSupport"));
const ApprovalStatus = lazy(() => import("./pages/ApprovalStatus"));
const Profile = lazy(() => import("./pages/Profile"));
const Fees = lazy(() => import("./pages/Fees"));
const SupportRequests = lazy(() => import("./pages/SupportRequests"));
const NotFound = lazy(() => import("./pages/NotFound"));

const PageFallback = () => (
  <div className="flex min-h-screen items-center justify-center">
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
  </div>
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes cache stale time
      gcTime: 1000 * 60 * 30, // 30 minutes garbage collection time
      refetchOnWindowFocus: true, // Silent background refresh without skeleton blink
      refetchOnReconnect: true,
      retry: (failureCount, error) => {
        if (error instanceof Error && error.name === "AbortError") return false;
        return failureCount < 1;
      },
    },
  },
});

const App = () => (
  <ErrorBoundary>
    <AppOnlyGate>
      <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <NetworkStatus />
      <Preloader />
      <Toaster />
      <Sonner />
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <Suspense fallback={<PageFallback />}>
            <Routes>
            <Route path="/" element={<MainLayout><Index /></MainLayout>} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/courses/:id" element={<MainLayout><CourseDetail /></MainLayout>} />
            <Route path="/courses/:courseId/learn/:lessonId" element={
              <ProtectedRoute><LessonPlayer /></ProtectedRoute>
            } />
            <Route path="/dashboard" element={
              <ProtectedRoute><MainLayout><Dashboard /></MainLayout></ProtectedRoute>
            } />
            <Route path="/my-courses" element={
              <ProtectedRoute><MainLayout><MyCourses /></MainLayout></ProtectedRoute>
            } />
            <Route path="/profile" element={
              <ProtectedRoute><MainLayout><Profile /></MainLayout></ProtectedRoute>
            } />
            <Route path="/fees" element={
              <ProtectedRoute><MainLayout><Fees /></MainLayout></ProtectedRoute>
            } />
            <Route path="/support" element={
              <ProtectedRoute><MainLayout><SupportRequests /></MainLayout></ProtectedRoute>
            } />
            <Route path="/admin" element={
              <ProtectedRoute adminOnly><MainLayout><AdminDashboard /></MainLayout></ProtectedRoute>
            } />
            <Route path="/admin/courses" element={
              <ProtectedRoute adminOnly><MainLayout><AdminCourses /></MainLayout></ProtectedRoute>
            } />
            <Route path="/admin/courses/:courseId/lessons" element={
              <ProtectedRoute adminOnly><MainLayout><AdminLessons /></MainLayout></ProtectedRoute>
            } />
            <Route path="/admin/users" element={
              <ProtectedRoute adminOnly><MainLayout><AdminUsers /></MainLayout></ProtectedRoute>
            } />
            <Route path="/admin/payments" element={
              <ProtectedRoute adminOnly><MainLayout><AdminPayments /></MainLayout></ProtectedRoute>
            } />
            <Route path="/admin/posts" element={
              <ProtectedRoute adminOnly><MainLayout><AdminPosts /></MainLayout></ProtectedRoute>
            } />
            <Route path="/admin/requests" element={
              <ProtectedRoute adminOnly><MainLayout><AdminRequests /></MainLayout></ProtectedRoute>
            } />
            <Route path="/admin/support" element={
              <ProtectedRoute adminOnly><MainLayout><AdminSupport /></MainLayout></ProtectedRoute>
            } />
            <Route path="/approval-status" element={<MainLayout><ApprovalStatus /></MainLayout>} />
            <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
  </AppOnlyGate>
  </ErrorBoundary>
);

export default App;
