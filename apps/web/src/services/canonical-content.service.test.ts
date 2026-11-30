import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  APPEND_CONTENT_REVISION_REQUEST_FIXTURE,
  CREATE_CONTENT_REQUEST_FIXTURE,
} from "@/test/fixtures/shared-contracts";

const apiFetchMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", () => ({ apiFetch: apiFetchMock }));

import { canonicalContentService } from "@/services/canonical-content.service";

beforeEach(() => {
  apiFetchMock.mockReset();
  apiFetchMock.mockResolvedValue({});
});

describe("canonicalContentService", () => {
  it("sends generated create/list/read contracts with encoded IDs and matching workspace headers", async () => {
    const signal = new AbortController().signal;

    await canonicalContentService.list("workspace/a", { limit: 25, offset: 50 }, { signal });
    await canonicalContentService.read("workspace/a", "content/one", { signal });
    await canonicalContentService.create("workspace/a", CREATE_CONTENT_REQUEST_FIXTURE, { signal });

    expect(apiFetchMock).toHaveBeenNthCalledWith(
      1,
      "/api/v1/workspaces/workspace%2Fa/contents?limit=25&offset=50",
      expect.objectContaining({
        headers: { "X-Workspace-ID": "workspace/a" },
        signal,
      }),
    );
    expect(apiFetchMock).toHaveBeenNthCalledWith(
      2,
      "/api/v1/workspaces/workspace%2Fa/contents/content%2Fone",
      expect.objectContaining({ headers: { "X-Workspace-ID": "workspace/a" }, signal }),
    );
    expect(apiFetchMock).toHaveBeenNthCalledWith(
      3,
      "/api/v1/workspaces/workspace%2Fa/contents",
      expect.objectContaining({
        method: "POST",
        headers: { "X-Workspace-ID": "workspace/a" },
        body: JSON.stringify(CREATE_CONTENT_REQUEST_FIXTURE),
        signal,
      }),
    );
  });

  it("implements revision, rendering, and snapshot endpoints without dropping abort signals", async () => {
    const signal = new AbortController().signal;

    await canonicalContentService.listRevisions("workspace-a", "content-a", { limit: 10, offset: 2 }, { signal });
    await canonicalContentService.readRevision("workspace-a", "content-a", 3, { signal });
    await canonicalContentService.appendRevision(
      "workspace-a",
      "content-a",
      APPEND_CONTENT_REVISION_REQUEST_FIXTURE,
      { signal },
    );
    await canonicalContentService.render("workspace-a", "content-a", 3, "linkedin", { signal });
    await canonicalContentService.snapshot("workspace-a", "content-a", 3, "linkedin", { signal });

    const base = "/api/v1/workspaces/workspace-a/contents/content-a/revisions";
    expect(apiFetchMock).toHaveBeenNthCalledWith(
      1,
      `${base}?limit=10&offset=2`,
      expect.objectContaining({ signal, headers: { "X-Workspace-ID": "workspace-a" } }),
    );
    expect(apiFetchMock).toHaveBeenNthCalledWith(
      2,
      `${base}/3`,
      expect.objectContaining({ signal }),
    );
    expect(apiFetchMock).toHaveBeenNthCalledWith(
      3,
      base,
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(APPEND_CONTENT_REVISION_REQUEST_FIXTURE),
        signal,
      }),
    );
    expect(apiFetchMock).toHaveBeenNthCalledWith(
      4,
      `${base}/3/renderings/linkedin`,
      expect.objectContaining({ method: "POST", signal }),
    );
    expect(apiFetchMock).toHaveBeenNthCalledWith(
      5,
      `${base}/3/renderings/linkedin/snapshot`,
      expect.objectContaining({ signal }),
    );
  });
});
