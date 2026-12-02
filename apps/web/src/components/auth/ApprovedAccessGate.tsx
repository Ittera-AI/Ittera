"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ROUTES } from "@/lib/routes";
import { supabase } from "@/lib/supabase";

/*
 * Browser-side gate for pages that need an approved account (the product and
 * onboarding). Nothing inside renders until the session and the waitlist
 * approval are confirmed: signed-out visitors go home, signed-in but unapproved
 * accounts go to the waitlist status page.
 *
 * This only decides what the browser shows. The data itself is protected on the
 * server: product API routes refuse unapproved accounts (require_product_access).
 */
export default function ApprovedAccessGate({ children }: { children: ReactNode }) {
  const {
    user,
    sessionLoading,
    hasWorkspaceAccess,
    workspaceAccessChecked,
    workspaceAccessLoading,
  } = useAuth();
  const router = useRouter();
  const [sessionProbe, setSessionProbe] = useState<"idle" | "has-session" | "no-session">("idle");

  useEffect(() => {
    if (sessionLoading || user) return;

    let cancelled = false;
    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (cancelled) return;
        setSessionProbe(session ? "has-session" : "no-session");
        if (!session) router.replace(ROUTES.home);
      })
      .catch(() => {
        if (cancelled) return;
        setSessionProbe("no-session");
        router.replace(ROUTES.home);
      });

    return () => {
      cancelled = true;
    };
  }, [user, sessionLoading, router]);

  useEffect(() => {
    if (!user || workspaceAccessLoading || !workspaceAccessChecked || hasWorkspaceAccess) return;
    router.replace(ROUTES.waitlistStatus);
  }, [hasWorkspaceAccess, router, user, workspaceAccessChecked, workspaceAccessLoading]);

  const sessionChecked = sessionLoading || Boolean(user) || sessionProbe !== "idle";
  const hasSupabaseSession = Boolean(user) || sessionProbe === "has-session";
  const waitingForUser = hasSupabaseSession && !user;
  const waitingForAccess = Boolean(user) && (!workspaceAccessChecked || workspaceAccessLoading);

  if (sessionLoading || !sessionChecked || waitingForUser || waitingForAccess) {
    return <GateScreen label={sessionLoading ? "Loading your workspace" : "Checking your access"} />;
  }

  if (!user || !hasWorkspaceAccess) return null;

  return <>{children}</>;
}

function GateScreen({ label }: { label: string }) {
  return (
    <div className="landing flex min-h-screen items-center justify-center px-6" role="status" aria-live="polite">
      <div className="w-full max-w-xs">
        <p className="t-xs">
          <span className="t-accent">●</span> {label}
        </p>
        <div className="mt-4 h-px w-full overflow-hidden bg-[var(--l-rule-soft)]">
          <div className="l-gate-bar h-px w-1/3 bg-[var(--l-accent-fill)]" />
        </div>
      </div>
    </div>
  );
}
