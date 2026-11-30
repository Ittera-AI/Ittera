import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  CHANNEL_LIMIT_ERROR_FIXTURE,
  CONTENT_B_DETAIL_FIXTURE,
  CONTENT_B_LIST_FIXTURE,
  CONTENT_B_REVISION_LIST_FIXTURE,
  CONTENT_DETAIL_FIXTURE,
  CONTENT_LIST_FIXTURE,
  CONTENT_REVISION_LIST_FIXTURE,
  CONTENT_REVISION_ONE_FIXTURE,
  LINKEDIN_RENDERING_FIXTURE,
  REVISION_CONFLICT_FIXTURE,
  X_RENDERING_FIXTURE,
} from "@/test/fixtures/shared-contracts";

const service = vi.hoisted(() => ({
  list: vi.fn(),
  read: vi.fn(),
  create: vi.fn(),
  listRevisions: vi.fn(),
  readRevision: vi.fn(),
  appendRevision: vi.fn(),
  render: vi.fn(),
  snapshot: vi.fn(),
}));

vi.mock("@/services/canonical-content.service", () => ({
  canonicalContentService: service,
}));

import { ApiError } from "@/lib/api";
import {
  contentPartitionKey,
  useContentStore,
  type ContentPartitionDescriptor,
} from "@/stores/content.store";

function descriptor(
  workspaceId: string,
  principalId = "principal-a",
  principalGeneration = 1,
): ContentPartitionDescriptor {
  return { principalId, principalGeneration, workspaceId, requestGeneration: 1 };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

const CONTENT_B_REVISION = {
  ...CONTENT_B_DETAIL_FIXTURE.revision,
  workspace_id: "workspace-a",
};
const CONTENT_B_DETAIL = {
  ...CONTENT_B_DETAIL_FIXTURE,
  content: { ...CONTENT_B_DETAIL_FIXTURE.content, workspace_id: "workspace-a" },
  revision: CONTENT_B_REVISION,
};
const CONTENT_B_HISTORY = {
  ...CONTENT_B_REVISION_LIST_FIXTURE,
  items: [CONTENT_B_REVISION],
};
const REVISION_TWO_DETAIL = {
  ...CONTENT_DETAIL_FIXTURE,
  content: {
    ...CONTENT_DETAIL_FIXTURE.content,
    current_revision_number: 2,
    updated_at: "2026-11-30T04:00:00Z",
  },
  revision: {
    ...CONTENT_REVISION_ONE_FIXTURE,
    id: "revision-a-2",
    revision_number: 2,
    base_revision_number: 1,
    body: "Revision two",
    body_character_count: 12,
    created_at: "2026-11-30T04:00:00Z",
  },
};
const CREATED_DETAIL = {
  ...CONTENT_DETAIL_FIXTURE,
  content: {
    ...CONTENT_DETAIL_FIXTURE.content,
    id: "content-created",
    current_revision_id: "revision-created-1",
  },
  revision: {
    ...CONTENT_REVISION_ONE_FIXTURE,
    id: "revision-created-1",
    content_id: "content-created",
    body: "Created while viewing B",
    body_character_count: 23,
  },
};

beforeEach(() => {
  useContentStore.getState().clearAuth();
  for (const mock of Object.values(service)) mock.mockReset();
  service.list.mockResolvedValue(CONTENT_LIST_FIXTURE);
  service.read.mockResolvedValue(CONTENT_DETAIL_FIXTURE);
  service.create.mockResolvedValue(CONTENT_DETAIL_FIXTURE);
  service.listRevisions.mockResolvedValue(CONTENT_REVISION_LIST_FIXTURE);
  service.readRevision.mockResolvedValue(CONTENT_REVISION_ONE_FIXTURE);
  service.appendRevision.mockResolvedValue(CONTENT_DETAIL_FIXTURE);
  service.render.mockResolvedValue(LINKEDIN_RENDERING_FIXTURE);
});

describe("canonical Content store", () => {
  it("paginates and reuses only the matching completed principal/workspace partition", async () => {
    const workspaceA = descriptor("workspace-a");
    const keyA = useContentStore.getState().activatePartition(workspaceA);

    await useContentStore.getState().loadContents();
    service.list.mockResolvedValueOnce({
      ...CONTENT_LIST_FIXTURE,
      items: [{ ...CONTENT_LIST_FIXTURE.items[0], id: "content-a-2" }],
      total: 2,
      offset: 1,
    });
    await useContentStore.getState().loadContents({ append: true, limit: 1 });

    expect(useContentStore.getState().partitions[keyA].summaries).toHaveLength(2);
    expect(service.list).toHaveBeenLastCalledWith(
      "workspace-a",
      { limit: 1, offset: 1 },
      { signal: expect.any(AbortSignal) },
    );

    useContentStore.getState().activatePartition(descriptor("workspace-b"));
    useContentStore.getState().activatePartition(workspaceA);
    expect(useContentStore.getState().partitions[keyA].summaries).toHaveLength(2);
    expect(useContentStore.getState().partitions[keyA].listLoading).toBe(false);
  });

  it("rejects a late workspace-A response after workspace B is active", async () => {
    const lateA = deferred<typeof CONTENT_LIST_FIXTURE>();
    service.list.mockReturnValueOnce(lateA.promise).mockResolvedValueOnce(CONTENT_B_LIST_FIXTURE);

    const keyA = useContentStore.getState().activatePartition(descriptor("workspace-a"));
    const requestA = useContentStore.getState().loadContents();
    const keyB = useContentStore.getState().activatePartition(descriptor("workspace-b"));
    await useContentStore.getState().loadContents();

    lateA.resolve(CONTENT_LIST_FIXTURE);
    await requestA;

    expect(useContentStore.getState().activePartitionKey).toBe(keyB);
    expect(useContentStore.getState().partitions[keyB].summaries[0].workspace_id).toBe("workspace-b");
    expect(useContentStore.getState().partitions[keyA].summaries).toEqual([]);
  });

  it("rejects prior-principal responses and clears every partition on auth reset", async () => {
    const latePrincipal = deferred<typeof CONTENT_LIST_FIXTURE>();
    service.list.mockReturnValueOnce(latePrincipal.promise);
    useContentStore.getState().activatePartition(descriptor("workspace-a", "principal-a", 1));
    const request = useContentStore.getState().loadContents();

    useContentStore.getState().clearAuth();
    const keyB = useContentStore
      .getState()
      .activatePartition(descriptor("workspace-a", "principal-b", 2));
    latePrincipal.resolve(CONTENT_LIST_FIXTURE);
    await request;

    expect(Object.keys(useContentStore.getState().partitions)).toEqual([keyB]);
    expect(useContentStore.getState().partitions[keyB].summaries).toEqual([]);

    useContentStore.getState().clearAuth();
    expect(useContentStore.getState().partitions).toEqual({});
    expect(useContentStore.getState().activePartitionKey).toBeNull();
  });

  it("clears A history while B detail resolves before deferred B history", async () => {
    const historyB = deferred<typeof CONTENT_B_HISTORY>();
    service.read
      .mockResolvedValueOnce(CONTENT_DETAIL_FIXTURE)
      .mockResolvedValueOnce(CONTENT_B_DETAIL);
    service.listRevisions
      .mockResolvedValueOnce(CONTENT_REVISION_LIST_FIXTURE)
      .mockReturnValueOnce(historyB.promise);
    const key = useContentStore.getState().activatePartition(descriptor("workspace-a"));

    await useContentStore.getState().loadContent("content-a", 1);

    const detailB = useContentStore.getState().loadContent("content-b", 1);
    await vi.waitFor(() => {
      expect(useContentStore.getState().partitions[key].selectedContent?.content.id).toBe("content-b");
    });

    const pending = useContentStore.getState().partitions[key];
    expect(pending.selectedContent?.content.id).toBe("content-b");
    expect(pending.selectedRevision?.content_id).toBe("content-b");
    expect(pending.revisions).toEqual([]);
    const staleSelection = useContentStore.getState().loadRevision("content-a", 1);
    await staleSelection;
    expect(service.readRevision).not.toHaveBeenCalled();

    historyB.resolve(CONTENT_B_HISTORY);
    await detailB;
    const settled = useContentStore.getState().partitions[key];
    expect(settled.revisions.map((revision) => revision.content_id)).toEqual(["content-b"]);
  });

  it("rejects abort-ignoring A revision and preview responses after B is selected", async () => {
    const lateRevisionA = deferred<typeof CONTENT_REVISION_ONE_FIXTURE>();
    const lateRenderingA = deferred<typeof X_RENDERING_FIXTURE>();
    service.read.mockResolvedValueOnce(CONTENT_DETAIL_FIXTURE).mockResolvedValueOnce(CONTENT_B_DETAIL);
    service.readRevision.mockReturnValueOnce(lateRevisionA.promise);
    service.listRevisions.mockResolvedValue(CONTENT_B_HISTORY);
    service.render
      .mockResolvedValueOnce(X_RENDERING_FIXTURE)
      .mockResolvedValueOnce(LINKEDIN_RENDERING_FIXTURE)
      .mockImplementation(
        async (_workspaceId: string, contentId: string, _revision: number, channel: string) => {
          if (contentId === "content-a") return lateRenderingA.promise;
          return {
            ...(channel === "x" ? X_RENDERING_FIXTURE : LINKEDIN_RENDERING_FIXTURE),
            id: `rendering-b-${channel}`,
            content_id: "content-b",
            workspace_id: "workspace-a",
            revision_number: 1,
            channel,
          };
        },
      );
    const key = useContentStore.getState().activatePartition(descriptor("workspace-a"));
    await useContentStore.getState().loadContent("content-a", 1);

    const revisionA = useContentStore.getState().loadRevision("content-a", 2);
    const renderingsA = useContentStore.getState().loadRenderings("content-a", 2);
    await useContentStore.getState().loadContent("content-b", 1);

    lateRevisionA.resolve({
      ...CONTENT_REVISION_ONE_FIXTURE,
      id: "revision-a-2",
      revision_number: 2,
    });
    lateRenderingA.resolve({
      ...X_RENDERING_FIXTURE,
      revision_number: 2,
    });
    await Promise.all([revisionA, renderingsA]);

    const partition = useContentStore.getState().partitions[key];
    expect(partition.selectedContent?.content.id).toBe("content-b");
    expect(partition.selectedRevision?.content_id).toBe("content-b");
    expect(
      Object.values(partition.renderings)
        .filter(Boolean)
        .every((rendering) => rendering?.content_id === "content-b"),
    ).toBe(true);
  });

  it("uses current detail N+1 when the selected list summary is stale at N", async () => {
    service.read.mockResolvedValue(REVISION_TWO_DETAIL);
    service.listRevisions.mockResolvedValue({
      ...CONTENT_REVISION_LIST_FIXTURE,
      items: [REVISION_TWO_DETAIL.revision, CONTENT_REVISION_ONE_FIXTURE],
      total: 2,
    });
    service.render.mockImplementation(
      async (_workspaceId: string, contentId: string, revisionNumber: number, channel: string) => ({
        ...(channel === "x" ? X_RENDERING_FIXTURE : LINKEDIN_RENDERING_FIXTURE),
        content_id: contentId,
        revision_number: revisionNumber,
        channel,
      }),
    );
    const key = useContentStore.getState().activatePartition(descriptor("workspace-a"));
    await useContentStore.getState().loadContents();

    await useContentStore.getState().loadContent("content-a", 1);

    const partition = useContentStore.getState().partitions[key];
    expect(partition.summaries[0].current_revision_number).toBe(1);
    expect(partition.selectedContent?.content.current_revision_number).toBe(2);
    expect(partition.selectedRevisionNumber).toBe(2);
    expect(partition.selectedRevision?.revision_number).toBe(2);
    expect(partition.detailLoading).toBe(false);
    expect(partition.detailError).toBeNull();
    expect(service.listRevisions).toHaveBeenCalledWith(
      "workspace-a",
      "content-a",
      { limit: 50, offset: 0 },
      { signal: expect.any(AbortSignal) },
    );
    expect(service.render).toHaveBeenCalledWith(
      "workspace-a",
      "content-a",
      2,
      expect.any(String),
      { signal: expect.any(AbortSignal) },
    );
    expect(service.readRevision).not.toHaveBeenCalled();
  });

  it("settles deferred create success after selection changes and merges by identity", async () => {
    const pendingCreate = deferred<typeof CREATED_DETAIL>();
    service.create.mockReturnValueOnce(pendingCreate.promise);
    service.read.mockImplementation(async (_workspaceId: string, contentId: string) =>
      contentId === "content-b" ? CONTENT_B_DETAIL : CONTENT_DETAIL_FIXTURE,
    );
    service.listRevisions.mockImplementation(async (_workspaceId: string, contentId: string) =>
      contentId === "content-b" ? CONTENT_B_HISTORY : CONTENT_REVISION_LIST_FIXTURE,
    );
    service.render.mockImplementation(
      async (_workspaceId: string, contentId: string, revisionNumber: number, channel: string) => ({
        ...(channel === "x" ? X_RENDERING_FIXTURE : LINKEDIN_RENDERING_FIXTURE),
        content_id: contentId,
        revision_number: revisionNumber,
        channel,
      }),
    );
    const key = useContentStore.getState().activatePartition(descriptor("workspace-a"));
    await useContentStore.getState().loadContents();
    const request = useContentStore.getState().createContent("Created while viewing A");
    await useContentStore.getState().loadContent("content-b", 1);

    pendingCreate.resolve(CREATED_DETAIL);
    await request;

    const partition = useContentStore.getState().partitions[key];
    expect(partition.creating).toBe(false);
    expect(partition.createError).toBeNull();
    expect(partition.summaries.find((item) => item.id === "content-created")?.current_body_excerpt)
      .toBe("Created while viewing B");
    expect(partition.selectedContent?.content.id).toBe("content-b");
    expect(partition.selectedRevision?.content_id).toBe("content-b");
  });

  it("settles deferred create error after selection changes", async () => {
    const pendingCreate = deferred<typeof CREATED_DETAIL>();
    service.create.mockReturnValueOnce(pendingCreate.promise);
    service.read.mockResolvedValue(CONTENT_B_DETAIL);
    service.listRevisions.mockResolvedValue(CONTENT_B_HISTORY);
    service.render.mockImplementation(
      async (_workspaceId: string, contentId: string, revisionNumber: number, channel: string) => ({
        ...(channel === "x" ? X_RENDERING_FIXTURE : LINKEDIN_RENDERING_FIXTURE),
        content_id: contentId,
        revision_number: revisionNumber,
        channel,
      }),
    );
    const key = useContentStore.getState().activatePartition(descriptor("workspace-a"));
    const request = useContentStore.getState().createContent("Pending create");
    await useContentStore.getState().loadContent("content-b", 1);

    pendingCreate.reject(new ApiError("Create failed", 500));
    await request;

    const partition = useContentStore.getState().partitions[key];
    expect(partition.creating).toBe(false);
    expect(partition.createError?.status).toBe(500);
    expect(partition.selectedContent?.content.id).toBe("content-b");
  });

  it("settles deferred revise success after selection changes without replacing the new view", async () => {
    const pendingRevision = deferred<typeof REVISION_TWO_DETAIL>();
    service.appendRevision.mockReturnValueOnce(pendingRevision.promise);
    service.read.mockImplementation(async (_workspaceId: string, contentId: string) =>
      contentId === "content-b" ? CONTENT_B_DETAIL : CONTENT_DETAIL_FIXTURE,
    );
    service.listRevisions.mockImplementation(async (_workspaceId: string, contentId: string) =>
      contentId === "content-b" ? CONTENT_B_HISTORY : CONTENT_REVISION_LIST_FIXTURE,
    );
    service.render.mockImplementation(
      async (_workspaceId: string, contentId: string, revisionNumber: number, channel: string) => ({
        ...(channel === "x" ? X_RENDERING_FIXTURE : LINKEDIN_RENDERING_FIXTURE),
        content_id: contentId,
        revision_number: revisionNumber,
        channel,
      }),
    );
    const key = useContentStore.getState().activatePartition(descriptor("workspace-a"));
    await useContentStore.getState().loadContents();
    await useContentStore.getState().loadContent("content-a", 1);
    const request = useContentStore.getState().reviseContent("content-a", "Revision two", 1);
    await useContentStore.getState().loadContent("content-b", 1);

    pendingRevision.resolve(REVISION_TWO_DETAIL);
    const result = await request;

    expect(result).toEqual({
      success: true,
      contentId: "content-a",
      revisionNumber: 2,
      error: null,
    });
    const partition = useContentStore.getState().partitions[key];
    expect(partition.revising).toBe(false);
    expect(partition.reviseError).toBeNull();
    expect(partition.summaries.find((item) => item.id === "content-a")?.current_revision_number)
      .toBe(2);
    expect(partition.selectedContent?.content.id).toBe("content-b");
    expect(partition.selectedRevision?.content_id).toBe("content-b");
  });

  it("settles deferred revise error after selection changes without leaking it into the new view", async () => {
    const pendingRevision = deferred<typeof REVISION_TWO_DETAIL>();
    service.appendRevision.mockReturnValueOnce(pendingRevision.promise);
    service.read.mockImplementation(async (_workspaceId: string, contentId: string) =>
      contentId === "content-b" ? CONTENT_B_DETAIL : CONTENT_DETAIL_FIXTURE,
    );
    service.listRevisions.mockImplementation(async (_workspaceId: string, contentId: string) =>
      contentId === "content-b" ? CONTENT_B_HISTORY : CONTENT_REVISION_LIST_FIXTURE,
    );
    service.render.mockImplementation(
      async (_workspaceId: string, contentId: string, revisionNumber: number, channel: string) => ({
        ...(channel === "x" ? X_RENDERING_FIXTURE : LINKEDIN_RENDERING_FIXTURE),
        content_id: contentId,
        revision_number: revisionNumber,
        channel,
      }),
    );
    const key = useContentStore.getState().activatePartition(descriptor("workspace-a"));
    await useContentStore.getState().loadContent("content-a", 1);
    const request = useContentStore.getState().reviseContent("content-a", "Revision two", 1);
    await useContentStore.getState().loadContent("content-b", 1);

    const revisionError = new ApiError("Revision failed", 500);
    pendingRevision.reject(revisionError);
    const result = await request;

    expect(result).toEqual({
      success: false,
      contentId: "content-a",
      revisionNumber: null,
      error: revisionError,
    });
    const partition = useContentStore.getState().partitions[key];
    expect(partition.revising).toBe(false);
    expect(partition.reviseError).toBeNull();
    expect(partition.staleEdit).toBeNull();
    expect(partition.selectedContent?.content.id).toBe("content-b");
  });

  it("loads channel previews independently when one channel exceeds its limit", async () => {
    service.render.mockImplementation(
      async (_workspaceId: string, _contentId: string, _revision: number, channel: string) => {
        if (channel === "x") {
          throw new ApiError(
            CHANNEL_LIMIT_ERROR_FIXTURE.error.message,
            422,
            CHANNEL_LIMIT_ERROR_FIXTURE.error,
          );
        }
        return LINKEDIN_RENDERING_FIXTURE;
      },
    );
    const key = useContentStore.getState().activatePartition(descriptor("workspace-a"));
    await useContentStore.getState().loadContent("content-a", 1);

    await useContentStore.getState().loadRenderings("content-a", 1);

    const partition = useContentStore.getState().partitions[key];
    expect(partition.renderings.linkedin).toEqual(LINKEDIN_RENDERING_FIXTURE);
    expect(partition.renderings.x).toBeNull();
    expect(partition.channelErrors.x?.code).toBe("channel_limit_exceeded");
    expect(partition.channelErrors.linkedin).toBeNull();
  });

  it("preserves attempted text and loads the winner after a stale revision without retrying or merging", async () => {
    const conflict = new ApiError(
      REVISION_CONFLICT_FIXTURE.error.message,
      409,
      REVISION_CONFLICT_FIXTURE.error,
    );
    service.appendRevision.mockRejectedValue(conflict);
    service.readRevision.mockResolvedValue({
      ...CONTENT_REVISION_ONE_FIXTURE,
      id: "revision-a-2",
      revision_number: 2,
      base_revision_number: 1,
      body: "Winning revision body",
    });
    const workspace = descriptor("workspace-a");
    const key = contentPartitionKey(workspace);
    useContentStore.getState().activatePartition(workspace);
    await useContentStore.getState().loadContent("content-a", 1);

    await useContentStore.getState().reviseContent("content-a", "My unsaved attempt", 1);

    const staleEdit = useContentStore.getState().partitions[key].staleEdit;
    expect(staleEdit?.attemptedBody).toBe("My unsaved attempt");
    expect(staleEdit?.expectedRevision).toBe(1);
    expect(staleEdit?.currentRevision).toBe(2);
    expect(staleEdit?.latestRevision?.body).toBe("Winning revision body");
    expect(service.appendRevision).toHaveBeenCalledOnce();

    expect(useContentStore.getState().prepareConflictRetry()).toBe(2);
    expect(useContentStore.getState().partitions[key].staleEdit?.attemptedBody).toBe("My unsaved attempt");
    expect(service.appendRevision).toHaveBeenCalledOnce();
  });
});
