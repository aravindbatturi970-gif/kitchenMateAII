"use client";

import { useEffect, useState, useTransition } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { setThemeAction } from "@/app/actions/auth";

type Theme = "light" | "dark" | "system";
const OPTIONS: Array<{ value: Theme; label: string; Icon: typeof Sun }> = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
];

function applyTheme(theme: Theme) {
  const dark =
    theme === "dark" ||
    (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function ThemeToggle({ compact = false, initial }: { compact?: boolean; initial?: string }) {
  const [theme, setTheme] = useState<Theme>("system");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const stored = (localStorage.getItem("km-theme") as Theme | null) ?? (initial as Theme | null) ?? "system";
    setTheme(stored);
  }, [initial]);

  function choose(next: Theme) {
    setTheme(next);
    localStorage.setItem("km-theme", next);
    applyTheme(next);
    startTransition(async () => {
      await setThemeAction(next);
    });
  }

  if (compact) {
    const current = OPTIONS.find((option) => option.value === theme) ?? OPTIONS[2];
    const next = theme === "dark" ? "light" : "dark";
    const Icon = current.Icon;
    return (
      <button
        type="button"
        className="btn btn-icon btn-outline"
        aria-label={`Switch to ${next} theme`}
        title={`Theme: ${current.label}`}
        disabled={pending}
        onClick={() => choose(next)}
      >
        <Icon size={16} aria-hidden />
      </button>
    );
  }

  return (
    <div
      className="inline-flex items-center gap-1 rounded-full border border-line bg-card p-1"
      role="group"
      aria-label="Theme preference"
    >
      {OPTIONS.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          onClick={() => choose(value)}
          aria-pressed={theme === value}
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
            theme === value ? "bg-brand-soft text-brand-strong dark:text-brand" : "text-muted hover:text-ink"
          }`}
        >
          <Icon size={13} aria-hidden />
          <span className="hidden sm:inline">{label}</span>
          <span className="sr-only sm:hidden">{label}</span>
        </button>
      ))}
    </div>
  );
}
