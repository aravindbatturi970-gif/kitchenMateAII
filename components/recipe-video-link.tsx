import { ExternalLink, Play } from "lucide-react";

/**
 * Builds a YouTube search link for a recipe. There is no stored video per
 * recipe, so the link searches YouTube for this recipe name and cuisine and
 * always returns real results.
 */
export function youtubeSearchUrl(name: string, cuisine?: string): string {
  const query = [name, cuisine, "recipe"].filter(Boolean).join(" ");
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
}

export function RecipeVideoLink({ name, cuisine }: { name: string; cuisine?: string }) {
  const url = youtubeSearchUrl(name, cuisine);

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-start gap-3">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-danger/10 text-danger"
            aria-hidden
          >
            <Play size={18} className="ml-0.5 fill-current" />
          </span>
          <div>
            <h2 className="text-base font-semibold">Watch how it is made</h2>
            <p className="mt-0.5 text-xs text-muted">
              Find a cooking video for {name} on YouTube and cook along with the steps above.
            </p>
          </div>
        </div>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-outline btn-sm shrink-0"
        >
          <Play size={15} aria-hidden /> Watch on YouTube
          <ExternalLink size={13} aria-hidden />
        </a>
      </div>
    </section>
  );
}
