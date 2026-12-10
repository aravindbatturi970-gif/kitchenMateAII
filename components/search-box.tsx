"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

type Suggestion = { type: string; label: string; sublabel: string; href: string };

export function SearchBox({ initialQuery = "" }: { initialQuery?: string }) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setOpen(false);
      return;
    }
    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      try {
        const response = await fetch(`/api/search/suggest?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (!response.ok) return;
        const data = (await response.json()) as { suggestions?: Suggestion[] };
        setSuggestions(data.suggestions ?? []);
        setOpen(true);
      } catch {
        /* aborted or offline */
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  return (
    <div className="relative">
      <form
        role="search"
        action="/search"
        method="get"
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = query.trim();
          if (trimmed) router.push(`/search?q=${encodeURIComponent(trimmed)}`);
        }}
      >
        <label className="sr-only" htmlFor="global-search">
          Search recipes, ingredients and cuisines
        </label>
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        <input
          id="global-search"
          className="input pl-9"
          placeholder="Search recipes, ingredients, cuisines…"
          value={query}
          autoComplete="off"
          onChange={(event) => setQuery(event.target.value)}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          aria-expanded={open}
          aria-controls="search-suggestions"
        />
      </form>

      {open && (
        <div id="search-suggestions" className="card absolute z-30 mt-1.5 w-full overflow-hidden p-1">
          {loading && <p className="px-3 py-2 text-xs text-muted">Searching…</p>}
          {!loading && suggestions.length === 0 && (
            <p className="px-3 py-2 text-xs text-muted">No suggestions. Press Enter to search anyway.</p>
          )}
          <ul>
            {suggestions.map((suggestion) => (
              <li key={`${suggestion.type}-${suggestion.label}`}>
                <button
                  type="button"
                  className="menu-item"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    setOpen(false);
                    router.push(suggestion.href);
                  }}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{suggestion.label}</span>
                    <span className="block truncate text-xs text-muted">{suggestion.sublabel}</span>
                  </span>
                  <span className="badge badge-neutral">{suggestion.type}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
