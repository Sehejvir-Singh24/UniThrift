"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { isProfileComplete } from "@/lib/constants";

function isProtectedPath(pathname: string | null): boolean {
  if (!pathname) return false;
  if (pathname === "/unimatch" || pathname.startsWith("/unimatch/")) {
    return true;
  }
  if (
    pathname === "/marketplace/sell" ||
    pathname.startsWith("/marketplace/sell/")
  ) {
    return true;
  }
  if (pathname === "/inbox" || pathname.startsWith("/inbox/")) {
    return true;
  }
  return false;
}

export function VerificationGuard({ children }: { children: React.ReactNode }) {
  const { user, profile, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const shouldEnforce =
    !loading &&
    Boolean(user) &&
    Boolean(profile) &&
    profile?.role !== "admin" &&
    isProtectedPath(pathname);

  let redirectTarget: string | null = null;
  if (shouldEnforce && profile) {
    if (!isProfileComplete(profile)) {
      redirectTarget = "/onboarding";
    } else if (!profile.is_verified) {
      redirectTarget = "/verify";
    }
  }

  useEffect(() => {
    if (redirectTarget) {
      router.replace(redirectTarget);
    }
  }, [redirectTarget, router]);

  if (redirectTarget) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        <p className="text-sm font-medium text-slate-600">
          {redirectTarget === "/onboarding"
            ? "Redirecting to Campus Profile setup..."
            : "Redirecting to Student Verification..."}
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
