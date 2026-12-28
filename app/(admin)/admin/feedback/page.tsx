import type { Metadata } from "next";
import { requireAdmin } from "@/lib/guards";
import { getAdminFeedbackData } from "@/lib/feedback";
import { AdminFeedbackManager } from "@/components/admin-feedback-manager";

export const metadata: Metadata = { title: "Feedback management" };
export const dynamic = "force-dynamic";

export default async function AdminFeedbackPage() {
  await requireAdmin();
  const data = await getAdminFeedbackData();
  return <AdminFeedbackManager data={data} />;
}
