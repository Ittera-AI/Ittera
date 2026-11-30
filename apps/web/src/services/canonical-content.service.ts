import type { components } from "@iterra/shared-types";

import { apiFetch } from "@/lib/api";

type Schemas = components["schemas"];

export type ContentChannel = Schemas["ContentSnapshotV1"]["channel"];
export type CreateContentRequest = Schemas["CreateContentRequest"];
export type AppendContentRevisionRequest = Schemas["AppendContentRevisionRequest"];
export type ContentDetail = Schemas["ContentDetailV1"];
export type ContentList = Schemas["ContentListV1"];
export type ContentRevision = Schemas["ContentRevisionV1"];
export type ContentRevisionList = Schemas["ContentRevisionListV1"];
export type ChannelRendering = Schemas["ChannelRenderingV1"];
export type ContentSnapshot = Schemas["ContentSnapshotV1"];

export type PageRequest = {
  limit?: number;
  offset?: number;
};

type RequestOptions = {
  signal: AbortSignal;
};

function workspaceHeaders(workspaceId: string) {
  return { "X-Workspace-ID": workspaceId };
}

function workspacePath(workspaceId: string) {
  return `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/contents`;
}

function pageQuery(page: PageRequest = {}) {
  const query = new URLSearchParams();
  if (page.limit !== undefined) query.set("limit", String(page.limit));
  if (page.offset !== undefined) query.set("offset", String(page.offset));
  const value = query.toString();
  return value ? `?${value}` : "";
}

function jsonRequest(
  workspaceId: string,
  signal: AbortSignal,
  body?: unknown,
): RequestInit {
  return {
    method: "POST",
    headers: workspaceHeaders(workspaceId),
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  };
}

export const canonicalContentService = {
  list(workspaceId: string, page: PageRequest, { signal }: RequestOptions) {
    return apiFetch<ContentList>(`${workspacePath(workspaceId)}${pageQuery(page)}`, {
      headers: workspaceHeaders(workspaceId),
      signal,
    });
  },

  read(workspaceId: string, contentId: string, { signal }: RequestOptions) {
    return apiFetch<ContentDetail>(
      `${workspacePath(workspaceId)}/${encodeURIComponent(contentId)}`,
      { headers: workspaceHeaders(workspaceId), signal },
    );
  },

  create(workspaceId: string, request: CreateContentRequest, { signal }: RequestOptions) {
    return apiFetch<ContentDetail>(
      workspacePath(workspaceId),
      jsonRequest(workspaceId, signal, request),
    );
  },

  listRevisions(
    workspaceId: string,
    contentId: string,
    page: PageRequest,
    { signal }: RequestOptions,
  ) {
    return apiFetch<ContentRevisionList>(
      `${workspacePath(workspaceId)}/${encodeURIComponent(contentId)}/revisions${pageQuery(page)}`,
      { headers: workspaceHeaders(workspaceId), signal },
    );
  },

  readRevision(
    workspaceId: string,
    contentId: string,
    revisionNumber: number,
    { signal }: RequestOptions,
  ) {
    return apiFetch<ContentRevision>(
      `${workspacePath(workspaceId)}/${encodeURIComponent(contentId)}/revisions/${revisionNumber}`,
      { headers: workspaceHeaders(workspaceId), signal },
    );
  },

  appendRevision(
    workspaceId: string,
    contentId: string,
    request: AppendContentRevisionRequest,
    { signal }: RequestOptions,
  ) {
    return apiFetch<ContentDetail>(
      `${workspacePath(workspaceId)}/${encodeURIComponent(contentId)}/revisions`,
      jsonRequest(workspaceId, signal, request),
    );
  },

  render(
    workspaceId: string,
    contentId: string,
    revisionNumber: number,
    channel: ContentChannel,
    { signal }: RequestOptions,
  ) {
    return apiFetch<ChannelRendering>(
      `${workspacePath(workspaceId)}/${encodeURIComponent(contentId)}/revisions/${revisionNumber}/renderings/${encodeURIComponent(channel)}`,
      jsonRequest(workspaceId, signal),
    );
  },

  snapshot(
    workspaceId: string,
    contentId: string,
    revisionNumber: number,
    channel: ContentChannel,
    { signal }: RequestOptions,
  ) {
    return apiFetch<ContentSnapshot>(
      `${workspacePath(workspaceId)}/${encodeURIComponent(contentId)}/revisions/${revisionNumber}/renderings/${encodeURIComponent(channel)}/snapshot`,
      { headers: workspaceHeaders(workspaceId), signal },
    );
  },
};
