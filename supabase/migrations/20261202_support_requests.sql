-- Create support_requests table for Student Refund Requests & Contact/Issue Requests
CREATE TABLE IF NOT EXISTS public.support_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('refund', 'contact')),
  subject text NOT NULL,
  message text NOT NULL,
  course_id uuid NULL REFERENCES public.courses(id) ON DELETE SET NULL,
  payment_id uuid NULL REFERENCES public.payments(id) ON DELETE SET NULL,
  amount numeric NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_review', 'approved', 'rejected', 'resolved')),
  admin_note text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.support_requests ENABLE ROW LEVEL SECURITY;

-- Policies compatible with the app's custom-auth Supabase client
DROP POLICY IF EXISTS "Allow read support_requests" ON public.support_requests;
CREATE POLICY "Allow read support_requests"
  ON public.support_requests FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow insert support_requests" ON public.support_requests;
CREATE POLICY "Allow insert support_requests"
  ON public.support_requests FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow update support_requests" ON public.support_requests;
CREATE POLICY "Allow update support_requests"
  ON public.support_requests FOR UPDATE
  USING (true);
