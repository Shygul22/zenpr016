import { supabase } from "@/integrations/supabase/client";

export type SupportRequestType = "refund" | "contact";
export type SupportRequestStatus = "pending" | "in_review" | "approved" | "rejected" | "resolved";

export interface SupportRequestRow {
  id: string;
  user_id: string;
  type: SupportRequestType;
  subject: string;
  message: string;
  course_id: string | null;
  payment_id: string | null;
  amount: number | null;
  status: SupportRequestStatus;
  admin_note: string | null;
  created_at: string;
  updated_at: string;
  profiles?: { name?: string | null; email?: string | null; phone?: string | null } | null;
  courses?: { title?: string | null } | null;
}

export interface CreateSupportRequestInput {
  user_id: string;
  type: SupportRequestType;
  subject: string;
  message: string;
  course_id?: string | null;
  payment_id?: string | null;
  amount?: number | null;
}

type SupportQueryClient = {
  from: (table: string) => {
    select: (cols: string) => {
      eq: (col: string, val: string) => {
        order: (col: string, opts: { ascending: boolean }) => Promise<{ data: SupportRequestRow[] | null; error: Error | null }>;
      };
      order: (col: string, opts: { ascending: boolean }) => Promise<{ data: SupportRequestRow[] | null; error: Error | null }>;
    };
    insert: (values: CreateSupportRequestInput) => Promise<{ error: Error | null }>;
    update: (values: Partial<Pick<SupportRequestRow, "status" | "admin_note" | "updated_at">>) => {
      eq: (col: string, val: string) => Promise<{ error: Error | null }>;
    };
  };
};

export const supportRequestsTable = () =>
  (supabase as unknown as SupportQueryClient).from("support_requests");
