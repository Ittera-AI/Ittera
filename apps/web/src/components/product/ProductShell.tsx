"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  PenLine,
  CalendarDays,
  BarChart2,
  Radar,
  Zap,
  Settings,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  FileText,
} from "lucide-react";
import { useEffect, useState } from "react";

import type { User } from "@/context/AuthContext";
import { useAuth } from "@/context/AuthContext";
import { useWorkspaceContext } from "@/context/WorkspaceContext";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { WorkspaceSwitcher } from "@/components/workspace/WorkspaceSwitcher";
import { cn } from "@/lib/utils";
import { useProductStore } from "@/stores/product.store";

const LEGACY_NAV = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Create", href: "/create", icon: PenLine },
  { label: "Calendar", href: "/calendar", icon: CalendarDays },
  { label: "Analytics", href: "/analytics", icon: BarChart2 },
  { label: "Trend Radar", href: "/radar", icon: Radar },
  { label: "Coach", href: "/coach", icon: Zap },
] as const;

const LEGACY_BOTTOM_NAV = [
  { label: "Settings", href: "/settings", icon: Settings },
] as const;

function userInitials(user: User | null): string {
  if (!user) return "?";
  return (
    user.name
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => (word[0] ?? "").toUpperCase())
      .join("") || "?"
  );
}

type NavigationItem = {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
};

type ProductSidebarProps = {
  pathname: string;
  onNavigate: () => void;
  user: User | null;
  onSignOut: () => void | Promise<void>;
  isCollapsed: boolean;
  onToggleCollapse?: () => void;
  navigation: readonly NavigationItem[];
  bottomNavigation: readonly NavigationItem[];
  homeHref: string;
};

function ProductSidebar({
  pathname,
  onNavigate,
  user,
  onSignOut,
  isCollapsed,
  onToggleCollapse,
  navigation,
  bottomNavigation,
  homeHref,
}: ProductSidebarProps) {
  const initials = userInitials(user);

  return (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          "flex h-[68px] items-center border-b border-border/60 px-4 py-4",
          isCollapsed ? "justify-center" : "justify-between",
        )}
      >
        <Link
          href={homeHref}
          className="group flex items-center gap-2"
          onClick={onNavigate}
          title={isCollapsed ? "Ittera" : undefined}
        >
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white shadow-sm"
            style={{ background: "var(--bronze)" }}
          >
            It
          </span>
          {!isCollapsed ? (
            <span className="text-base font-semibold tracking-[-0.03em] text-foreground">
              Ittera
            </span>
          ) : null}
        </Link>
        {!isCollapsed && onToggleCollapse ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="flex size-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose size={16} />
          </button>
        ) : null}
      </div>

      {isCollapsed && onToggleCollapse ? (
        <div className="flex justify-center pb-2 pt-4">
          <button
            type="button"
            onClick={onToggleCollapse}
            className="flex size-11 items-center justify-center rounded-md border border-transparent bg-background/50 text-muted-foreground shadow-sm transition-colors hover:border-border/60 hover:bg-muted hover:text-foreground active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            aria-label="Expand sidebar"
            title="Expand sidebar"
          >
            <PanelLeftOpen size={16} />
          </button>
        </div>
      ) : null}

      <nav aria-label="Product" className="flex-1 space-y-1 overflow-y-auto overflow-x-hidden px-3 py-5">
        {!isCollapsed ? (
          <p className="mb-3 whitespace-nowrap px-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">
            Workspace
          </p>
        ) : null}
        {navigation.map(({ label, href, icon: Icon }, index) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              title={isCollapsed ? label : undefined}
              style={{ animationDelay: `${index * 35}ms`, animationFillMode: "backwards" }}
              aria-current={active ? "page" : undefined}
              className={cn(
                "nav-item-shell flex animate-nav-in min-h-11 items-center whitespace-nowrap rounded-xl text-sm font-medium transition-[background-color,color,box-shadow,transform] duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                isCollapsed ? "justify-center p-3" : "gap-3 px-3 py-2.5",
                active
                  ? "bg-primary/10 text-primary shadow-sm"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon
                size={isCollapsed ? 18 : 16}
                className={cn(active ? "opacity-100" : "opacity-70", "shrink-0")}
                strokeWidth={active ? 2.2 : 1.8}
              />
              {!isCollapsed ? <span>{label}</span> : null}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-1 overflow-x-hidden border-t border-border/60 px-3 py-3">
        {bottomNavigation.map(({ label, href, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              title={isCollapsed ? label : undefined}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center whitespace-nowrap rounded-xl text-sm font-medium transition-[background-color,color,transform] duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                isCollapsed ? "justify-center p-3" : "gap-3 px-3 py-2.5",
                active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon size={isCollapsed ? 18 : 16} strokeWidth={1.8} className="shrink-0 opacity-70" />
              {!isCollapsed ? <span>{label}</span> : null}
            </Link>
          );
        })}

        <div
          className={cn(
            "mt-2 flex items-center overflow-hidden rounded-xl py-2.5 transition-[padding,gap]",
            isCollapsed ? "justify-center px-1" : "gap-3 px-2",
          )}
        >
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm"
            style={{ background: "linear-gradient(135deg, var(--bronze), #8B6040)" }}
            title={isCollapsed ? user?.name || "User" : undefined}
          >
            {initials}
          </div>
          {!isCollapsed ? (
            <div className="flex min-w-0 flex-1 items-center justify-between gap-2 overflow-hidden">
              <div className="min-w-0 flex-1 overflow-hidden pr-1">
                <p className="truncate text-xs font-medium text-foreground">{user?.name ?? "User"}</p>
                <p className="truncate text-[10px] text-muted-foreground">{user?.email ?? ""}</p>
              </div>
              <button
                title="Sign out"
                aria-label="Sign out"
                type="button"
                onClick={() => void onSignOut()}
                className="flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function LegacyProductErrorBanner() {
  const productError = useProductStore((state) => state.error);
  const clearProductError = useProductStore((state) => state.clearError);

  if (!productError) return null;
  return (
    <Alert variant="destructive" className="mb-6">
      <AlertTitle>Something went wrong</AlertTitle>
      <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
        <span>{productError}</span>
        <button
          type="button"
          onClick={() => clearProductError()}
          className="shrink-0 rounded-md border border-border bg-background px-2 py-1 text-xs font-medium hover:bg-muted"
        >
          Dismiss
        </button>
      </AlertDescription>
    </Alert>
  );
}

export function ProductShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, signOut } = useAuth();
  const { selectedWorkspace, authorizationContext, isDegraded } = useWorkspaceContext();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const isWorkspaceRoute = pathname.startsWith("/workspaces/");
  const workspaceId =
    isWorkspaceRoute &&
    selectedWorkspace &&
    selectedWorkspace.id === authorizationContext?.workspace.id
      ? selectedWorkspace.id
      : null;
  const workspaceContentHref = workspaceId
    ? `/workspaces/${encodeURIComponent(workspaceId)}/content`
    : "/dashboard";
  const navigation: readonly NavigationItem[] = workspaceId
    ? [{ label: "Content", href: workspaceContentHref, icon: FileText }]
    : LEGACY_NAV;
  const bottomNavigation: readonly NavigationItem[] = workspaceId ? [] : LEGACY_BOTTOM_NAV;

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const stored = localStorage.getItem("ittera_sidebar_collapsed");
      if (stored === "true") setIsCollapsed(true);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const handleToggleCollapse = () => {
    setIsCollapsed((previous) => {
      const next = !previous;
      localStorage.setItem("ittera_sidebar_collapsed", next.toString());
      return next;
    });
  };

  const closeMobile = () => setMobileOpen(false);
  const sidebarWidthClass = isCollapsed ? "w-[76px]" : "w-64";
  const contentMarginClass = isCollapsed ? "lg:ml-[76px]" : "lg:ml-64";
  const sidebarProps = {
    pathname,
    user,
    onSignOut: signOut,
    navigation,
    bottomNavigation,
    homeHref: workspaceId ? workspaceContentHref : "/dashboard",
  };

  return (
    <div className="flex min-h-screen bg-background">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden flex-shrink-0 flex-col transition-[width,transform] duration-300 ease-in-out motion-reduce:transition-none lg:flex",
          sidebarWidthClass,
        )}
        style={{ background: "var(--card)", borderRight: "1px solid var(--border)" }}
      >
        <ProductSidebar
          {...sidebarProps}
          onNavigate={() => {}}
          isCollapsed={isCollapsed}
          onToggleCollapse={handleToggleCollapse}
        />
      </aside>

      {mobileOpen ? (
        <button
          type="button"
          aria-label="Close menu"
          className="fixed inset-0 z-40 lg:hidden"
          style={{ background: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }}
          onClick={closeMobile}
        />
      ) : null}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col transition-transform duration-[220ms] lg:hidden",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
        style={{ background: "var(--card)", borderRight: "1px solid var(--border)" }}
      >
        <ProductSidebar {...sidebarProps} onNavigate={closeMobile} isCollapsed={false} />
      </aside>

      <div className={cn("flex flex-1 flex-col transition-[margin] duration-300 ease-in-out motion-reduce:transition-none", contentMarginClass)}>
        <header
          className="sticky top-0 z-50 flex items-center gap-4 border-b border-border/60 px-4 py-3 lg:hidden"
          style={{
            background: "color-mix(in srgb, var(--card) 85%, transparent)",
            backdropFilter: "blur(16px) saturate(160%)",
            WebkitBackdropFilter: "blur(16px) saturate(160%)",
            boxShadow: "0 10px 30px -10px rgba(0,0,0,0.1)",
          }}
        >
          <button
            type="button"
            aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
            onClick={() => setMobileOpen((open) => !open)}
            className="flex size-11 items-center justify-center rounded-md text-muted-foreground hover:bg-muted active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
          <Link href={workspaceId ? workspaceContentHref : "/dashboard"} className="text-sm font-semibold tracking-[-0.03em]">
            Ittera
          </Link>
        </header>

        {workspaceId ? (
          <div className="border-b border-border/60 bg-card px-4 py-3 md:px-8">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
              <WorkspaceSwitcher />
              <p className="text-xs text-muted-foreground">
                Current workspace: <span className="font-medium text-foreground">{selectedWorkspace?.name}</span>
              </p>
            </div>
          </div>
        ) : null}

        <main className="flex-1 overflow-x-hidden">
          <div className="mx-auto max-w-6xl px-4 py-8 md:px-8">
            {!isWorkspaceRoute ? <LegacyProductErrorBanner /> : null}
            {isDegraded && workspaceId ? (
              <Alert className="mb-6">
                <AlertTitle>Brand details are incomplete</AlertTitle>
                <AlertDescription>
                  Content is available, but brand styling may be missing.
                </AlertDescription>
              </Alert>
            ) : null}
            {children}
          </div>
        </main>
      </div>

      <style>{`
        @keyframes navIn {
          from { opacity: 0; transform: translateX(-6px); }
          to { opacity: 1; transform: translateX(0); }
        }
        .animate-nav-in { animation: navIn 220ms cubic-bezier(0.23,1,0.32,1) both; }
        @media (prefers-reduced-motion: reduce) {
          .animate-nav-in { animation: none; }
          .nav-item-shell { transition: none; }
        }
      `}</style>
    </div>
  );
}
