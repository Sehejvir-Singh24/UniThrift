"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Loader2, Settings, X } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { formatRelativeTime, supabase } from "@/lib/supabase";

interface AppNotification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type?: string | null;
  action_url?: string | null;
  is_read: boolean;
  created_at: string;
}

interface NotificationBellProps {
  tone?: "emerald" | "indigo" | "slate";
}

const TONE_STYLES = {
  emerald: {
    button:
      "border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:border-emerald-300 hover:bg-emerald-100/70",
    unreadBg: "bg-emerald-50/50 hover:bg-emerald-50",
    unreadDot: "bg-emerald-600",
    actionText: "text-emerald-700 hover:text-emerald-800",
    toastAccent: "border-emerald-200",
    toastIcon: "bg-emerald-100 text-emerald-700",
  },
  indigo: {
    button:
      "border-indigo-200 bg-indigo-50/70 text-indigo-800 hover:border-indigo-300 hover:bg-indigo-100/70",
    unreadBg: "bg-indigo-50/50 hover:bg-indigo-50",
    unreadDot: "bg-indigo-600",
    actionText: "text-indigo-700 hover:text-indigo-800",
    toastAccent: "border-indigo-200",
    toastIcon: "bg-indigo-100 text-indigo-700",
  },
  slate: {
    button:
      "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100",
    unreadBg: "bg-slate-50/90 hover:bg-slate-100/80",
    unreadDot: "bg-emerald-600",
    actionText: "text-emerald-700 hover:text-emerald-800",
    toastAccent: "border-slate-200",
    toastIcon: "bg-emerald-100 text-emerald-700",
  },
} as const;

export function NotificationBell({ tone = "slate" }: NotificationBellProps) {
  const { user } = useAuth();
  const router = useRouter();
  const styles = TONE_STYLES[tone];

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [toast, setToast] = useState<AppNotification | null>(null);
  const [mounted, setMounted] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback((item: AppNotification) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast(item);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 6000);
  }, []);

  useEffect(() => {
    setMounted(true);
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const userId = user?.id;
    if (!userId) {
      setNotifications([]);
      setOpen(false);
      dismissToast();
      return;
    }

    let active = true;
    setLoading(true);

    supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20)
      .then(({ data, error }) => {
        if (!active) return;
        if (!error && data) {
          setNotifications(data as AppNotification[]);
        }
        setLoading(false);
      });

    const channel = supabase
      .channel(`notifications-bell:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          if (!active) return;
          const incoming = payload.new as AppNotification;
          if (!incoming?.id) return;
          setNotifications((prev) =>
            [incoming, ...prev.filter((n) => n.id !== incoming.id)].slice(0, 20)
          );
          showToast(incoming);
        }
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [user?.id, showToast, dismissToast]);

  useEffect(() => {
    if (!open) return;

    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const markSingleRead = useCallback(
    async (item: AppNotification) => {
      if (!user || item.is_read) return;
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n))
      );
      await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", item.id)
        .eq("user_id", user.id);
    },
    [user]
  );

  const handleNotificationClick = useCallback(
    (item: AppNotification) => {
      void markSingleRead(item);
      setOpen(false);
      if (toast?.id === item.id) {
        dismissToast();
      }
      router.push(item.action_url || "/");
    },
    [markSingleRead, toast?.id, dismissToast, router]
  );

  const handleMarkAllRead = useCallback(async () => {
    if (!user || markingAll) return;
    const hasUnread = notifications.some((n) => !n.is_read);
    if (!hasUnread) return;

    setMarkingAll(true);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", user.id)
      .eq("is_read", false);
    setMarkingAll(false);
  }, [user, markingAll, notifications]);

  if (!user) return null;

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} unread)`
            : "Notifications"
        }
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${styles.button}`}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="fixed inset-x-3 top-[68px] mx-auto w-auto max-w-sm origin-top overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl ring-1 ring-slate-900/5 z-50 sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:mx-0 sm:w-96 sm:max-w-none sm:origin-top-right"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900">Notifications</h3>
              {unreadCount > 0 && (
                <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-bold text-red-600">
                  {unreadCount} new
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={unreadCount === 0 || markingAll}
              className={`inline-flex items-center gap-1 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${styles.actionText}`}
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </button>
          </div>

          {/* Scrollable List */}
          <div className="max-h-[min(360px,65vh)] overflow-y-auto divide-y divide-slate-100">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading notifications...
              </div>
            ) : notifications.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <div className="mx-auto mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                  <Bell className="h-5 w-5" />
                </div>
                <p className="text-sm font-semibold text-slate-700">
                  You&apos;re all caught up
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Connects, squad updates, offers, and alerts will show up here.
                </p>
              </div>
            ) : (
              notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNotificationClick(item)}
                  className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors ${
                    item.is_read
                      ? "bg-white hover:bg-slate-50"
                      : styles.unreadBg
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      item.is_read ? "bg-transparent" : styles.unreadDot
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p
                        className={`text-xs truncate ${
                          item.is_read
                            ? "font-semibold text-slate-700"
                            : "font-bold text-slate-900"
                        }`}
                      >
                        {item.title}
                      </p>
                      <span className="shrink-0 text-[10px] font-medium text-slate-400">
                        {formatRelativeTime(item.created_at)}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                      {item.message}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-2.5">
            <Link
              href="/profile#notifications"
              onClick={() => setOpen(false)}
              className={`flex items-center justify-center gap-1.5 text-xs font-semibold ${styles.actionText}`}
            >
              <Settings className="h-3.5 w-3.5" />
              Notification settings
            </Link>
          </div>
        </div>
      )}

      {/* Floating Bottom-Right Realtime Toast (portaled to body so header backdrop-blur never clips fixed positioning) */}
      {mounted &&
        toast &&
        createPortal(
          <div
            role="status"
            aria-live="polite"
            className={`fixed bottom-20 right-4 md:bottom-5 md:right-5 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border bg-white/95 p-3.5 shadow-2xl backdrop-blur-md ring-1 ring-slate-900/5 ${styles.toastAccent}`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${styles.toastIcon}`}
              >
                <Bell className="h-4 w-4" />
              </div>
              <button
                type="button"
                onClick={() => handleNotificationClick(toast)}
                className="min-w-0 flex-1 text-left group"
              >
                <p className="text-xs font-bold text-slate-900 truncate group-hover:underline">
                  {toast.title}
                </p>
                <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                  {toast.message}
                </p>
                <p
                  className={`mt-1.5 text-[11px] font-semibold ${styles.actionText}`}
                >
                  Click to open →
                </p>
              </button>
              <button
                type="button"
                onClick={dismissToast}
                aria-label="Dismiss notification"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
