"use client";

import { useActionState, useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  GitMerge,
  Megaphone,
  MessageSquare,
  Search,
  Send,
  Star,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import {
  adminDeleteFeedbackAction,
  adminMergeFeedbackAction,
  adminReplyFeedbackAction,
  adminUpdateFeedbackAction,
} from "@/app/actions/feedback";
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_PRIORITIES,
  FEEDBACK_STATUSES,
  feedbackCategoryLabel,
  feedbackPriorityLabel,
  feedbackPriorityTone,
  feedbackStatusLabel,
  feedbackStatusTone,
} from "@/lib/feedback-constants";
import type { AdminFeedbackData, FeedbackCommentRow, FeedbackPostRow } from "@/lib/feedback";
import { EmptyState, FormMessage, Modal, SubmitButton } from "@/components/ui";
import type { ActionState } from "@/lib/action-utils";

function formatDate(value: string): string {
  const date = new Date(value.includes("T") ? value : `${value.replace(" ", "T")}Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function SmallCard({
  label,
  value,
  icon,
  hint,
}: {
  label: string;
  value: string | number;
  icon: ReactNode;
  hint?: string;
}) {
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">{label}</span>
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-soft text-brand-strong dark:text-brand">
          {icon}
        </span>
      </div>
      <p className="stat-number mt-2 text-[1.65rem]">{value}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

function UpdateForm({ post }: { post: FeedbackPostRow }) {
  const router = useRouter();
  const [state, action] = useActionState(adminUpdateFeedbackAction, null);

  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);

  return (
    <form action={action} className="card-flat space-y-3 p-3">
      <h3 className="text-sm font-semibold">Manage feedback</h3>
      <input type="hidden" name="feedbackId" value={post.id} />
      <div>
        <label className="label" htmlFor={`status-${post.id}`}>
          Status
        </label>
        <select id={`status-${post.id}`} name="status" className="select" defaultValue={post.status}>
          {FEEDBACK_STATUSES.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap gap-4">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="isImportant"
            defaultChecked={Boolean(post.is_important)}
            className="h-4 w-4 accent-[var(--brand)]"
          />
          Mark as important
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="isPublic"
            defaultChecked={Boolean(post.is_public)}
            disabled={Boolean(post.merged_into)}
            className="h-4 w-4 accent-[var(--brand)]"
          />
          Publish on the public suggestion board
        </label>
      </div>
      <p className="text-xs text-muted">
        {post.merged_into
          ? "Merged suggestions stay hidden from the public board."
          : "A status change sends a notification to the user."}
      </p>
      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary btn-sm">Save settings</SubmitButton>
    </form>
  );
}

function ReplyForm({ feedbackId }: { feedbackId: string }) {
  const router = useRouter();
  const [state, action] = useActionState(adminReplyFeedbackAction, null);
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    if (state?.ok) {
      router.refresh();
      setFormKey((value) => value + 1);
    }
  }, [state, router]);

  return (
    <form key={formKey} action={action} className="card-flat space-y-2 p-3">
      <h3 className="text-sm font-semibold">Reply to the user</h3>
      <input type="hidden" name="feedbackId" value={feedbackId} />
      <textarea
        name="body"
        rows={3}
        className="textarea"
        placeholder="Write a helpful reply for the user…"
        required
        minLength={2}
        maxLength={3000}
        aria-label="Reply text"
      />
      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary btn-sm" pendingLabel="Sending…">
        <Send size={14} aria-hidden /> Send reply
      </SubmitButton>
    </form>
  );
}

function MergeForm({ post, allPosts }: { post: FeedbackPostRow; allPosts: FeedbackPostRow[] }) {
  const router = useRouter();
  const [state, action] = useActionState(adminMergeFeedbackAction, null);

  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);

  const targets = allPosts.filter((item) => item.id !== post.id && !item.merged_into);
  if (post.merged_into || targets.length === 0) return null;

  return (
    <form action={action} className="card-flat space-y-2 p-3">
      <h3 className="text-sm font-semibold">Merge duplicate suggestion</h3>
      <input type="hidden" name="sourceId" value={post.id} />
      <select name="targetId" className="select" defaultValue="" required aria-label="Merge into suggestion">
        <option value="" disabled>
          Choose the main suggestion…
        </option>
        {targets.map((item) => (
          <option key={item.id} value={item.id}>
            {item.subject} · {feedbackCategoryLabel(item.category)}
          </option>
        ))}
      </select>
      <p className="text-xs text-muted">
        Votes and comments move to the selected suggestion. This suggestion is then hidden from the board and its
        author is notified.
      </p>
      <FormMessage state={state} />
      <SubmitButton className="btn btn-outline btn-sm" pendingLabel="Merging…">
        <GitMerge size={14} aria-hidden /> Merge suggestion
      </SubmitButton>
    </form>
  );
}

function AdminFeedbackDetail({
  post,
  comments,
  allPosts,
  onClose,
}: {
  post: FeedbackPostRow;
  comments: FeedbackCommentRow[];
  allPosts: FeedbackPostRow[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [banner, setBanner] = useState<ActionState>(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`badge ${feedbackStatusTone(post.status)}`}>{feedbackStatusLabel(post.status)}</span>
        <span className="badge badge-neutral">{feedbackCategoryLabel(post.category)}</span>
        <span className={`badge ${feedbackPriorityTone(post.priority)}`}>
          {feedbackPriorityLabel(post.priority)} priority
        </span>
        {post.is_important ? (
          <span className="badge badge-warn">
            <Star size={11} aria-hidden /> Important
          </span>
        ) : null}
        {post.is_public && !post.merged_into ? (
          <span className="badge badge-ok">
            <Megaphone size={11} aria-hidden /> On public board
          </span>
        ) : null}
        {post.merged_into ? (
          <span className="badge badge-neutral">
            <GitMerge size={11} aria-hidden /> Merged
          </span>
        ) : null}
      </div>

      <p className="text-xs text-muted">
        From {post.author_name} ({post.user_email ?? "no email"}) · {formatDate(post.created_at)} ·{" "}
        {post.vote_count} vote(s) · {post.comment_count} comment(s)
      </p>

      <div className="card-flat whitespace-pre-wrap break-words p-3 text-sm">{post.description}</div>

      {post.merged_into && (
        <p className="rounded-xl border border-warn/30 bg-warn-soft px-3 py-2 text-xs text-warn">
          Merged into: {post.merged_into_subject ?? post.merged_into}
        </p>
      )}

      {post.has_attachment ? (
        <div className="space-y-2">
          <a
            href={`/api/feedback-attachment/${post.id}`}
            target="_blank"
            rel="noreferrer"
            className="link-underline inline-block text-xs font-semibold"
          >
            Open attachment
          </a>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/feedback-attachment/${post.id}`}
            alt="Feedback attachment"
            className="max-h-64 rounded-xl border border-line bg-surface-2 object-contain"
          />
        </div>
      ) : null}

      <UpdateForm post={post} />

      <section>
        <h3 className="mb-2 text-sm font-semibold">Conversation ({comments.length})</h3>
        {comments.length === 0 ? (
          <p className="text-sm text-muted">No comments yet.</p>
        ) : (
          <ul className="space-y-2">
            {comments.map((comment) => (
              <li
                key={comment.id}
                className={`rounded-xl border p-3 text-sm ${
                  comment.is_admin ? "border-brand/30 bg-brand-soft/40" : "border-line bg-surface-2"
                }`}
              >
                <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold">{comment.author_name}</span>
                  {comment.is_admin ? <span className="badge badge-ok">Admin</span> : null}
                  <span className="text-muted">{formatDate(comment.created_at)}</span>
                </div>
                <p className="whitespace-pre-wrap break-words">{comment.body}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ReplyForm feedbackId={post.id} />
      <MergeForm post={post} allPosts={allPosts} />

      <div className="flex justify-end border-t border-line pt-3">
        <button
          type="button"
          className="btn btn-ghost btn-sm text-danger"
          disabled={pending}
          onClick={() => {
            if (!window.confirm(`Delete "${post.subject}" with its comments and votes?`)) return;
            startTransition(async () => {
              const result = await adminDeleteFeedbackAction(post.id);
              if (!result?.ok) {
                setBanner(result);
                return;
              }
              onClose();
              router.refresh();
            });
          }}
        >
          <Trash2 size={14} aria-hidden /> Delete feedback
        </button>
      </div>
      <FormMessage state={banner} />
    </div>
  );
}

export function AdminFeedbackManager({ data }: { data: AdminFeedbackData }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [importantOnly, setImportantOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return data.posts.filter((post) => {
      if (statusFilter !== "all" && post.status !== statusFilter) return false;
      if (categoryFilter !== "all" && post.category !== categoryFilter) return false;
      if (priorityFilter !== "all" && post.priority !== priorityFilter) return false;
      if (importantOnly && !post.is_important) return false;
      if (!query) return true;
      return `${post.subject} ${post.description} ${post.user_email ?? ""} ${post.author_name ?? ""}`
        .toLowerCase()
        .includes(query);
    });
  }, [data.posts, search, statusFilter, categoryFilter, priorityFilter, importantOnly]);

  const selected = data.posts.find((post) => post.id === selectedId) ?? null;
  const selectedComments = selected
    ? data.comments.filter((comment) => comment.feedback_id === selected.id)
    : [];
  const analytics = data.analytics;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Administration</p>
          <h1 className="mt-1 flex items-center gap-2 text-3xl">
            <MessageSquare size={26} aria-hidden /> Feedback management
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Read every user submission, reply, change status, publish feature requests and merge duplicates.
          </p>
        </div>
        <span className="badge badge-neutral">{analytics.total} submission(s)</span>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <SmallCard label="Total feedback" value={analytics.total} icon={<MessageSquare size={15} aria-hidden />} />
        <SmallCard
          label="Important"
          value={analytics.importantCount}
          icon={<Star size={15} aria-hidden />}
          hint="Marked by the team"
        />
        <SmallCard
          label="On public board"
          value={analytics.publicCount}
          icon={<Megaphone size={15} aria-hidden />}
          hint="Visible to all users"
        />
        <SmallCard label="Total votes" value={analytics.totalVotes} icon={<ThumbsUp size={15} aria-hidden />} />
        <SmallCard label="Total comments" value={analytics.totalComments} icon={<Send size={15} aria-hidden />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-4">
          <h2 className="text-sm font-semibold">Feedback by status</h2>
          <ul className="mt-2 space-y-1.5">
            {FEEDBACK_STATUSES.map((status) => (
              <li key={status.value} className="flex items-center justify-between text-sm">
                <span className={`badge ${status.tone}`}>{status.label}</span>
                <span className="font-semibold">{analytics.byStatus[status.value] ?? 0}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="card p-4">
          <h2 className="text-sm font-semibold">Most requested features</h2>
          {data.topRequested.length === 0 ? (
            <p className="mt-1 text-sm text-muted">No votes on feature requests yet.</p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {data.topRequested.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-1 py-1 text-left text-sm hover:bg-brand-soft/40"
                  >
                    <span className="min-w-0 flex-1 truncate">{item.subject}</span>
                    <span className="badge badge-neutral">{item.votes} vote(s)</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card space-y-3 p-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_150px_160px_140px_auto]">
          <div className="relative">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            <input
              className="input pl-9"
              placeholder="Search subject, description or user"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search feedback"
            />
          </div>
          <select
            className="select"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            {FEEDBACK_STATUSES.map((status) => (
              <option key={status.value} value={status.value}>
                {status.label}
              </option>
            ))}
          </select>
          <select
            className="select"
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            aria-label="Filter by category"
          >
            <option value="all">All categories</option>
            {FEEDBACK_CATEGORIES.map((category) => (
              <option key={category.value} value={category.value}>
                {category.label}
              </option>
            ))}
          </select>
          <select
            className="select"
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value)}
            aria-label="Filter by priority"
          >
            <option value="all">All priorities</option>
            {FEEDBACK_PRIORITIES.map((priority) => (
              <option key={priority.value} value={priority.value}>
                {priority.label}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 whitespace-nowrap px-1 text-sm">
            <input
              type="checkbox"
              checked={importantOnly}
              onChange={(event) => setImportantOnly(event.target.checked)}
              className="h-4 w-4 accent-[var(--brand)]"
            />
            Important only
          </label>
        </div>
      </section>

      {filtered.length === 0 ? (
        <EmptyState
          compact
          icon={<MessageSquare size={18} aria-hidden />}
          title="No feedback matches these filters"
          description="Change the search text or filters to see more submissions."
        />
      ) : (
        <ul className="card divide-y divide-line">
          {filtered.map((post) => (
            <li key={post.id}>
              <button
                type="button"
                onClick={() => setSelectedId(post.id)}
                className="flex w-full flex-col gap-2 p-3.5 text-left transition hover:bg-brand-soft/40 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`badge ${feedbackStatusTone(post.status)}`}>
                      {feedbackStatusLabel(post.status)}
                    </span>
                    <span className="badge badge-neutral">{feedbackCategoryLabel(post.category)}</span>
                    <span className={`badge ${feedbackPriorityTone(post.priority)}`}>
                      {feedbackPriorityLabel(post.priority)}
                    </span>
                    {post.is_important ? (
                      <span className="badge badge-warn">
                        <Star size={11} aria-hidden /> Important
                      </span>
                    ) : null}
                    {post.is_public && !post.merged_into ? (
                      <span className="badge badge-ok">
                        <Megaphone size={11} aria-hidden /> Public
                      </span>
                    ) : null}
                    {post.merged_into ? (
                      <span className="badge badge-neutral">
                        <GitMerge size={11} aria-hidden /> Merged
                      </span>
                    ) : null}
                  </div>
                  <p className="truncate text-sm font-semibold">{post.subject}</p>
                  <p className="truncate text-xs text-muted">
                    {post.author_name} · {post.user_email ?? "no email"} · {formatDate(post.created_at)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3 text-xs text-muted">
                  <span className="inline-flex items-center gap-1">
                    <ThumbsUp size={12} aria-hidden /> {post.vote_count}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessageSquare size={12} aria-hidden /> {post.comment_count}
                  </span>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected ? selected.subject : "Feedback details"}
        description={selected ? feedbackCategoryLabel(selected.category) : undefined}
        wide
      >
        {selected && (
          <AdminFeedbackDetail
            key={selected.id}
            post={selected}
            comments={selectedComments}
            allPosts={data.posts}
            onClose={() => setSelectedId(null)}
          />
        )}
      </Modal>
    </div>
  );
}
