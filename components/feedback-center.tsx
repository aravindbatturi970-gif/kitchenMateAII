"use client";

import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCheck,
  Clock,
  Lightbulb,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Send,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import {
  addFeedbackCommentAction,
  deleteFeedbackAction,
  markFeedbackUpdatesReadAction,
  submitBoardCommentAction,
  submitFeedbackAction,
  toggleSuggestionVoteAction,
  updateFeedbackAction,
} from "@/app/actions/feedback";
import {
  FEEDBACK_ATTACHMENT_MAX_BYTES,
  FEEDBACK_CATEGORIES,
  FEEDBACK_PRIORITIES,
  FEEDBACK_STATUSES,
  feedbackCategoryLabel,
  feedbackPriorityLabel,
  feedbackPriorityTone,
  feedbackStatusLabel,
  feedbackStatusTone,
} from "@/lib/feedback-constants";
import type { FeedbackUpdateRow, FeedbackWithComments } from "@/lib/feedback";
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

function canEdit(post: FeedbackWithComments): boolean {
  return !post.merged_into && ["submitted", "under_review"].includes(post.status);
}

function canDelete(post: FeedbackWithComments): boolean {
  return !post.merged_into && !post.is_public && ["submitted", "under_review", "declined"].includes(post.status);
}

function CommentThread({ post }: { post: FeedbackWithComments }) {
  if (post.comments.length === 0) {
    return <p className="text-sm text-muted">No comments yet.</p>;
  }
  return (
    <ul className="space-y-2">
      {post.comments.map((comment) => (
        <li
          key={comment.id}
          className={`rounded-xl border p-3 text-sm ${
            comment.is_admin ? "border-brand/30 bg-brand-soft/40" : "border-line bg-surface-2"
          }`}
        >
          <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold">{comment.author_name}</span>
            {comment.is_admin ? <span className="badge badge-ok">KitchenMate team</span> : null}
            <span className="text-muted">{formatDate(comment.created_at)}</span>
          </div>
          <p className="whitespace-pre-wrap break-words">{comment.body}</p>
        </li>
      ))}
    </ul>
  );
}

function FeedbackForm({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const [state, action] = useActionState(submitFeedbackAction, null);

  useEffect(() => {
    if (state?.ok) {
      router.refresh();
      onDone();
    }
  }, [state, router, onDone]);

  const maxMb = FEEDBACK_ATTACHMENT_MAX_BYTES / (1024 * 1024);

  return (
    <form action={action} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="fb-category">
            Category
          </label>
          <select id="fb-category" name="category" className="select" defaultValue="feature_request" required>
            {FEEDBACK_CATEGORIES.map((category) => (
              <option key={category.value} value={category.value}>
                {category.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="fb-priority">
            Priority
          </label>
          <select id="fb-priority" name="priority" className="select" defaultValue="medium">
            {FEEDBACK_PRIORITIES.map((priority) => (
              <option key={priority.value} value={priority.value}>
                {priority.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="fb-subject">
          Subject
        </label>
        <input
          id="fb-subject"
          name="subject"
          className="input"
          required
          minLength={3}
          maxLength={120}
          placeholder="Short summary of your feedback"
        />
      </div>
      <div>
        <label className="label" htmlFor="fb-description">
          Description
        </label>
        <textarea
          id="fb-description"
          name="description"
          rows={5}
          className="textarea"
          required
          minLength={10}
          maxLength={5000}
          placeholder="Tell us the details. What happened? What would you like to see?"
        />
      </div>
      <div>
        <label className="label" htmlFor="fb-attachment">
          Screenshot or image (optional)
        </label>
        <input
          id="fb-attachment"
          name="attachment"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="input"
        />
        <p className="mt-1 text-xs text-muted">
          JPG, PNG, WebP or GIF. Maximum {maxMb} MB. Do not add passwords or payment details.
        </p>
      </div>
      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary w-full">Submit feedback</SubmitButton>
    </form>
  );
}

function FeedbackEditForm({ post, onDone }: { post: FeedbackWithComments; onDone: () => void }) {
  const router = useRouter();
  const [state, action] = useActionState(updateFeedbackAction, null);

  useEffect(() => {
    if (state?.ok) {
      router.refresh();
      onDone();
    }
  }, [state, router, onDone]);

  const maxMb = FEEDBACK_ATTACHMENT_MAX_BYTES / (1024 * 1024);

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="feedbackId" value={post.id} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor={`edit-category-${post.id}`}>
            Category
          </label>
          <select
            id={`edit-category-${post.id}`}
            name="category"
            className="select"
            defaultValue={post.category}
            required
          >
            {FEEDBACK_CATEGORIES.map((category) => (
              <option key={category.value} value={category.value}>
                {category.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor={`edit-priority-${post.id}`}>
            Priority
          </label>
          <select
            id={`edit-priority-${post.id}`}
            name="priority"
            className="select"
            defaultValue={post.priority}
          >
            {FEEDBACK_PRIORITIES.map((priority) => (
              <option key={priority.value} value={priority.value}>
                {priority.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor={`edit-subject-${post.id}`}>
          Subject
        </label>
        <input
          id={`edit-subject-${post.id}`}
          name="subject"
          className="input"
          defaultValue={post.subject}
          required
          minLength={3}
          maxLength={120}
        />
      </div>
      <div>
        <label className="label" htmlFor={`edit-description-${post.id}`}>
          Description
        </label>
        <textarea
          id={`edit-description-${post.id}`}
          name="description"
          rows={5}
          className="textarea"
          defaultValue={post.description}
          required
          minLength={10}
          maxLength={5000}
        />
      </div>
      <div>
        <label className="label" htmlFor={`edit-attachment-${post.id}`}>
          Replace screenshot (optional)
        </label>
        <input
          id={`edit-attachment-${post.id}`}
          name="attachment"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="input"
        />
        <p className="mt-1 text-xs text-muted">Maximum {maxMb} MB.</p>
        {post.has_attachment ? (
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input type="checkbox" name="removeAttachment" className="h-4 w-4 accent-[var(--brand)]" />
            Remove the current attachment
          </label>
        ) : null}
      </div>
      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary">Save changes</SubmitButton>
    </form>
  );
}

function AddCommentForm({ feedbackId }: { feedbackId: string }) {
  const router = useRouter();
  const [state, action] = useActionState(addFeedbackCommentAction, null);
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    if (state?.ok) {
      router.refresh();
      setFormKey((value) => value + 1);
    }
  }, [state, router]);

  return (
    <form key={formKey} action={action} className="card-flat space-y-2 p-3">
      <input type="hidden" name="feedbackId" value={feedbackId} />
      <label className="label" htmlFor={`comment-${feedbackId}`}>
        Add a comment
      </label>
      <textarea
        id={`comment-${feedbackId}`}
        name="body"
        rows={2}
        className="textarea"
        placeholder="Add more details or ask a question…"
        required
        minLength={2}
        maxLength={2000}
      />
      <FormMessage state={state} />
      <SubmitButton className="btn btn-outline btn-sm" pendingLabel="Adding…">
        <Send size={13} aria-hidden /> Add comment
      </SubmitButton>
    </form>
  );
}

function BoardCommentForm({ feedbackId }: { feedbackId: string }) {
  const router = useRouter();
  const [state, action] = useActionState(submitBoardCommentAction, null);
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    if (state?.ok) {
      router.refresh();
      setFormKey((value) => value + 1);
    }
  }, [state, router]);

  return (
    <form key={formKey} action={action} className="mt-2 space-y-2">
      <input type="hidden" name="feedbackId" value={feedbackId} />
      <textarea
        name="body"
        rows={2}
        className="textarea text-sm"
        placeholder="Share your thoughts on this idea…"
        required
        minLength={2}
        maxLength={1000}
        aria-label="Comment on this suggestion"
      />
      <FormMessage state={state} />
      <SubmitButton className="btn btn-outline btn-sm" pendingLabel="Posting…">
        <Send size={13} aria-hidden /> Post comment
      </SubmitButton>
    </form>
  );
}

export function FeedbackCenter({
  myFeedback,
  board,
  updates,
}: {
  myFeedback: FeedbackWithComments[];
  board: FeedbackWithComments[];
  updates: FeedbackUpdateRow[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"mine" | "board">("mine");
  const [newOpen, setNewOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();
  const [banner, setBanner] = useState<ActionState>(null);

  const [boardQuery, setBoardQuery] = useState("");
  const [boardCategory, setBoardCategory] = useState("all");
  const [boardStatus, setBoardStatus] = useState("all");
  const [boardSort, setBoardSort] = useState<"votes" | "newest">("votes");

  const unreadUpdates = updates.filter((item) => !item.read_at).length;
  const selected = myFeedback.find((item) => item.id === selectedId) ?? null;

  const filteredBoard = useMemo(() => {
    const query = boardQuery.trim().toLowerCase();
    const list = board.filter((post) => {
      if (boardCategory !== "all" && post.category !== boardCategory) return false;
      if (boardStatus !== "all" && post.status !== boardStatus) return false;
      if (!query) return true;
      return `${post.subject} ${post.description} ${post.author_name ?? ""}`.toLowerCase().includes(query);
    });
    return [...list].sort((a, b) => {
      if (boardSort === "newest") return b.created_at.localeCompare(a.created_at);
      return Number(b.vote_count) - Number(a.vote_count) || b.created_at.localeCompare(a.created_at);
    });
  }, [board, boardQuery, boardCategory, boardStatus, boardSort]);

  function openNew() {
    setFormKey((value) => value + 1);
    setNewOpen(true);
  }

  function vote(feedbackId: string) {
    startTransition(async () => {
      const result = await toggleSuggestionVoteAction(feedbackId);
      setBanner(result);
      router.refresh();
    });
  }

  function remove(postId: string) {
    if (!window.confirm("Delete this feedback permanently?")) return;
    startTransition(async () => {
      const result = await deleteFeedbackAction(postId);
      if (result?.ok) setSelectedId(null);
      setBanner(result);
      router.refresh();
    });
  }

  function markUpdatesRead() {
    startTransition(async () => {
      await markFeedbackUpdatesReadAction();
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Feedback sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "mine"}
          onClick={() => setTab("mine")}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
            tab === "mine"
              ? "border-brand bg-brand-soft text-brand-strong dark:text-brand"
              : "border-line bg-card text-muted hover:text-ink"
          }`}
        >
          <MessageSquare size={14} aria-hidden /> My feedback
          <span className="rounded-full bg-surface-2 px-1.5 text-[0.65rem] font-bold">{myFeedback.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "board"}
          onClick={() => setTab("board")}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
            tab === "board"
              ? "border-brand bg-brand-soft text-brand-strong dark:text-brand"
              : "border-line bg-card text-muted hover:text-ink"
          }`}
        >
          <Lightbulb size={14} aria-hidden /> Feature board
          <span className="rounded-full bg-surface-2 px-1.5 text-[0.65rem] font-bold">{board.length}</span>
        </button>
      </div>

      <FormMessage state={banner} />

      {tab === "mine" && (
        <div className="space-y-4">
          {updates.length > 0 && (
            <section className="card p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <Clock size={15} aria-hidden /> Updates from the team
                  {unreadUpdates > 0 && <span className="badge badge-warn">{unreadUpdates} new</span>}
                </h2>
                {unreadUpdates > 0 && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={pending}
                    onClick={markUpdatesRead}
                  >
                    <CheckCheck size={14} aria-hidden /> Mark all read
                  </button>
                )}
              </div>
              <ul className="space-y-2">
                {updates.map((update) => (
                  <li
                    key={update.id}
                    className={`rounded-xl border p-3 text-sm ${
                      update.read_at ? "border-line bg-surface-2" : "border-brand/30 bg-brand-soft/40"
                    }`}
                  >
                    <div className="mb-0.5 flex flex-wrap items-center gap-2">
                      <p className="font-semibold">{update.title}</p>
                      {!update.read_at && <span className="badge badge-warn">New</span>}
                      <span className="text-xs text-muted">{formatDate(update.created_at)}</span>
                    </div>
                    <p className="text-sm text-muted">{update.body}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Your submissions</h2>
            <button type="button" className="btn btn-primary btn-sm" onClick={openNew}>
              <Plus size={15} aria-hidden /> New feedback
            </button>
          </div>

          {myFeedback.length === 0 ? (
            <EmptyState
              icon={<MessageSquare size={20} aria-hidden />}
              title="No feedback yet"
              description="Send a feature request, a bug report or any idea. The team reads every submission."
              action={
                <button type="button" className="btn btn-primary btn-sm" onClick={openNew}>
                  <Plus size={15} aria-hidden /> New feedback
                </button>
              }
            />
          ) : (
            <ul className="space-y-3">
              {myFeedback.map((post) => (
                <li key={post.id} className="card space-y-2 p-4">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`badge ${feedbackStatusTone(post.status)}`}>
                      {feedbackStatusLabel(post.status)}
                    </span>
                    <span className="badge badge-neutral">{feedbackCategoryLabel(post.category)}</span>
                    <span className={`badge ${feedbackPriorityTone(post.priority)}`}>
                      {feedbackPriorityLabel(post.priority)} priority
                    </span>
                    {post.is_public && !post.merged_into ? (
                      <span className="badge badge-ok">On public board</span>
                    ) : null}
                    {post.merged_into ? <span className="badge badge-neutral">Merged</span> : null}
                    <span className="text-xs text-muted">· {formatDate(post.created_at)}</span>
                  </div>
                  <h3 className="text-base font-semibold">{post.subject}</h3>
                  <p className="line-clamp-2 whitespace-pre-wrap text-sm text-muted">{post.description}</p>
                  {post.merged_into ? (
                    <p className="text-xs text-muted">
                      Merged into: {post.merged_into_subject ?? "another suggestion"}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => {
                        setEditing(false);
                        setSelectedId(post.id);
                      }}
                    >
                      <MessageSquare size={13} aria-hidden /> Open · {post.comment_count} comment(s)
                    </button>
                    {canEdit(post) && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => {
                          setEditing(true);
                          setSelectedId(post.id);
                        }}
                      >
                        <Pencil size={13} aria-hidden /> Edit
                      </button>
                    )}
                    {canDelete(post) && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm text-danger"
                        disabled={pending}
                        onClick={() => remove(post.id)}
                      >
                        <Trash2 size={13} aria-hidden /> Delete
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "board" && (
        <div className="space-y-4">
          <div className="card grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-[1fr_170px_160px_160px]">
            <div className="relative">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                aria-hidden
              />
              <input
                className="input pl-9"
                placeholder="Search suggestions"
                value={boardQuery}
                onChange={(event) => setBoardQuery(event.target.value)}
                aria-label="Search suggestions"
              />
            </div>
            <select
              className="select"
              value={boardCategory}
              onChange={(event) => setBoardCategory(event.target.value)}
              aria-label="Filter suggestions by category"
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
              value={boardStatus}
              onChange={(event) => setBoardStatus(event.target.value)}
              aria-label="Filter suggestions by status"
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
              value={boardSort}
              onChange={(event) => setBoardSort(event.target.value === "newest" ? "newest" : "votes")}
              aria-label="Sort suggestions"
            >
              <option value="votes">Most upvoted</option>
              <option value="newest">Newest first</option>
            </select>
          </div>

          {filteredBoard.length === 0 ? (
            <EmptyState
              compact
              icon={<Lightbulb size={20} aria-hidden />}
              title="No public suggestions found"
              description="Feature requests published by the KitchenMate team appear here. Send your own idea and it may be published."
              action={
                <button type="button" className="btn btn-primary btn-sm" onClick={openNew}>
                  <Plus size={15} aria-hidden /> New feedback
                </button>
              }
            />
          ) : (
            <ul className="space-y-3">
              {filteredBoard.map((post) => (
                <li key={post.id} className="card p-4">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => vote(post.id)}
                      disabled={pending}
                      aria-pressed={Boolean(post.has_voted)}
                      aria-label={post.has_voted ? "Remove your upvote" : "Upvote this suggestion"}
                      className={`flex shrink-0 flex-col items-center gap-0.5 rounded-2xl border px-2.5 py-2 text-xs font-bold transition ${
                        post.has_voted
                          ? "border-brand bg-brand-soft text-brand-strong dark:text-brand"
                          : "border-line bg-surface-2 text-muted hover:border-brand hover:text-brand"
                      }`}
                    >
                      <ThumbsUp size={16} aria-hidden />
                      {post.vote_count}
                    </button>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`badge ${feedbackStatusTone(post.status)}`}>
                          {feedbackStatusLabel(post.status)}
                        </span>
                        <span className="badge badge-neutral">{feedbackCategoryLabel(post.category)}</span>
                        {post.is_important ? <span className="badge badge-warn">Important</span> : null}
                      </div>
                      <h3 className="text-base font-semibold">{post.subject}</h3>
                      <p className="text-xs text-muted">
                        Suggested by {post.author_name} · {formatDate(post.created_at)}
                      </p>
                      <p className="whitespace-pre-wrap break-words text-sm">{post.description}</p>
                      {post.has_attachment ? (
                        <a
                          href={`/api/feedback-attachment/${post.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="link-underline inline-block text-xs font-semibold"
                        >
                          View screenshot
                        </a>
                      ) : null}
                      <details className="mt-2 rounded-xl border border-line bg-surface-2 px-3 py-2">
                        <summary className="cursor-pointer text-xs font-semibold">
                          Comments ({post.comment_count})
                        </summary>
                        <div className="mt-2 space-y-2">
                          <CommentThread post={post} />
                          <BoardCommentForm feedbackId={post.id} />
                        </div>
                      </details>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="Send feedback"
        description="The KitchenMate AI team reads every submission. You can track the status here."
        wide
      >
        {newOpen && <FeedbackForm key={formKey} onDone={() => setNewOpen(false)} />}
      </Modal>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected ? selected.subject : "Feedback"}
        description={
          selected
            ? `${feedbackCategoryLabel(selected.category)} · ${formatDate(selected.created_at)}`
            : undefined
        }
        wide
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`badge ${feedbackStatusTone(selected.status)}`}>
                {feedbackStatusLabel(selected.status)}
              </span>
              <span className={`badge ${feedbackPriorityTone(selected.priority)}`}>
                {feedbackPriorityLabel(selected.priority)} priority
              </span>
              {selected.is_public && !selected.merged_into ? (
                <span className="badge badge-ok">On public board</span>
              ) : null}
              {selected.is_important ? <span className="badge badge-warn">Marked important</span> : null}
            </div>

            {editing && canEdit(selected) ? (
              <div className="space-y-2">
                <FeedbackEditForm
                  key={selected.id}
                  post={selected}
                  onDone={() => setEditing(false)}
                />
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>
                  Cancel edit
                </button>
              </div>
            ) : (
              <>
                <div className="card-flat whitespace-pre-wrap break-words p-3 text-sm">
                  {selected.description}
                </div>
                {selected.merged_into ? (
                  <p className="rounded-xl border border-warn/30 bg-warn-soft px-3 py-2 text-xs text-warn">
                    Merged into: {selected.merged_into_subject ?? "another suggestion"}. Votes and comments
                    moved to the main suggestion.
                  </p>
                ) : null}
                {selected.has_attachment ? (
                  <div className="space-y-2">
                    <a
                      href={`/api/feedback-attachment/${selected.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="link-underline inline-block text-xs font-semibold"
                    >
                      Open attachment
                    </a>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/feedback-attachment/${selected.id}`}
                      alt="Your attachment"
                      className="max-h-64 rounded-xl border border-line bg-surface-2 object-contain"
                    />
                  </div>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  {canEdit(selected) && (
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(true)}>
                      <Pencil size={13} aria-hidden /> Edit
                    </button>
                  )}
                  {canDelete(selected) && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-danger"
                      disabled={pending}
                      onClick={() => remove(selected.id)}
                    >
                      <Trash2 size={13} aria-hidden /> Delete
                    </button>
                  )}
                </div>
              </>
            )}

            <section className="space-y-2">
              <h3 className="text-sm font-semibold">Conversation ({selected.comments.length})</h3>
              <CommentThread post={selected} />
            </section>

            {!selected.merged_into && <AddCommentForm key={selected.id} feedbackId={selected.id} />}
          </div>
        )}
      </Modal>
    </div>
  );
}
