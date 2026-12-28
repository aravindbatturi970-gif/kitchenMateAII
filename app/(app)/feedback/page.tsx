import type { Metadata } from "next";
import { requireUser } from "@/lib/guards";
import { getFeedbackUpdates, getMyFeedback, getPublicBoard } from "@/lib/feedback";
import { FeedbackCenter } from "@/components/feedback-center";

export const metadata: Metadata = { title: "Feedback & Suggestions" };
export const dynamic = "force-dynamic";

export default async function FeedbackPage() {
  const user = await requireUser();
  const [myFeedback, board, updates] = await Promise.all([
    getMyFeedback(user.id),
    getPublicBoard(user.id),
    getFeedbackUpdates(user.id),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">Community</p>
        <h1 className="mt-1 text-3xl">Feedback &amp; suggestions</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Tell the KitchenMate AI team what to build, what to fix or what to improve. Track your submissions,
          upvote ideas on the feature board and see what is planned.
        </p>
      </header>

      <FeedbackCenter myFeedback={myFeedback} board={board} updates={updates} />
    </div>
  );
}
