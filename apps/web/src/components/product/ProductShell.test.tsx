import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  pathname: "/workspaces/workspace-a/content",
  signOut: vi.fn(),
  workspace: {
    id: "workspace-a",
    name: "Workspace A",
    client_name: "Client A",
    is_active: true,
  },
  context: {
    workspace: { id: "workspace-a" },
  },
}));

vi.mock("next/navigation", () => ({ usePathname: () => mocks.pathname }));
vi.mock("@/context/AuthContext", () => ({
  useAuth: () => ({
    user: { id: "principal-a", name: "Member", email: "member@example.test", initials: "M" },
    signOut: mocks.signOut,
  }),
}));
vi.mock("@/context/WorkspaceContext", () => ({
  useWorkspaceContext: () => ({
    selectedWorkspace: mocks.pathname.startsWith("/workspaces/") ? mocks.workspace : null,
    authorizationContext: mocks.pathname.startsWith("/workspaces/") ? mocks.context : null,
    isDegraded: mocks.pathname.startsWith("/workspaces/"),
    status: "ready",
    workspaces: [mocks.workspace],
    routeWorkspaceId: mocks.workspace.id,
    switchWorkspace: vi.fn(),
    switcherRef: { current: null },
  }),
}));

import { ProductShell } from "@/components/product/ProductShell";

beforeEach(() => {
  mocks.pathname = "/workspaces/workspace-a/content";
  mocks.signOut.mockReset();
});

describe("ProductShell workspace boundary", () => {
  it("shows only workspace-scoped Content navigation, one switcher, and degraded text", () => {
    render(<ProductShell><p>Workspace body</p></ProductShell>);

    expect(screen.getByRole("combobox", { name: "Workspace" })).toBeInTheDocument();
    const contentLinks = screen.getAllByRole("link", { name: "Content" });
    expect(contentLinks.length).toBeGreaterThan(0);
    expect(contentLinks.every((link) => link.getAttribute("href") === "/workspaces/workspace-a/content")).toBe(true);
    expect(screen.getByText("Brand details are incomplete")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Create" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Calendar" })).not.toBeInTheDocument();
    expect(screen.queryByText(/publish/i)).not.toBeInTheDocument();
  });

  it("preserves flat legacy navigation and does not add the workspace switcher", () => {
    mocks.pathname = "/create";
    render(<ProductShell><p>Legacy body</p></ProductShell>);

    expect(screen.queryByRole("combobox", { name: "Workspace" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Create" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: "Calendar" }).length).toBeGreaterThan(0);
    expect(screen.getByText("Legacy body")).toBeInTheDocument();
  });
});
