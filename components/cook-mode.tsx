"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Pause, Play, RotateCcw, Timer, X } from "lucide-react";

type Step = { step: number; text: string; timer_minutes: number | null };

function formatSeconds(total: number): string {
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function CookMode({
  name,
  slug,
  servings,
  steps,
}: {
  name: string;
  slug: string;
  servings: number;
  steps: Step[];
}) {
  const [index, setIndex] = useState(0);
  const [running, setRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const step = steps[index];
  const timerSeconds = step?.timer_minutes ? Math.round(step.timer_minutes * 60) : 0;

  useEffect(() => {
    setSecondsLeft(timerSeconds);
    setRunning(false);
  }, [index, timerSeconds]);

  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      setSecondsLeft((value) => {
        if (value <= 1) {
          clearInterval(interval);
          setRunning(false);
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [running]);

  const next = useCallback(() => setIndex((value) => Math.min(steps.length - 1, value + 1)), [steps.length]);
  const prev = useCallback(() => setIndex((value) => Math.max(0, value - 1)), []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") next();
      if (event.key === "ArrowLeft") prev();
      if (event.key === " ") {
        event.preventDefault();
        setRunning((value) => !value);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [next, prev]);

  if (!step) return null;
  const done = index === steps.length - 1;
  const alarm = secondsLeft === 0 && timerSeconds > 0;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Cooking mode</p>
          <h1 className="mt-1 text-2xl">{name}</h1>
          <p className="text-xs text-muted">
            {servings} serving{servings === 1 ? "" : "s"} · use arrow keys to move between steps
          </p>
        </div>
        <Link href={`/recipes/${slug}`} className="btn btn-outline btn-sm">
          <X size={15} aria-hidden /> Exit
        </Link>
      </div>

      <div>
        <div className="progress-track" aria-hidden>
          <div className="progress-fill" style={{ width: `${((index + 1) / steps.length) * 100}%` }} />
        </div>
        <p className="mt-1.5 text-xs text-muted" aria-live="polite">
          Step {index + 1} of {steps.length}
        </p>
      </div>

      <section className="card p-6 sm:p-10">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">Step {step.step}</p>
        <p className="mt-4 text-2xl leading-snug sm:text-3xl" style={{ fontFamily: "var(--font-display)" }}>
          {step.text}
        </p>

        {timerSeconds > 0 && (
          <div className="mt-8 rounded-2xl border border-line bg-surface-2 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Timer size={18} className="text-brand" aria-hidden />
                <div>
                  <p className="text-sm font-semibold">Step timer</p>
                  <p className="text-xs text-muted">{step.timer_minutes} minute suggestion</p>
                </div>
              </div>
              <p
                className={`font-mono text-3xl font-semibold tabular-nums ${alarm ? "text-danger" : ""}`}
                role="timer"
                aria-live="off"
              >
                {formatSeconds(secondsLeft)}
              </p>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setRunning((value) => !value)}
                disabled={alarm}
              >
                {running ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />}
                {running ? "Pause" : "Start timer"}
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setRunning(false);
                  setSecondsLeft(timerSeconds);
                }}
              >
                <RotateCcw size={14} aria-hidden /> Reset
              </button>
              {alarm && (
                <span className="badge badge-danger" role="alert">
                  Timer finished
                </span>
              )}
            </div>
          </div>
        )}
      </section>

      <div className="flex items-center justify-between gap-3">
        <button type="button" className="btn btn-outline" onClick={prev} disabled={index === 0}>
          <ArrowLeft size={16} aria-hidden /> Previous
        </button>
        {done ? (
          <Link href={`/recipes/${slug}`} className="btn btn-primary">
            <Check size={16} aria-hidden /> Finish cooking
          </Link>
        ) : (
          <button type="button" className="btn btn-primary" onClick={next}>
            Next step <ArrowRight size={16} aria-hidden />
          </button>
        )}
      </div>

      <nav aria-label="Jump to step" className="flex flex-wrap justify-center gap-1.5">
        {steps.map((item, stepIndex) => (
          <button
            key={item.step}
            type="button"
            onClick={() => setIndex(stepIndex)}
            aria-label={`Go to step ${item.step}`}
            aria-current={stepIndex === index ? "step" : undefined}
            className={`h-8 w-8 rounded-full border text-xs font-semibold ${
              stepIndex === index
                ? "border-brand bg-brand text-white"
                : stepIndex < index
                  ? "border-brand/40 bg-brand-soft text-brand-strong"
                  : "border-line bg-card text-muted"
            }`}
          >
            {item.step}
          </button>
        ))}
      </nav>
    </div>
  );
}
