import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  AUTHORIZATION_CONTEXT_A_FIXTURE,
  AUTHORIZATION_CONTEXT_B_DEGRADED_FIXTURE,
  AUTHORIZATION_CONTEXT_UNAVAILABLE_FIXTURE,
  CONTENT_LIST_FIXTURE,
  WORKSPACE_A_FIXTURE,
  WORKSPACE_B_FIXTURE,
} from "@/test/fixtures/shared-contracts";

const mocks = vi.hoisted(() => ({
  pathname: "/workspaces/workspace-a/content",
  push: vi.fn(),
  user: { id: "principal-a", email: "a@example.test", name: "A", initials: "A" },
  list: vi.fn(),
  authorizationContext: vi.fn(),
  contentList: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
  useRouter: () => ({ push: mocks.push }),
}));

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ user: mocks.user }),
}));

vi.mock("@/services/canonical-content.service", () => ({
  canonicalContentService: {
    list: mocks.contentList,
  },
}));

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    api: {
      workspace: {
        list: mocks.list,
        authorizationContext: mocks.authorizationContext,
      },
    },
  };
});

import { ApiError } from "@/lib/api";
import { resetAuthBoundState } from "@/lib/auth-bound-state";
import {
  WorkspaceProvider,
  useWorkspaceContext,
} from "@/context/WorkspaceContext";
import { WorkspaceSwitcher } from "@/components/workspace/WorkspaceSwitcher";
import { useContentStore } from "@/stores/content.store";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

function Harness({ withSwitcher = false }: { withSwitcher?: boolean }) {
  const context = useWorkspaceContext();
  return (
    <div>
      <span data-testid="status">{context.status}</span>
      <span data-testid="workspace">{context.selectedWorkspace?.id ?? "none"}</span>
      <span data-testid="degraded">{String(context.isDegraded)}</span>
      <span data-testid="partition">{context.partitionDescriptor?.workspaceId ?? "none"}</span>
      {context.status === "ready" ? <p>Tenant content mounted</p> : null}
      {withSwitcher ? <WorkspaceSwitcher /> : null}
      <button type="button">Initial focus target</button>
      <button type="button" onClick={context.retry}>Retry access</button>
    </div>
  );
}

function renderProvider(withSwitcher = false) {
  return render(
    <WorkspaceProvider>
      <Harness withSwitcher={withSwitcher} />
    </WorkspaceProvider>,
  );
}

beforeEach(() => {
  mocks.pathname = "/workspaces/workspace-a/content";
  mocks.push.mockReset();
  mocks.list.mockReset();
  mocks.authorizationContext.mockReset();
  mocks.contentList.mockReset();
  mocks.user = { id: "principal-a", email: "a@example.test", name: "A", initials: "A" };
  mocks.list.mockResolvedValue([WORKSPACE_A_FIXTURE, WORKSPACE_B_FIXTURE]);
  mocks.authorizationContext.mockResolvedValue(AUTHORIZATION_CONTEXT_A_FIXTURE);
  mocks.contentList.mockResolvedValue(CONTENT_LIST_FIXTURE);
  useContentStore.getState().clearAuth();
});

describe("WorkspaceProvider", () => {
  it("does not move focus when initial workspace readiness completes", async () => {
    renderProvider(true);
    const target = screen.getByRole("button", { name: "Initial focus target" });
    target.focus();

    await screen.findByText("Tenant content mounted");

    expect(target).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("");
  });

  it("exposes tenant children only after route, discovery, authorization, and permission agree", async () => {
    mocks.authorizationContext.mockResolvedValue(AUTHORIZATION_CONTEXT_B_DEGRADED_FIXTURE);
    renderProvider();

    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("unavailable"));
    expect(screen.queryByText("Tenant content mounted")).not.toBeInTheDocument();
    expect(screen.getByTestId("partition")).toHaveTextContent("none");

    expect(mocks.list).toHaveBeenCalledWith(expect.any(AbortSignal));
    expect(mocks.authorizationContext).toHaveBeenCalledWith(
      "workspace-a",
      expect.any(AbortSignal),
    );
  });

  it("accepts degraded brand data without weakening the verified workspace boundary", async () => {
    mocks.pathname = "/workspaces/workspace-b/content";
    mocks.authorizationContext.mockResolvedValue(AUTHORIZATION_CONTEXT_B_DEGRADED_FIXTURE);
    renderProvider();

    await screen.findByText("Tenant content mounted");
    expect(screen.getByTestId("workspace")).toHaveTextContent("workspace-b");
    expect(screen.getByTestId("degraded")).toHaveTextContent("true");
    expect(screen.getByTestId("partition")).toHaveTextContent("workspace-b");
  });

  it.each([
    ["empty", [], null],
    ["forbidden", [WORKSPACE_A_FIXTURE], new ApiError("Forbidden", 403)],
    ["not-found", [WORKSPACE_A_FIXTURE], new ApiError("Missing", 404)],
    ["unavailable", [WORKSPACE_A_FIXTURE], AUTHORIZATION_CONTEXT_UNAVAILABLE_FIXTURE],
  ] as const)("fails closed in the %s state", async (expectedStatus, workspaces, result) => {
    mocks.list.mockResolvedValue([...workspaces]);
    if (result instanceof Error) mocks.authorizationContext.mockRejectedValue(result);
    else if (result) mocks.authorizationContext.mockResolvedValue(result);

    renderProvider();

    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent(expectedStatus));
    expect(screen.queryByText("Tenant content mounted")).not.toBeInTheDocument();
    expect(useContentStore.getState().activePartitionKey).toBeNull();
  });

  it("retries a recoverable discovery error without exposing tenant children", async () => {
    mocks.list.mockRejectedValueOnce(new ApiError("Offline", 0));
    renderProvider();

    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("error"));
    expect(screen.queryByText("Tenant content mounted")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Retry access" }));
    await screen.findByText("Tenant content mounted");
  });

  it("clears exposure without refetching the old route and loads only after destination verification", async () => {
    const { rerender } = renderProvider(true);
    await screen.findByText("Tenant content mounted");
    await useContentStore.getState().loadContents();
    const switcher = screen.getByRole("combobox", { name: "Workspace" });
    expect(mocks.list).toHaveBeenCalledTimes(1);
    expect(mocks.authorizationContext).toHaveBeenCalledTimes(1);
    expect(mocks.contentList).toHaveBeenCalledTimes(1);

    fireEvent.change(switcher, { target: { value: "workspace-b" } });
    expect(mocks.push).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Switch workspace" }));

    expect(screen.queryByText("Tenant content mounted")).not.toBeInTheDocument();
    expect(mocks.push).toHaveBeenCalledWith("/workspaces/workspace-b/content");
    expect(screen.getByRole("status")).toHaveTextContent("Switching to Workspace B");
    expect(useContentStore.getState().activePartitionKey).toBeNull();
    await act(async () => {
      await Promise.resolve();
    });
    expect(mocks.list).toHaveBeenCalledTimes(1);
    expect(mocks.authorizationContext).toHaveBeenCalledTimes(1);
    expect(mocks.contentList).toHaveBeenCalledTimes(1);

    mocks.pathname = "/workspaces/workspace-b/content";
    mocks.authorizationContext.mockResolvedValue(AUTHORIZATION_CONTEXT_B_DEGRADED_FIXTURE);
    rerender(
      <WorkspaceProvider>
        <Harness withSwitcher />
      </WorkspaceProvider>,
    );

    await screen.findByText("Tenant content mounted");
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Workspace" })).toHaveFocus());
    expect(screen.getByRole("status")).toHaveTextContent("Workspace B loaded");
    expect(mocks.list).toHaveBeenCalledTimes(2);
    expect(mocks.authorizationContext).toHaveBeenNthCalledWith(
      2,
      "workspace-b",
      expect.any(AbortSignal),
    );
    mocks.contentList.mockResolvedValueOnce({ ...CONTENT_LIST_FIXTURE, items: [], total: 0 });
    await useContentStore.getState().loadContents();
    expect(mocks.contentList).toHaveBeenCalledTimes(2);
    expect(mocks.contentList).toHaveBeenLastCalledWith(
      "workspace-b",
      { limit: 50, offset: 0 },
      { signal: expect.any(AbortSignal) },
    );
  });

  it("rejects a late prior-principal response after principal replacement", async () => {
    const lateA = deferred<[] | [typeof WORKSPACE_A_FIXTURE]>();
    mocks.list.mockReturnValueOnce(lateA.promise);
    const { rerender } = renderProvider();

    mocks.user = { id: "principal-b", email: "b@example.test", name: "B", initials: "B" };
    mocks.list.mockResolvedValue([WORKSPACE_A_FIXTURE]);
    rerender(
      <WorkspaceProvider>
        <Harness />
      </WorkspaceProvider>,
    );
    await screen.findByText("Tenant content mounted");

    await act(async () => {
      lateA.resolve([WORKSPACE_A_FIXTURE]);
      await lateA.promise;
    });

    expect(screen.getByTestId("workspace")).toHaveTextContent("workspace-a");
    expect(useContentStore.getState().activePartitionKey).toContain(":principal-b:workspace-a");
    expect(useContentStore.getState().activePartitionKey).not.toContain(":principal-a:");
  });

  it("invalidates delayed Content work on unmount without discarding completed partition data", async () => {
    const { unmount } = renderProvider();
    await screen.findByText("Tenant content mounted");
    const key = useContentStore.getState().activePartitionKey!;
    await useContentStore.getState().loadContents();
    expect(useContentStore.getState().partitions[key].summaries).toEqual(
      CONTENT_LIST_FIXTURE.items,
    );

    const late = deferred<typeof CONTENT_LIST_FIXTURE>();
    mocks.contentList.mockReturnValueOnce(late.promise);
    const delayedRequest = useContentStore.getState().loadContents();
    unmount();
    expect(useContentStore.getState().activePartitionKey).toBeNull();

    await act(async () => {
      late.resolve({ ...CONTENT_LIST_FIXTURE, items: [], total: 0 });
      await delayedRequest;
    });

    expect(useContentStore.getState().partitions[key].summaries).toEqual(
      CONTENT_LIST_FIXTURE.items,
    );
  });

  it("rejects a late discovery response after auth reset", async () => {
    const late = deferred<[] | [typeof WORKSPACE_A_FIXTURE]>();
    mocks.list.mockReturnValueOnce(late.promise).mockResolvedValueOnce([WORKSPACE_A_FIXTURE]);
    renderProvider();

    act(() => resetAuthBoundState("auth"));
    await act(async () => {
      late.resolve([WORKSPACE_A_FIXTURE]);
      await late.promise;
    });

    expect(screen.queryByText("Tenant content mounted")).not.toBeInTheDocument();
    expect(screen.getByTestId("workspace")).toHaveTextContent("none");
  });
});
