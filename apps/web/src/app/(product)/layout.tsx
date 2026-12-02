"use client";

import ApprovedAccessGate from "@/components/auth/ApprovedAccessGate";
import { WorkspaceProvider } from "@/context/WorkspaceContext";

/** Product routes (/dashboard, /create, …) need a signed-in, approved account. Route group folder: `(product)`. */
export default function ProductRoutesLayout({ children }: { children: React.ReactNode }) {
  return (
    <ApprovedAccessGate>
      <WorkspaceProvider>{children}</WorkspaceProvider>
    </ApprovedAccessGate>
  );
}
