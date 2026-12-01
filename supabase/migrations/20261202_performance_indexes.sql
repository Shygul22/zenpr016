-- Performance indexes for Option Tamil Trader (ZENPR16 APP)
-- Run in Supabase Dashboard -> SQL Editor

CREATE INDEX IF NOT EXISTS idx_profiles_email_lower ON public.profiles (lower(email));
CREATE INDEX IF NOT EXISTS idx_profiles_status ON public.profiles (status);
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles (user_id);

CREATE INDEX IF NOT EXISTS idx_courses_published_created ON public.courses (published, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_courses_is_default ON public.courses (is_default) WHERE is_default = true;

CREATE INDEX IF NOT EXISTS idx_lessons_course_order ON public.lessons (course_id, "order");
CREATE INDEX IF NOT EXISTS idx_enrollments_user_course ON public.enrollments (user_id, course_id);
CREATE INDEX IF NOT EXISTS idx_lesson_progress_user_completed ON public.lesson_progress (user_id, completed);

CREATE INDEX IF NOT EXISTS idx_payments_user_created ON public.payments (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments (status);

CREATE INDEX IF NOT EXISTS idx_course_messages_course_created ON public.course_messages (course_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_posts_active_pinned_created ON public.posts (active, pinned DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_course_requests_status_created ON public.course_requests (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_requests_user_created ON public.support_requests (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_requests_status_created ON public.support_requests (status, created_at DESC);
