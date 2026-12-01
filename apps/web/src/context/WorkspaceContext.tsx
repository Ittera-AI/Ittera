"use client";

import type { components } from "@iterra/shared-types";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

import { useAuth } from "@/context/AuthContext";
import {
  AUTH_BOUND_STATE_RESET_EVENT,
  resetAuthBoundState,
  type AuthBoundStateScope,
} from "@/lib/auth-bound-state";
import { api, ApiError } from "@/lib/api";
import {
  useContentStore,
  type ContentPartitionDescriptor,
} from "@/stores/content.store";

type Schemas = components["schemas"];
export type WorkspaceDetail = Schemas["WorkspaceDetail"];
export type AuthorizationContextV1 = Schemas["AuthorizationContextV1"];

export type WorkspaceBoundaryStatus =
  | "idle"
  | "loading"
  | "ready"
  | "empty"
  | "error"
  | "forbidden"
  | "not-found"
  | "unavailable";

type WorkspaceState = {
  status: WorkspaceBoundaryStatus;
  routeWorkspaceId: string | null;
  workspaces: WorkspaceDetail[];
  selectedWorkspace: WorkspaceDetail | null;
  authorizationContext: AuthorizationContextV1 | null;
  error: string | null;
};

export type WorkspaceContextValue = WorkspaceState & {
  principalGeneration: number;
  requestGeneration: number;
  partitionDescriptor: ContentPartitionDescriptor | null;
  isDegraded: boolean;
  switcherRef: RefObject<HTMLSelectElement>;
  mutationPending: boolean;
  switchWorkspace: (workspaceId: string) => void;
  retry: () => void;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

const INITIAL_STATE: WorkspaceState = {
  status: "idle",
  routeWorkspaceId: null,
  workspaces: [],
  selectedWorkspace: null,
  authorizationContext: null,
  error: null,
};

function routeWorkspaceId(pathname: string) {
  const match = pathname.match(/^\/workspaces\/([^/]+)(?:\/|$)/);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

function statusForError(error: unknown): WorkspaceBoundaryStatus {
  if (error instanceof ApiError) {
    if (error.status === 403) return "forbidden";
    if (error.status === 404) return "not-found";
  }
  return "error";
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const activeRouteWorkspaceId = routeWorkspaceId(pathname);
  const [state, setState] = useState<WorkspaceState>(INITIAL_STATE);
  const [reloadGeneration, setReloadGeneration] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  const [principalGeneration, setPrincipalGeneration] = useState(user ? 1 : 0);
  const [requestGeneration, setRequestGeneration] = useState(0);
  const principalIdRef = useRef(user?.id ?? null);
  const principalGenerationRef = useRef(user ? 1 : 0);
  const requestGenerationRef = useRef(0);
  const controllerRef = useRef<AbortController | null>(null);
  const switcherRef = useRef<HTMLSelectElement | null>(null);
  const switchingRef = useRef<{ workspaceId: string; name: string } | null>(null);
  const mutationPending = useContentStore((contentState) => {
    const key = contentState.activePartitionKey;
    const partition = key ? contentState.partitions[key] : null;
    return Boolean(contentState.editor || partition?.creating || partition?.revising);
  });

  const clearExposedWorkspace = useCallback((status: WorkspaceBoundaryStatus = "loading") => {
    setState((current) => ({
      ...current,
      status,
      selectedWorkspace: null,
      authorizationContext: null,
      error: null,
    }));
    useContentStore.getState().deactivateActivePartition();
  }, []);

  const invalidate = useCallback(
    (scope: AuthBoundStateScope) => {
      controllerRef.current?.abort();
      controllerRef.current = null;
      requestGenerationRef.current += 1;
      setRequestGeneration(requestGenerationRef.current);
      if (scope === "auth") {
        principalGenerationRef.current += 1;
        setPrincipalGeneration(principalGenerationRef.current);
        principalIdRef.current = null;
        setState(INITIAL_STATE);
        setAnnouncement("");
      } else {
        clearExposedWorkspace(activeRouteWorkspaceId ? "loading" : "idle");
        if (!switchingRef.current) {
          setReloadGeneration((value) => value + 1);
        }
      }
    },
    [activeRouteWorkspaceId, clearExposedWorkspace],
  );

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
      controllerRef.current = null;
      requestGenerationRef.current += 1;
      useContentStore.getState().deactivateActivePartition();
    };
  }, []);

  useEffect(() => {
    const handleReset = (event: Event) => {
      invalidate((event as CustomEvent<AuthBoundStateScope>).detail);
    };
    window.addEventListener(AUTH_BOUND_STATE_RESET_EVENT, handleReset);
    return () => window.removeEventListener(AUTH_BOUND_STATE_RESET_EVENT, handleReset);
  }, [invalidate]);

  useEffect(() => {
    const nextPrincipalId = user?.id ?? null;
    if (principalIdRef.current !== nextPrincipalId) {
      controllerRef.current?.abort();
      requestGenerationRef.current += 1;
      setRequestGeneration(requestGenerationRef.current);
      principalGenerationRef.current += 1;
      setPrincipalGeneration(principalGenerationRef.current);
      principalIdRef.current = nextPrincipalId;
      useContentStore.getState().clearAuth();
      setState(INITIAL_STATE);
    }
  }, [user?.id]);

  useEffect(() => {
    controllerRef.current?.abort();
    const currentRequestGeneration = ++requestGenerationRef.current;
    setRequestGeneration(currentRequestGeneration);
    const principalId = user?.id ?? null;

    if (!activeRouteWorkspaceId || !principalId) {
      setState({ ...INITIAL_STATE, routeWorkspaceId: activeRouteWorkspaceId });
      useContentStore.getState().deactivateActivePartition();
      return;
    }

    const controller = new AbortController();
    controllerRef.current = controller;
    setState({
      status: "loading",
      routeWorkspaceId: activeRouteWorkspaceId,
      workspaces: [],
      selectedWorkspace: null,
      authorizationContext: null,
      error: null,
    });
    useContentStore.getState().deactivateActivePartition();

    const isCurrent = () =>
      !controller.signal.aborted &&
      requestGenerationRef.current === currentRequestGeneration &&
      principalIdRef.current === principalId;

    void (async () => {
      try {
        const workspaces = await api.workspace.list(controller.signal);
        if (!isCurrent()) return;

        const activeWorkspaces = workspaces.filter((workspace) => workspace.is_active);
        if (activeWorkspaces.length === 0) {
          setState({
            status: "empty",
            routeWorkspaceId: activeRouteWorkspaceId,
            workspaces,
            selectedWorkspace: null,
            authorizationContext: null,
            error: null,
          });
          return;
        }

        const selectedWorkspace = workspaces.find(
          (workspace) => workspace.id === activeRouteWorkspaceId,
        );
        if (!selectedWorkspace) {
          setState({
            status: "not-found",
            routeWorkspaceId: activeRouteWorkspaceId,
            workspaces,
            selectedWorkspace: null,
            authorizationContext: null,
            error: null,
          });
          return;
        }
        if (!selectedWorkspace.is_active) {
          setState({
            status: "forbidden",
            routeWorkspaceId: activeRouteWorkspaceId,
            workspaces,
            selectedWorkspace: null,
            authorizationContext: null,
            error: null,
          });
          return;
        }

        const authorizationContext = await api.workspace.authorizationContext(
          activeRouteWorkspaceId,
          controller.signal,
        );
        if (!isCurrent()) return;

        const identityMatches =
          authorizationContext.workspace.id === activeRouteWorkspaceId &&
          selectedWorkspace.id === activeRouteWorkspaceId;
        const contextAvailable = authorizationContext.availability !== "unavailable";
        const workspaceAvailable =
          authorizationContext.workspace.availability !== "unavailable" &&
          authorizationContext.workspace.is_active;
        const canViewContent = authorizationContext.permissions.includes("content:view");

        if (!identityMatches || !contextAvailable || !workspaceAvailable) {
          setState({
            status: "unavailable",
            routeWorkspaceId: activeRouteWorkspaceId,
            workspaces,
            selectedWorkspace: null,
            authorizationContext: null,
            error: null,
          });
          setAnnouncement("Workspace access could not be verified.");
          return;
        }
        if (!canViewContent) {
          setState({
            status: "forbidden",
            routeWorkspaceId: activeRouteWorkspaceId,
            workspaces,
            selectedWorkspace: null,
            authorizationContext: null,
            error: null,
          });
          return;
        }

        const descriptor: ContentPartitionDescriptor = {
          principalId,
          principalGeneration: principalGenerationRef.current,
          workspaceId: activeRouteWorkspaceId,
          requestGeneration: currentRequestGeneration,
        };
        useContentStore.getState().activatePartition(descriptor);
        setState({
          status: "ready",
          routeWorkspaceId: activeRouteWorkspaceId,
          workspaces,
          selectedWorkspace,
          authorizationContext,
          error: null,
        });
        const verifiedSwitch = switchingRef.current;
        if (verifiedSwitch?.workspaceId === activeRouteWorkspaceId) {
          switchingRef.current = null;
          setAnnouncement(`${verifiedSwitch.name} loaded`);
          requestAnimationFrame(() => switcherRef.current?.focus());
        }
      } catch (error) {
        if (!isCurrent()) return;
        if (switchingRef.current?.workspaceId === activeRouteWorkspaceId) {
          switchingRef.current = null;
        }
        setState({
          status: statusForError(error),
          routeWorkspaceId: activeRouteWorkspaceId,
          workspaces: [],
          selectedWorkspace: null,
          authorizationContext: null,
          error: error instanceof Error ? error.message : "Workspace access could not be checked.",
        });
      }
    })();

    return () => controller.abort();
  }, [activeRouteWorkspaceId, reloadGeneration, user?.id]);

  const switchWorkspace = useCallback(
    (workspaceId: string) => {
      const activeContentKey = useContentStore.getState().activePartitionKey;
      const activeContent = activeContentKey
        ? useContentStore.getState().partitions[activeContentKey]
        : null;
      if (
        useContentStore.getState().editor ||
        activeContent?.creating ||
        activeContent?.revising
      ) {
        setAnnouncement("Close the editor or wait for the save to finish before switching workspaces.");
        return;
      }
      const workspace = state.workspaces.find(
        (candidate) => candidate.id === workspaceId && candidate.is_active,
      );
      if (!workspace || workspaceId === activeRouteWorkspaceId) return;

      switchingRef.current = { workspaceId, name: workspace.name };
      setAnnouncement(`Switching to ${workspace.name}…`);
      controllerRef.current?.abort();
      requestGenerationRef.current += 1;
      setRequestGeneration(requestGenerationRef.current);
      clearExposedWorkspace("loading");
      resetAuthBoundState("workspace");
      router.push(`/workspaces/${encodeURIComponent(workspaceId)}/content`);
    },
    [activeRouteWorkspaceId, clearExposedWorkspace, router, state.workspaces],
  );

  const retry = useCallback(() => {
    controllerRef.current?.abort();
    requestGenerationRef.current += 1;
    setRequestGeneration(requestGenerationRef.current);
    clearExposedWorkspace(activeRouteWorkspaceId ? "loading" : "idle");
    setReloadGeneration((value) => value + 1);
  }, [activeRouteWorkspaceId, clearExposedWorkspace]);

  const exposedState = useMemo<WorkspaceState>(() => {
    if (state.routeWorkspaceId === activeRouteWorkspaceId) return state;
    return {
      ...state,
      status: activeRouteWorkspaceId ? "loading" : "idle",
      routeWorkspaceId: activeRouteWorkspaceId,
      selectedWorkspace: null,
      authorizationContext: null,
      error: null,
    };
  }, [activeRouteWorkspaceId, state]);

  const partitionDescriptor = useMemo<ContentPartitionDescriptor | null>(() => {
    if (
      exposedState.status !== "ready" ||
      !user ||
      !activeRouteWorkspaceId ||
      exposedState.selectedWorkspace?.id !== activeRouteWorkspaceId ||
      exposedState.authorizationContext?.workspace.id !== activeRouteWorkspaceId
    ) {
      return null;
    }
    return {
      principalId: user.id,
      principalGeneration,
      workspaceId: activeRouteWorkspaceId,
      requestGeneration,
    };
  }, [activeRouteWorkspaceId, exposedState, principalGeneration, requestGeneration, user]);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      ...exposedState,
      principalGeneration,
      requestGeneration,
      partitionDescriptor,
      isDegraded:
        exposedState.authorizationContext?.availability === "degraded" ||
        exposedState.authorizationContext?.brand.availability === "degraded",
      switcherRef,
      mutationPending,
      switchWorkspace,
      retry,
    }),
    [exposedState, mutationPending, partitionDescriptor, principalGeneration, requestGeneration, retry, switchWorkspace],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
    </WorkspaceContext.Provider>
  );
}

export function useWorkspaceContext() {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error("useWorkspaceContext must be used within WorkspaceProvider");
  }
  return context;
}
