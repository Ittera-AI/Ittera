import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  switchWorkspace: vi.fn(),
  workspaceA: { id: "workspace-a", name: "Workspace A", client_name: "Client A", is_active: true },
  workspaceB: { id: "workspace-b", name: "Workspace B", client_name: "Client B", is_active: true },
}));

vi.mock("@/context/WorkspaceContext", () => ({
  useWorkspaceContext: () => ({
    status: "ready",
    workspaces: [mocks.workspaceA, mocks.workspaceB],
    selectedWorkspace: mocks.workspaceA,
    routeWorkspaceId: mocks.workspaceA.id,
    mutationPending: false,
    switchWorkspace: mocks.switchWorkspace,
    switcherRef: { current: null },
  }),
}));

import { WorkspaceSwitcher } from "@/components/workspace/WorkspaceSwitcher";

beforeEach(() => mocks.switchWorkspace.mockReset());

describe("WorkspaceSwitcher", () => {
  it("keeps select changes candidate-only until explicit confirmation", () => {
    render(<WorkspaceSwitcher />);

    const select = screen.getByRole("combobox", { name: "Workspace" });
    expect(select.tagName).toBe("SELECT");
    expect(select).toHaveValue("workspace-a");
    expect(screen.getAllByRole("option")).toHaveLength(2);

    fireEvent.change(select, { target: { value: "workspace-b" } });
    expect(mocks.switchWorkspace).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Switch workspace" }));
    expect(mocks.switchWorkspace).toHaveBeenCalledWith("workspace-b");
    expect(screen.queryByText("Create Workspace")).not.toBeInTheDocument();
    expect(screen.queryByText("Workspace Settings")).not.toBeInTheDocument();
  });
});
