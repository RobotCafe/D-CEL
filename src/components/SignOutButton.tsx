"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { clientAuth } from "@/lib/firebase/client";

export function SignOutButton({ className = "btn-quiet" }: { className?: string }) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/session", { method: "DELETE" });
        try {
          await signOut(clientAuth());
        } catch {
          // The server session is already gone; the browser copy does not matter.
        }
        router.push("/");
        router.refresh();
      }}
    >
      Sign out
    </button>
  );
}
