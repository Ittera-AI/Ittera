"use client";

import type { ApiError } from "@/lib/api";
import type { ChannelRendering, ContentChannel } from "@/services/canonical-content.service";

function channelName(channel: ContentChannel) {
  return channel === "x" ? "X" : "LinkedIn";
}

function errorCopy(channel: ContentChannel, error: ApiError) {
  if (error.code === "channel_limit_exceeded") {
    const actual = typeof error.data?.actual === "number" ? error.data.actual : 0;
    const limit = typeof error.data?.limit === "number" ? error.data.limit : channel === "x" ? 280 : 3_000;
    return `${channelName(channel)} preview is ${actual.toLocaleString()} characters; the limit is ${limit.toLocaleString()}. Create a shorter revision to preview it on ${channelName(channel)}.`;
  }
  if (error.status === 0) return "The API could not be reached. Check your connection and retry.";
  if (error.status === 403) return `You don’t have permission to load the ${channelName(channel)} preview.`;
  if (error.status === 404) return `The ${channelName(channel)} preview could not be found for this revision.`;
  return `${channelName(channel)} preview could not be loaded. Retry.`;
}

export function ChannelPreview({
  channel,
  rendering,
  error,
  loading,
  creationForbidden = false,
  onRetry,
}: {
  channel: ContentChannel;
  rendering: ChannelRendering | null;
  error: ApiError | null;
  loading: boolean;
  creationForbidden?: boolean;
  onRetry: () => void;
}) {
  const name = channelName(channel);
  return (
    <article aria-labelledby={`${channel}-preview-heading`} className="min-w-0 rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Exact rendering</p>
          <h3 id={`${channel}-preview-heading`} className="mt-1 text-base font-semibold text-foreground">{name} preview</h3>
        </div>
        {rendering ? (
          <span className="rounded-full border border-border bg-muted px-2.5 py-1 text-xs font-medium tabular-nums text-muted-foreground">
            {rendering.character_count.toLocaleString()} / {channel === "x" ? "280" : "3,000"}
          </span>
        ) : null}
      </div>

      {loading ? <p className="mt-5 text-sm text-muted-foreground" role="status">Loading {name} preview…</p> : null}
      {!loading && creationForbidden ? (
        <p className="mt-5 text-sm text-muted-foreground">
          Preview unavailable. You can view this revision, but creating channel previews requires edit permission.
        </p>
      ) : null}
      {!loading && !creationForbidden && rendering ? (
        <div className="mt-4 max-h-72 overflow-auto rounded-xl border border-border bg-background p-4">
          <p className="whitespace-pre-wrap break-words text-sm leading-6 text-foreground">{rendering.rendered_text}</p>
        </div>
      ) : null}
      {!loading && !creationForbidden && error ? (
        <div className="mt-4 rounded-xl border border-destructive/30 bg-destructive/5 p-4" role="alert">
          <p className="text-sm leading-6 text-destructive">{errorCopy(channel, error)}</p>
          {error.code !== "channel_limit_exceeded" ? (
            <button type="button" onClick={onRetry} className="mt-3 min-h-11 rounded-lg border border-border bg-background px-4 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
              Retry {name} preview
            </button>
          ) : null}
        </div>
      ) : null}
      {!loading && !creationForbidden && !rendering && !error ? <p className="mt-5 text-sm text-muted-foreground">Select a revision to load this preview.</p> : null}
    </article>
  );
}
