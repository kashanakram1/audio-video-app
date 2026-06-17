"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SUBMISSION_STATUSES, type SubmissionStatus } from "@/lib/types";

export async function updateSubmissionStatus(
  submissionId: string,
  status: SubmissionStatus,
  formSlug: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!SUBMISSION_STATUSES.includes(status)) {
    return { ok: false, error: "Invalid status." };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "Unauthorized." };
  }

  // RLS additionally restricts UPDATE to the authenticated role.
  const { error } = await supabase
    .from("form_submissions")
    .update({ status })
    .eq("id", submissionId);
  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath(`/submissions/${formSlug}`);
  revalidatePath(`/submissions/${formSlug}/${submissionId}`);
  return { ok: true };
}
