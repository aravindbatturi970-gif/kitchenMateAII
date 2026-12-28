import { all, one } from "./db";
import type { FeedbackCategory, FeedbackPriority, FeedbackStatus } from "./feedback-constants";

export type FeedbackPostRow = {
  id: string;
  user_id: string;
  category: string;
  subject: string;
  description: string;
  priority: string;
  status: string;
  is_public: number;
  is_important: number;
  merged_into: string | null;
  created_at: string;
  updated_at: string;
  has_attachment: number;
  user_email?: string | null;
  author_name?: string;
  vote_count: number;
  comment_count: number;
  has_voted?: number;
  merged_into_subject?: string | null;
};

export type FeedbackCommentRow = {
  id: string;
  feedback_id: string;
  user_id: string | null;
  is_admin: number;
  body: string;
  created_at: string;
  author_name: string;
};

export type FeedbackUpdateRow = {
  id: string;
  feedback_id: string | null;
  kind: string;
  title: string;
  body: string;
  read_at: string | null;
  created_at: string;
};

export type FeedbackWithComments = FeedbackPostRow & { comments: FeedbackCommentRow[] };

export type FeedbackAnalytics = {
  total: number;
  byStatus: Record<string, number>;
  byCategory: Record<string, number>;
  byPriority: Record<string, number>;
  publicCount: number;
  importantCount: number;
  totalVotes: number;
  totalComments: number;
};

export type AdminFeedbackData = {
  posts: FeedbackPostRow[];
  comments: FeedbackCommentRow[];
  analytics: FeedbackAnalytics;
  topRequested: Array<{ id: string; subject: string; status: string; votes: number }>;
};

const POST_COLUMNS = `p.id, p.user_id, p.category, p.subject, p.description, p.priority, p.status,
  p.is_public, p.is_important, p.merged_into, p.created_at, p.updated_at`;

/** All feedback sent by one user, with the comment thread on each post. */
export async function getMyFeedback(userId: string): Promise<FeedbackWithComments[]> {
  const posts = await all<FeedbackPostRow>(
    `SELECT ${POST_COLUMNS},
            CASE WHEN a.feedback_id IS NULL THEN 0 ELSE 1 END AS has_attachment,
            (SELECT COUNT(*) FROM feedback_votes v WHERE v.feedback_id = p.id) AS vote_count,
            (SELECT COUNT(*) FROM feedback_comments c WHERE c.feedback_id = p.id) AS comment_count,
            (SELECT m.subject FROM feedback_posts m WHERE m.id = p.merged_into) AS merged_into_subject
       FROM feedback_posts p
       LEFT JOIN feedback_attachments a ON a.feedback_id = p.id
      WHERE p.user_id = ?
      ORDER BY p.created_at DESC`,
    [userId],
  );
  const comments = await all<FeedbackCommentRow>(
    `SELECT c.id, c.feedback_id, c.user_id, c.is_admin, c.body, c.created_at,
            CASE WHEN c.is_admin = 1 THEN 'KitchenMate team'
                 WHEN c.user_id = ? THEN 'You'
                 ELSE COALESCE(NULLIF(pr.display_name, ''), 'KitchenMate cook') END AS author_name
       FROM feedback_comments c
       JOIN feedback_posts p ON p.id = c.feedback_id
       LEFT JOIN user_profiles pr ON pr.user_id = c.user_id
      WHERE p.user_id = ?
      ORDER BY c.created_at ASC`,
    [userId, userId],
  );
  return posts.map((post) => ({
    ...post,
    comments: comments.filter((comment) => comment.feedback_id === post.id),
  }));
}

/** Public feature-request board: published suggestions that are not merged. */
export async function getPublicBoard(viewerId: string): Promise<FeedbackWithComments[]> {
  const posts = await all<FeedbackPostRow>(
    `SELECT ${POST_COLUMNS},
            CASE WHEN a.feedback_id IS NULL THEN 0 ELSE 1 END AS has_attachment,
            COALESCE(NULLIF(pr.display_name, ''), 'KitchenMate cook') AS author_name,
            (SELECT COUNT(*) FROM feedback_votes v WHERE v.feedback_id = p.id) AS vote_count,
            (SELECT COUNT(*) FROM feedback_comments c WHERE c.feedback_id = p.id) AS comment_count,
            CASE WHEN EXISTS (
              SELECT 1 FROM feedback_votes mv WHERE mv.feedback_id = p.id AND mv.user_id = ?
            ) THEN 1 ELSE 0 END AS has_voted
       FROM feedback_posts p
       LEFT JOIN user_profiles pr ON pr.user_id = p.user_id
       LEFT JOIN feedback_attachments a ON a.feedback_id = p.id
      WHERE p.is_public = 1 AND p.merged_into IS NULL
      ORDER BY vote_count DESC, p.created_at DESC`,
    [viewerId],
  );
  const comments = await all<FeedbackCommentRow>(
    `SELECT c.id, c.feedback_id, c.user_id, c.is_admin, c.body, c.created_at,
            CASE WHEN c.is_admin = 1 THEN 'KitchenMate team'
                 ELSE COALESCE(NULLIF(pr.display_name, ''), 'KitchenMate cook') END AS author_name
       FROM feedback_comments c
       JOIN feedback_posts p ON p.id = c.feedback_id
       LEFT JOIN user_profiles pr ON pr.user_id = c.user_id
      WHERE p.is_public = 1 AND p.merged_into IS NULL
      ORDER BY c.created_at ASC`,
  );
  return posts.map((post) => ({
    ...post,
    comments: comments.filter((comment) => comment.feedback_id === post.id),
  }));
}

/** Status and reply updates that administrators created for one user. */
export async function getFeedbackUpdates(userId: string): Promise<FeedbackUpdateRow[]> {
  return all<FeedbackUpdateRow>(
    `SELECT id, feedback_id, kind, title, body, read_at, created_at
       FROM feedback_notifications
      WHERE user_id = ?
      ORDER BY created_at DESC LIMIT 30`,
    [userId],
  );
}

/** Full admin view: all feedback, all comments and computed analytics. */
export async function getAdminFeedbackData(): Promise<AdminFeedbackData> {
  const posts = await all<FeedbackPostRow>(
    `SELECT ${POST_COLUMNS},
            u.email AS user_email,
            COALESCE(NULLIF(pr.display_name, ''), 'Unnamed cook') AS author_name,
            CASE WHEN a.feedback_id IS NULL THEN 0 ELSE 1 END AS has_attachment,
            (SELECT COUNT(*) FROM feedback_votes v WHERE v.feedback_id = p.id) AS vote_count,
            (SELECT COUNT(*) FROM feedback_comments c WHERE c.feedback_id = p.id) AS comment_count,
            (SELECT m.subject FROM feedback_posts m WHERE m.id = p.merged_into) AS merged_into_subject
       FROM feedback_posts p
       LEFT JOIN users u ON u.id = p.user_id
       LEFT JOIN user_profiles pr ON pr.user_id = p.user_id
       LEFT JOIN feedback_attachments a ON a.feedback_id = p.id
      ORDER BY p.created_at DESC LIMIT 500`,
  );
  const comments = await all<FeedbackCommentRow>(
    `SELECT c.id, c.feedback_id, c.user_id, c.is_admin, c.body, c.created_at,
            CASE WHEN c.is_admin = 1 THEN 'KitchenMate team'
                 ELSE COALESCE(NULLIF(pr.display_name, ''), NULLIF(u.email, ''), 'Deleted user') END AS author_name
       FROM feedback_comments c
       LEFT JOIN user_profiles pr ON pr.user_id = c.user_id
       LEFT JOIN users u ON u.id = c.user_id
      ORDER BY c.created_at ASC LIMIT 2000`,
  );

  const byStatus: Record<string, number> = {};
  const byCategory: Record<string, number> = {};
  const byPriority: Record<string, number> = {};
  let publicCount = 0;
  let importantCount = 0;
  let totalVotes = 0;
  let totalComments = 0;

  for (const post of posts) {
    byStatus[post.status] = (byStatus[post.status] ?? 0) + 1;
    byCategory[post.category] = (byCategory[post.category] ?? 0) + 1;
    byPriority[post.priority] = (byPriority[post.priority] ?? 0) + 1;
    if (post.is_public && !post.merged_into) publicCount += 1;
    if (post.is_important) importantCount += 1;
    totalVotes += Number(post.vote_count ?? 0);
    totalComments += Number(post.comment_count ?? 0);
  }

  const topRequested = posts
    .filter((post) => !post.merged_into && post.category === "feature_request" && Number(post.vote_count) > 0)
    .sort((a, b) => Number(b.vote_count) - Number(a.vote_count))
    .slice(0, 8)
    .map((post) => ({
      id: post.id,
      subject: post.subject,
      status: post.status,
      votes: Number(post.vote_count),
    }));

  return {
    posts,
    comments,
    analytics: {
      total: posts.length,
      byStatus,
      byCategory,
      byPriority,
      publicCount,
      importantCount,
      totalVotes,
      totalComments,
    },
    topRequested,
  };
}

export async function getFeedbackAttachmentMeta(
  feedbackId: string,
): Promise<{ mime: string; data: string; user_id: string; is_public: number; merged_into: string | null } | null> {
  return one(
    `SELECT a.mime, a.data, p.user_id, p.is_public, p.merged_into
       FROM feedback_attachments a
       JOIN feedback_posts p ON p.id = a.feedback_id
      WHERE a.feedback_id = ?`,
    [feedbackId],
  );
}

export type { FeedbackCategory, FeedbackPriority, FeedbackStatus };
