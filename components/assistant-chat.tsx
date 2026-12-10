"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Eraser, Send, Sparkles, TriangleAlert } from "lucide-react";

type Message = { role: "user" | "assistant"; content: string };

const QUICK_PROMPTS = [
  "What can I cook with my ingredients?",
  "What can I make in 15 minutes?",
  "Can I replace paneer with tofu in this recipe?",
  "How do I cook for four people instead of two?",
  "How can I reduce the spice level?",
];

export function AssistantChat({
  aiConfigured,
  recipeName,
  inventoryCount,
  recipeSlug,
}: {
  aiConfigured: boolean;
  recipeName: string | null;
  inventoryCount: number;
  recipeSlug: string | null;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [setupError, setSetupError] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const storageKey = "km-assistant-chat";

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Message[];
        if (Array.isArray(parsed)) setMessages(parsed.slice(-30));
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    try {
      if (messages.length > 0) localStorage.setItem(storageKey, JSON.stringify(messages.slice(-30)));
    } catch {
      /* ignore */
    }
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || sending) return;
    if (!aiConfigured) {
      setError("The assistant is not configured on this server yet. Add OPENAI_API_KEY to enable it.");
      setSetupError(true);
      return;
    }
    setError(null);
    setSetupError(false);
    const nextMessages = [...messages, { role: "user" as const, content: question }];
    setMessages(nextMessages);
    setInput("");
    setSending(true);
    try {
      const response = await fetch("/api/ai/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages.slice(-12),
          recipeSlug: recipeSlug ?? undefined,
        }),
      });
      const data = (await response.json()) as { reply?: string; error?: string; code?: string };
      if (!response.ok) {
        setError(data.error ?? "The assistant could not answer right now.");
        setSetupError(data.code === "ai_not_configured");
        return;
      }
      setMessages((current) => [...current, { role: "assistant", content: data.reply ?? "" }]);
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  }

  function clearChat() {
    setMessages([]);
    setError(null);
    try {
      localStorage.removeItem(storageKey);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-2 p-3.5">
        <div className="flex items-center gap-2 text-xs text-muted">
          <Sparkles size={14} className="text-brand" aria-hidden />
          Grounded in {inventoryCount} kitchen ingredient{inventoryCount === 1 ? "" : "s"}
          {recipeName ? ` · recipe: ${recipeName}` : ""}
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={clearChat} disabled={messages.length === 0}>
          <Eraser size={14} aria-hidden /> Clear chat
        </button>
      </div>

      {!aiConfigured && (
        <div className="card border-warn/40 bg-warn-soft/50 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <TriangleAlert size={16} className="text-warn" aria-hidden /> Assistant not configured
          </p>
          <p className="mt-1 text-sm text-muted">
            Recipe matching, inventory and planning all work without AI. Chat needs a server-side AI key:
            set <code className="rounded bg-surface-2 px-1 py-0.5 text-xs">OPENAI_API_KEY</code> in your
            environment and restart the app. The key is only used by the server and never sent to the browser.
          </p>
        </div>
      )}

      <div
        ref={listRef}
        className="card min-h-[320px] space-y-3 overflow-y-auto p-4"
        role="log"
        aria-live="polite"
        aria-label="Assistant conversation"
      >
        {messages.length === 0 && (
          <div className="py-8 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand-strong dark:text-brand">
              <Sparkles size={22} aria-hidden />
            </span>
            <p className="mt-3 font-semibold">Ask anything about cooking</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted">
              The assistant only treats ingredients in your inventory (and confirmed staples) as available.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => send(prompt)}
                  className="rounded-full border border-line bg-surface-2 px-3 py-1.5 text-xs font-medium hover:border-brand hover:text-brand"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message, index) => (
          <div
            key={`${message.role}-${index}`}
            className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                message.role === "user"
                  ? "bg-brand text-white"
                  : "border border-line bg-surface-2 text-ink"
              }`}
            >
              {message.content}
            </div>
          </div>
        ))}

        {sending && (
          <div className="flex justify-start">
            <div className="flex items-center gap-1.5 rounded-2xl border border-line bg-surface-2 px-4 py-3" aria-label="Assistant is typing">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted [animation-delay:120ms]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted [animation-delay:240ms]" />
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-danger/30 bg-danger-soft px-3 py-2.5 text-sm text-danger" role="alert">
          <p>{error}</p>
          {!setupError && (
            <button type="button" className="mt-1 text-xs font-semibold underline" onClick={() => send(messages[messages.length - 1]?.content ?? "")}>
              Retry
            </button>
          )}
          {setupError && (
            <Link href="/settings" className="mt-1 inline-block text-xs font-semibold underline">
              Open settings
            </Link>
          )}
        </div>
      )}

      <form
        className="card flex items-end gap-2 p-2"
        onSubmit={(event) => {
          event.preventDefault();
          send(input);
        }}
      >
        <label className="sr-only" htmlFor="assistant-input">
          Ask the cooking assistant
        </label>
        <textarea
          id="assistant-input"
          className="textarea min-h-[46px] resize-none border-0 bg-transparent focus:shadow-none"
          rows={1}
          value={input}
          maxLength={2500}
          placeholder="Ask about substitutions, timings, portions…"
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              send(input);
            }
          }}
        />
        <button type="submit" className="btn btn-primary btn-sm shrink-0" disabled={sending || !input.trim()}>
          <Send size={15} aria-hidden /> Send
        </button>
      </form>
    </div>
  );
}
