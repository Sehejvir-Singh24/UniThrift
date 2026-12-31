"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Bell, Loader2 } from "lucide-react";
import { useAuth } from "./AuthProvider";
import {
  getExistingPushSubscription,
  getPushPermission,
  isPushSupported,
  subscribeToWebPush,
} from "@/lib/notifications";

const DISMISS_STORAGE_KEY = "ut_push_banner_dismissed";

function isEligiblePath(pathname: string | null): boolean {
  if (!pathname) return false;
  if (
    pathname === "/auth" ||
    pathname.startsWith("/auth/") ||
    pathname === "/onboarding" ||
    pathname.startsWith("/onboarding/") ||
    pathname === "/verify" ||
    pathname.startsWith("/verify/")
  ) {
    return false;
  }

  return (
    pathname === "/unimatch" ||
    pathname.startsWith("/unimatch/") ||
    pathname === "/marketplace" ||
    pathname.startsWith("/marketplace/") ||
    pathname === "/inbox" ||
    pathname.startsWith("/inbox/")
  );
}

export function PushOptInBanner() {
  const { user, loading } = useAuth();
  const pathname = usePathname();

  const [visible, setVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const eligibleRoute = isEligiblePath(pathname);

  useEffect(() => {
    let cancelled = false;

    async function evaluateVisibility() {
      if (loading || !user || !eligibleRoute) {
        setVisible(false);
        return;
      }

      if (!isPushSupported() || getPushPermission() !== "default") {
        setVisible(false);
        return;
      }

      try {
        if (window.localStorage.getItem(DISMISS_STORAGE_KEY) === "1") {
          setVisible(false);
          return;
        }
      } catch {
        // Ignore storage errors in restricted browsing contexts
      }

      const existing = await getExistingPushSubscription();
      if (cancelled) return;

      setVisible(!existing);
    }

    evaluateVisibility();

    return () => {
      cancelled = true;
    };
  }, [user, loading, eligibleRoute]);

  if (!visible || !user) return null;

  async function handleEnable() {
    if (!user || submitting) return;
    setSubmitting(true);
    setErrorMessage(null);

    const result = await subscribeToWebPush(user.id);
    setSubmitting(false);

    if (result.ok) {
      setVisible(false);
      return;
    }

    if (getPushPermission() !== "default") {
      setVisible(false);
      return;
    }

    setErrorMessage(result.error || "Could not enable notifications.");
  }

  function handleDismiss() {
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, "1");
    } catch {
      // Ignore storage errors
    }
    setVisible(false);
  }

  return (
    <div
      role="region"
      aria-label="Enable browser notifications"
      className="border-b border-indigo-100 bg-indigo-50/90"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-2.5 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-start gap-2.5 sm:items-center">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white sm:mt-0">
            <Bell className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-800 sm:text-sm">
              Turn on Chrome notifications so you never miss a teammate connect,
              squad invite, or buyer offer.
            </p>
            {errorMessage && (
              <p className="mt-0.5 text-xs font-medium text-rose-700">
                {errorMessage}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 pl-9 sm:pl-0">
          <button
            type="button"
            onClick={handleEnable}
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Enable Notifications
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            disabled={submitting}
            className="rounded-full px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-indigo-100/70 hover:text-slate-900 disabled:opacity-60"
          >
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
