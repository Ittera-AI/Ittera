import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  AUTHORIZATION_CONTEXT_A_FIXTURE,
  CHANNEL_LIMIT_ERROR_FIXTURE,
  CONTENT_DETAIL_FIXTURE,
  CONTENT_LIST_FIXTURE,
  CONTENT_REVISION_LIST_FIXTURE,
  CONTENT_REVISION_ONE_FIXTURE,
  LINKEDIN_RENDERING_FIXTURE,
  REVISION_CONFLICT_FIXTURE,
  WORKSPACE_A_FIXTURE,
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
const workspaceContext = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));

vi.mock("@/services/canonical-content.service", () => ({ canonicalContentService: service }));
vi.mock("@/context/WorkspaceContext", () => ({
  useWorkspaceContext: () => workspaceContext.value,
}));

import { CanonicalContentWorkspace } from "@/components/content/CanonicalContentWorkspace";
import { ApiError } from "@/lib/api";
import { useContentStore } from "@/stores/content.store";

const descriptor = {
  principalId: "principal-a",
  principalGeneration: 1,
  workspaceId: "workspace-a",
  requestGeneration: 1,
};

function detailAt(revisionNumber: number, body: string) {
  const createdAt = `2026-11-30T03:3${revisionNumber}:00Z`;
  return {
    ...CONTENT_DETAIL_FIXTURE,
    content: {
      ...CONTENT_DETAIL_FIXTURE.content,
      current_revision_number: revisionNumber,
      updated_at: createdAt,
    },
    revision: {
      ...CONTENT_REVISION_ONE_FIXTURE,
      id: `revision-a-${revisionNumber}`,
      revision_number: revisionNumber,
      base_revision_number: revisionNumber === 1 ? null : revisionNumber - 1,
      body,
      body_character_count: body.length,
      created_at: createdAt,
    },
  };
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

function configureTwoContentSelection() {
  const revisionB = {
    ...detailAt(7, "Content B body").revision,
    id: "revision-b-7",
    content_id: "content-b",
  };
  const detailB = {
    ...detailAt(7, revisionB.body),
    content: {
      ...CONTENT_DETAIL_FIXTURE.content,
      id: "content-b",
      current_revision_id: revisionB.id,
      current_revision_number: 7,
    },
    revision: revisionB,
  };
  service.list.mockResolvedValue({
    ...CONTENT_LIST_FIXTURE,
    items: [
      CONTENT_LIST_FIXTURE.items[0],
      {
        ...CONTENT_LIST_FIXTURE.items[0],
        id: "content-b",
        current_revision_number: 7,
        current_body_excerpt: revisionB.body,
      },
    ],
    total: 2,
  });
  service.read.mockImplementation(async (_workspace: string, contentId: string) =>
    contentId === "content-b" ? detailB : CONTENT_DETAIL_FIXTURE,
  );
  service.listRevisions.mockImplementation(async (_workspace: string, contentId: string) => ({
    ...CONTENT_REVISION_LIST_FIXTURE,
    items: contentId === "content-b" ? [revisionB] : [CONTENT_REVISION_ONE_FIXTURE],
    total: 1,
  }));
  service.render.mockImplementation(
    async (_workspace: string, contentId: string, revisionNumber: number, channel: string) => ({
      ...(channel === "x" ? X_RENDERING_FIXTURE : LINKEDIN_RENDERING_FIXTURE),
      id: `${contentId}-${channel}-${revisionNumber}`,
      content_id: contentId,
      revision_number: revisionNumber,
    }),
  );
}

beforeEach(() => {
  workspaceContext.value = {
    authorizationContext: AUTHORIZATION_CONTEXT_A_FIXTURE,
    partitionDescriptor: descriptor,
    selectedWorkspace: WORKSPACE_A_FIXTURE,
  };
  useContentStore.getState().clearAuth();
  useContentStore.getState().activatePartition(descriptor);
  for (const mock of Object.values(service)) mock.mockReset();
  service.list.mockResolvedValue({ ...CONTENT_LIST_FIXTURE, items: [], total: 0 });
  service.read.mockResolvedValue(CONTENT_DETAIL_FIXTURE);
  service.create.mockResolvedValue(CONTENT_DETAIL_FIXTURE);
  service.listRevisions.mockResolvedValue(CONTENT_REVISION_LIST_FIXTURE);
  service.readRevision.mockResolvedValue(CONTENT_REVISION_ONE_FIXTURE);
  service.appendRevision.mockResolvedValue(detailAt(2, "Revision two"));
  service.render.mockImplementation(
    async (_workspace: string, _content: string, _revision: number, channel: string) =>
      channel === "x" ? X_RENDERING_FIXTURE : LINKEDIN_RENDERING_FIXTURE,
  );
});

describe("CanonicalContentWorkspace", () => {
  it("shows the empty state and keeps validation, focus trapping, and trigger restoration accessible", async () => {
    const user = userEvent.setup();
    render(<CanonicalContentWorkspace />);

    await screen.findByText("No canonical content yet");
    const trigger = screen.getByRole("button", { name: "Create content" });
    const refresh = screen.getByRole("button", { name: "Refresh content" });
    await user.click(trigger);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveClass("motion-reduce:animate-none");

    await user.click(within(dialog).getByRole("button", { name: "Create revision 1" }));
    expect(screen.getByText("Content body must not be empty")).toBeVisible();
    await waitFor(() => expect(screen.getByLabelText("Canonical body")).toHaveFocus());

    await user.tab({ shift: true });
    expect(document.activeElement).not.toBe(trigger);
    expect(document.activeElement).not.toBe(refresh);
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("keeps busy saves announced and allows the dialog to close while settlement continues", async () => {
    const user = userEvent.setup();
    const pendingCreate = deferred<typeof CONTENT_DETAIL_FIXTURE>();
    service.create.mockReturnValueOnce(pendingCreate.promise);
    render(<CanonicalContentWorkspace />);

    await screen.findByText("No canonical content yet");
    const trigger = screen.getByRole("button", { name: "Create content" });
    await user.click(trigger);
    await user.type(screen.getByLabelText("Canonical body"), "Save after close");
    await user.click(screen.getByRole("button", { name: "Create revision 1" }));

    const dialog = screen.getByRole("dialog");
    const form = within(dialog).getByText(/Saving content/).closest("form");
    expect(form).toHaveAttribute("aria-busy", "true");
    const close = within(dialog).getByRole("button", { name: "Close" });
    expect(close).toBeEnabled();
    await user.click(close);
    await waitFor(() => expect(trigger).toHaveFocus());

    pendingCreate.resolve(CONTENT_DETAIL_FIXTURE);
    await waitFor(() => {
      const key = useContentStore.getState().activePartitionKey;
      expect(key && useContentStore.getState().partitions[key].creating).toBe(false);
    });
  });

  it("surfaces safe server body validation detail and focuses the body field", async () => {
    const user = userEvent.setup();
    service.create.mockRejectedValueOnce(
      new ApiError("Content body contains an unsupported control character", 422),
    );
    render(<CanonicalContentWorkspace />);
    await screen.findByText("No canonical content yet");

    await user.click(screen.getByRole("button", { name: "Create content" }));
    const field = screen.getByLabelText("Canonical body");
    await user.type(field, "Valid client-side body");
    await user.click(screen.getByRole("button", { name: "Create revision 1" }));

    expect(
      await screen.findByText("Content body contains an unsupported control character"),
    ).toBeVisible();
    await waitFor(() => expect(field).toHaveFocus());
  });

  it("removes A ledger controls when B detail wins before deferred B history", async () => {
    const user = userEvent.setup();
    const revisionA2 = detailAt(2, "Workspace A historical body").revision;
    const revisionB = {
      ...CONTENT_REVISION_ONE_FIXTURE,
      id: "revision-b-1",
      content_id: "content-b",
      body: "Workspace B exact body",
      body_character_count: 22,
    };
    const detailB = {
      ...CONTENT_DETAIL_FIXTURE,
      content: { ...CONTENT_DETAIL_FIXTURE.content, id: "content-b" },
      revision: revisionB,
    };
    const historyB = deferred<typeof CONTENT_REVISION_LIST_FIXTURE>();
    service.list.mockResolvedValue({
      ...CONTENT_LIST_FIXTURE,
      items: [
        CONTENT_LIST_FIXTURE.items[0],
        {
          ...CONTENT_LIST_FIXTURE.items[0],
          id: "content-b",
          current_body_excerpt: revisionB.body,
        },
      ],
      total: 2,
    });
    service.read.mockImplementation(async (_workspace: string, contentId: string) =>
      contentId === "content-b" ? detailB : CONTENT_DETAIL_FIXTURE,
    );
    service.listRevisions.mockImplementation(
      async (_workspace: string, contentId: string) => {
        if (contentId === "content-b") return historyB.promise;
        return {
          ...CONTENT_REVISION_LIST_FIXTURE,
          items: [revisionA2, CONTENT_REVISION_ONE_FIXTURE],
          total: 2,
        };
      },
    );
    service.render.mockImplementation(
      async (_workspace: string, contentId: string, revisionNumber: number, channel: string) => ({
        ...(channel === "x" ? X_RENDERING_FIXTURE : LINKEDIN_RENDERING_FIXTURE),
        id: `${contentId}-${channel}-${revisionNumber}`,
        content_id: contentId,
        revision_number: revisionNumber,
        rendered_text: contentId === "content-b" ? revisionB.body : CONTENT_REVISION_ONE_FIXTURE.body,
      }),
    );
    render(<CanonicalContentWorkspace />);

    await user.click(await screen.findByRole("button", { name: /Content 1/ }));
    const staleRevisionButton = await screen.findByRole("button", { name: /Revision 2/ });
    await user.click(screen.getByRole("button", { name: /Content 2/ }));
    expect((await screen.findAllByText("Workspace B exact body")).length).toBeGreaterThan(0);
    expect(staleRevisionButton).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Revision 2/ })).not.toBeInTheDocument();

    historyB.resolve({
      ...CONTENT_REVISION_LIST_FIXTURE,
      items: [revisionB],
      total: 1,
    });
    const ledger = screen.getByRole("heading", { name: "Revision ledger" }).closest("section");
    expect(ledger).not.toBeNull();
    await waitFor(() => {
      expect(within(ledger!).getByRole("button", { name: /Revision 1/ })).toBeVisible();
    });
  });

  it("announces create success and keeps a valid LinkedIn preview beside an X limit error", async () => {
    const user = userEvent.setup();
    const longBody = `Workspace A ${"x".repeat(269)}`;
    const created = detailAt(1, longBody);
    service.create.mockResolvedValue(created);
    service.listRevisions.mockResolvedValue({
      ...CONTENT_REVISION_LIST_FIXTURE,
      items: [created.revision],
    });
    service.render.mockImplementation(
      async (_workspace: string, _content: string, _revision: number, channel: string) => {
        if (channel === "x") {
          throw new ApiError(
            CHANNEL_LIMIT_ERROR_FIXTURE.error.message,
            422,
            CHANNEL_LIMIT_ERROR_FIXTURE.error,
          );
        }
        return { ...LINKEDIN_RENDERING_FIXTURE, rendered_text: longBody, character_count: longBody.length };
      },
    );
    render(<CanonicalContentWorkspace />);
    await screen.findByText("No canonical content yet");

    await user.click(screen.getByRole("button", { name: "Create content" }));
    await user.type(screen.getByLabelText("Canonical body"), longBody);
    await user.click(screen.getByRole("button", { name: "Create revision 1" }));

    expect(await screen.findByText("Revision 1 created.")).toBeInTheDocument();
    expect(await screen.findByText(/X preview is 281 characters; the limit is 280/)).toBeVisible();
    expect(screen.getByRole("heading", { name: "LinkedIn preview" })).toBeVisible();
    expect(screen.getAllByText(longBody, { exact: true }).length).toBeGreaterThan(0);
  });

  it("renders a specific load failure and retries without discarding the current page", async () => {
    const user = userEvent.setup();
    service.list.mockRejectedValueOnce(new ApiError("Offline", 0)).mockResolvedValueOnce({
      ...CONTENT_LIST_FIXTURE,
      items: [],
      total: 0,
    });
    render(<CanonicalContentWorkspace />);

    expect(await screen.findByText("The API could not be reached. Check your connection and retry.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("No canonical content yet")).toBeVisible();
    expect(service.list).toHaveBeenCalledTimes(2);
  });

  it("announces the submitted A revision after close and selecting B", async () => {
    const user = userEvent.setup();
    const pendingRevision = deferred<ReturnType<typeof detailAt>>();
    configureTwoContentSelection();
    service.appendRevision.mockReturnValueOnce(pendingRevision.promise);
    render(<CanonicalContentWorkspace />);

    await user.click(await screen.findByRole("button", { name: /Content 1/ }));
    await screen.findByRole("heading", { name: "Revision 1" });
    await user.click(screen.getByRole("button", { name: "Revise content" }));
    const field = screen.getByLabelText("Canonical body");
    await user.clear(field);
    await user.type(field, "Deferred revision A");
    await user.click(screen.getByRole("button", { name: "Save new revision" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
    await user.click(screen.getByRole("button", { name: /Content 2/ }));
    await screen.findByRole("heading", { name: "Revision 7" });

    pendingRevision.resolve(detailAt(2, "Deferred revision A"));

    expect(await screen.findByText("Revision 2 saved.")).toBeInTheDocument();
    expect(screen.queryByText("Revision 7 saved.")).not.toBeInTheDocument();
  });

  it("does not announce success when submitted A fails after close and selecting B", async () => {
    const user = userEvent.setup();
    const pendingRevision = deferred<ReturnType<typeof detailAt>>();
    configureTwoContentSelection();
    service.appendRevision.mockReturnValueOnce(pendingRevision.promise);
    render(<CanonicalContentWorkspace />);

    await user.click(await screen.findByRole("button", { name: /Content 1/ }));
    await screen.findByRole("heading", { name: "Revision 1" });
    await user.click(screen.getByRole("button", { name: "Revise content" }));
    const field = screen.getByLabelText("Canonical body");
    await user.clear(field);
    await user.type(field, "Deferred revision A");
    await user.click(screen.getByRole("button", { name: "Save new revision" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
    await user.click(screen.getByRole("button", { name: /Content 2/ }));
    await screen.findByRole("heading", { name: "Revision 7" });

    pendingRevision.reject(new ApiError("Revision A failed", 500));

    await waitFor(() => {
      const key = useContentStore.getState().activePartitionKey;
      expect(key && useContentStore.getState().partitions[key].revising).toBe(false);
    });
    expect(screen.queryByText(/Revision \d+ saved\./)).not.toBeInTheDocument();
  });

  it("preserves attempted text, compares the winning revision, and explicitly retries a conflict", async () => {
    const user = userEvent.setup();
    const winner = detailAt(2, "Winning revision body").revision;
    const recovered = detailAt(3, "My preserved attempt");
    service.list.mockResolvedValue(CONTENT_LIST_FIXTURE);
    service.read.mockResolvedValue(CONTENT_DETAIL_FIXTURE);
    service.readRevision.mockResolvedValue(winner);
    service.appendRevision
      .mockRejectedValueOnce(new ApiError(
        REVISION_CONFLICT_FIXTURE.error.message,
        409,
        REVISION_CONFLICT_FIXTURE.error,
      ))
      .mockResolvedValueOnce(recovered);
    service.listRevisions.mockResolvedValue({
      ...CONTENT_REVISION_LIST_FIXTURE,
      items: [winner, CONTENT_REVISION_ONE_FIXTURE],
      total: 2,
    });
    render(<CanonicalContentWorkspace />);

    await user.click(await screen.findByRole("button", { name: /Content 1/ }));
    await screen.findByRole("heading", { name: "Revision 1" });
    await user.click(screen.getByRole("button", { name: "Revise content" }));
    const field = screen.getByLabelText("Canonical body");
    await user.clear(field);
    await user.type(field, "My preserved attempt");
    await user.click(screen.getByRole("button", { name: "Save new revision" }));

    expect(await screen.findByText("A newer revision was saved while you were editing. Your text is still here.")).toBeVisible();
    expect(screen.getByText("My preserved attempt")).toBeVisible();
    expect(screen.getByText("Winning revision body")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Retry as revision 3" }));

    expect(await screen.findByText("Revision 3 saved.")).toBeInTheDocument();
    expect(service.appendRevision).toHaveBeenNthCalledWith(
      2,
      "workspace-a",
      "content-a",
      { body: "My preserved attempt", expected_revision: 2 },
      { signal: expect.any(AbortSignal) },
    );
  });
});
