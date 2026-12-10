"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Mic, Square } from "lucide-react";
import { bulkAddIngredientsAction } from "@/app/actions/inventory";
import { BulkReview, type ReviewRow } from "@/components/bulk-review";
import type { ActionState } from "@/lib/action-utils";

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};

export function VoiceEntry({
  categories,
  language = "en-IN",
  onSaved,
}: {
  categories: Array<{ slug: string; name: string }>;
  language?: string;
  onSaved: () => void;
}) {
  const router = useRouter();
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const [supported, setSupported] = useState(true);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [state, setState] = useState<ActionState>(null);
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      setSupported(false);
      return;
    }
    const recognition = new Ctor();
    recognition.lang = language;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      let text = "";
      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result[0]) text += `${result[0].transcript} `;
      }
      setTranscript(text.trim());
    };
    recognition.onerror = (event) => {
      setListening(false);
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setMessage("Microphone permission was denied. Allow microphone access in your browser, or type the ingredients below.");
      } else if (event.error === "no-speech") {
        setMessage("I did not hear anything. Try again, or type the ingredients.");
      } else {
        setMessage("Voice capture stopped unexpectedly. You can type the ingredients instead.");
      }
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    return () => {
      try {
        recognition.stop();
      } catch {
        /* ignore */
      }
    };
  }, [language]);

  function start() {
    setMessage(null);
    try {
      recognitionRef.current?.start();
      setListening(true);
    } catch {
      setMessage("Could not start the microphone. It may already be in use by another tab.");
    }
  }

  function stop() {
    try {
      recognitionRef.current?.stop();
    } catch {
      /* ignore */
    }
    setListening(false);
  }

  async function extract() {
    if (transcript.trim().length < 3) {
      setMessage("Say or type at least one ingredient, for example: two onions, four tomatoes, one kilogram rice.");
      return;
    }
    setExtracting(true);
    setMessage(null);
    setState(null);
    try {
      const response = await fetch("/api/ai/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript }),
      });
      const data = (await response.json()) as {
        items?: Array<{ name: string; canonical: string; quantity: number; unit: string; category: string; matched: boolean }>;
        error?: string;
      };
      if (!response.ok) {
        setMessage(data.error ?? "Could not extract ingredients. Try rephrasing.");
        return;
      }
      setRows(
        (data.items ?? []).map((item, index) => ({
          key: `${Date.now()}-${index}`,
          name: item.name,
          quantity: item.quantity,
          unit: item.unit,
          category: item.category,
          matched: item.matched,
        })),
      );
    } catch {
      setMessage("Network problem while extracting ingredients. Check your connection and try again.");
    } finally {
      setExtracting(false);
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

  return (
    <div className="space-y-4">
      {!supported && (
        <p className="rounded-xl border border-warn/30 bg-warn-soft px-3 py-2 text-sm text-warn">
          This browser does not support speech recognition. Type your ingredients below — extraction works the
          same way.
        </p>
      )}

      <div className="rounded-2xl border border-line bg-surface-2 p-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={listening ? stop : start}
            disabled={!supported}
            className={`btn ${listening ? "btn-danger" : "btn-primary"}`}
          >
            {listening ? <Square size={15} aria-hidden /> : <Mic size={15} aria-hidden />}
            {listening ? "Stop recording" : "Start recording"}
          </button>
          <p className="text-xs text-muted" aria-live="polite">
            {listening ? "Listening… speak naturally." : supported ? "Example: I have two onions, four tomatoes and one kilogram rice." : "Microphone unavailable."}
          </p>
        </div>

        <div className="mt-3">
          <label className="label" htmlFor="voice-transcript">
            Recognised text (editable)
          </label>
          <textarea
            id="voice-transcript"
            className="textarea"
            rows={3}
            value={transcript}
            onChange={(event) => setTranscript(event.target.value)}
            placeholder="Your speech appears here. You can also type."
          />
        </div>

        {message && (
          <p className="mt-2 rounded-lg bg-warn-soft px-3 py-2 text-xs text-warn" role="status">
            {message}
          </p>
        )}

        <button type="button" className="btn btn-outline mt-3" onClick={extract} disabled={extracting}>
          {extracting ? "Extracting…" : "Extract ingredients"}
        </button>
      </div>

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
