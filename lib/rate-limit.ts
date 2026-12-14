import { one, run } from "@/lib/db";

type Result = { ok: boolean; retryAfter: number };

// Fallback store. It is used only when the database call fails, so a database
// problem never blocks login or sign-up. It counts per process, not per host.
type Bucket = { hits: number[] };
const buckets = new Map<string, Bucket>();

function memoryLimit(key: string, limit: number, windowMs: number): Result {
  const now = Date.now();
  const bucket = buckets.get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((timestamp) => now - timestamp < windowMs);
  if (bucket.hits.length >= limit) {
    const oldest = bucket.hits[0] ?? now;
    return { ok: false, retryAfter: Math.ceil((windowMs - (now - oldest)) / 1000) };
  }
  bucket.hits.push(now);
  buckets.set(key, bucket);
  if (buckets.size > 5000) {
    for (const [bucketKey, value] of buckets) {
      if (value.hits.length === 0 || now - value.hits[value.hits.length - 1] > windowMs) {
        buckets.delete(bucketKey);
      }
    }
  }
  return { ok: true, retryAfter: 0 };
}

/**
 * Count one request for `key` and say if it is allowed.
 *
 * The count lives in the database, so every server instance shares the same
 * limit. Fixed windows keep the query to one statement.
 */
export async function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<Result> {
  const now = Date.now();
  const windowStart = Math.floor(now / windowMs) * windowMs;

  try {
    const row = await one<{ count: number }>(
      `INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1)
       ON CONFLICT(key, window_start) DO UPDATE SET count = count + 1
       RETURNING count`,
      [key, windowStart],
    );

    // Drop old windows now and then so the table stays small.
    if (Math.random() < 0.02) {
      await run("DELETE FROM rate_limits WHERE window_start < ?", [
        windowStart - windowMs * 2,
      ]).catch(() => undefined);
    }

    const count = Number(row?.count ?? 1);
    if (count > limit) {
      return {
        ok: false,
        retryAfter: Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000)),
      };
    }
    return { ok: true, retryAfter: 0 };
  } catch {
    return memoryLimit(key, limit, windowMs);
  }
}

export function clientKey(request: Request, scope: string): string {
  const forwarded = request.headers.get("x-forwarded-for") ?? "";
  const ip = forwarded.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
  return `${scope}:${ip}`;
}
