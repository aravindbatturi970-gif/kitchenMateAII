"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, ImagePlus, RotateCcw } from "lucide-react";
import { bulkAddIngredientsAction } from "@/app/actions/inventory";
import { BulkReview, type ReviewRow } from "@/components/bulk-review";
import type { ActionState } from "@/lib/action-utils";

// Vercel limits a serverless request body to 4.5 MB. A base64 image is about
// 4/3 of the file size, so keep the photo at 3 MB or less.
const MAX_BYTES = 3 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

export function ScanEntry({
  categories,
  aiConfigured,
  onSaved,
}: {
  categories: Array<{ slug: string; name: string }>;
  aiConfigured: boolean;
  onSaved: () => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [state, setState] = useState<ActionState>(null);

  async function handleFile(file: File | null | undefined) {
    setMessage(null);
    setRows([]);
    setState(null);
    if (!file) return;
    if (!ALLOWED.includes(file.type)) {
      setMessage("Unsupported file type. Use a JPG, PNG or WebP photo.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setMessage("That photo is larger than 3 MB. Take a smaller photo or reduce its size.");
      return;
    }

    const dataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
    if (!dataUrl) {
      setMessage("Could not read that image. Try a different photo.");
      return;
    }
    setPreview(dataUrl);

    if (!aiConfigured) {
      setMessage(
        "Photo recognition needs an AI key. An administrator can set OPENAI_API_KEY on the server, then retry. You can still add these ingredients manually.",
      );
      return;
    }

    setScanning(true);
    try {
      const response = await fetch("/api/ai/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: dataUrl }),
      });
      const data = (await response.json()) as {
        ingredients?: Array<{ name: string; canonical: string; category: string; confidence: number; matched: boolean }>;
        error?: string;
      };
      if (!response.ok) {
        setMessage(data.error ?? "Ingredient scanning failed. Try again in a moment.");
        return;
      }
      if (!data.ingredients || data.ingredients.length === 0) {
        setMessage("No ingredients were clearly visible. Try a brighter, closer photo.");
        return;
      }
      setRows(
        data.ingredients.map((item, index) => ({
          key: `${Date.now()}-${index}`,
          name: item.name,
          quantity: 1,
          unit: "piece",
          category: categories.some((category) => category.slug === item.category) ? item.category : "other",
          matched: item.matched,
        })),
      );
    } catch {
      setMessage("Network problem while scanning. Check your connection and try again.");
    } finally {
      setScanning(false);
    }
  }

  async function confirm() {
    setSaving(true);
    setState(null);
    const formData = new FormData();
    formData.set(
      "items",
      JSON.stringify(
        rows.map((row) => ({ name: row.name, quantity: row.quantity, unit: row.unit, category: row.category })),
      ),
    );
    try {
      const result = await bulkAddIngredientsAction(null, formData);
      setState(result);
      if (result?.ok) {
        router.refresh();
        setTimeout(onSaved, 700);
      }
    } catch {
      setState({ ok: false, message: "Could not save the ingredients. Please try again." });
    } finally {
      setSaving(false);
    }
  }

  function reset() {
    setPreview(null);
    setRows([]);
    setMessage(null);
    setState(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-dashed border-line bg-surface-2 p-4">
        {preview ? (
          <div className="space-y-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="Selected kitchen photo for ingredient scanning" className="max-h-64 w-full rounded-xl object-cover" />
            <button type="button" className="btn btn-outline btn-sm" onClick={reset}>
              <RotateCcw size={14} aria-hidden /> Choose another photo
            </button>
          </div>
        ) : (
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand-strong dark:text-brand">
              <Camera size={22} aria-hidden />
            </div>
            <p className="mt-3 text-sm font-semibold">Photograph your ingredients</p>
            <p className="mt-1 text-xs text-muted">
              JPG, PNG or WebP up to 3 MB. Use good light and keep ingredients visible.
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => inputRef.current?.click()}>
                <ImagePlus size={15} aria-hidden /> Choose or capture photo
              </button>
            </div>
          </div>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          className="sr-only"
          aria-label="Upload or capture a kitchen photo"
          onChange={(event) => handleFile(event.target.files?.[0])}
        />
      </div>

      {scanning && (
        <div className="space-y-2" aria-live="polite">
          <p className="text-sm text-muted">Analysing your photo…</p>
          <div className="skeleton h-4 w-2/3" />
          <div className="skeleton h-4 w-1/2" />
        </div>
      )}

      {message && (
        <p className="rounded-xl border border-warn/30 bg-warn-soft px-3 py-2 text-sm text-warn" role="status">
          {message}
        </p>
      )}

      {rows.length > 0 && (
        <BulkReview
          rows={rows}
          onChange={setRows}
          onConfirm={confirm}
          state={state}
          pending={saving}
          categories={categories}
        />
      )}
    </div>
  );
}
