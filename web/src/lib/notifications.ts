import { SUPABASE_ANON_KEY, SUPABASE_URL, supabase } from "./supabase";

const FALLBACK_VAPID_PUBLIC_KEY =
  "BBwmfded5YX2xQRIakhE-H9i5a01dB2xE8ndQL71ppmgfxAkxDp56XP6YD0oFd0kqGwPJv5tWJrT4vxnHsFfqVQ";

export const VAPID_PUBLIC_KEY =
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || FALLBACK_VAPID_PUBLIC_KEY;

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64Url(buffer: ArrayBuffer | null): string {
  if (!buffer) return "";
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window
    .btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function detectPlatform(): string {
  if (typeof navigator === "undefined") return "web";
  const ua = navigator.userAgent || "";
  if (/iPad|iPhone|iPod/i.test(ua)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

function extractNotificationId(rpcData: unknown): string | null {
  if (typeof rpcData === "string" && rpcData.trim().length > 0) {
    return rpcData.trim();
  }
  if (Array.isArray(rpcData) && rpcData.length > 0) {
    return extractNotificationId(rpcData[0]);
  }
  if (rpcData && typeof rpcData === "object") {
    const record = rpcData as Record<string, unknown>;
    if (
      typeof record.notification_id === "string" &&
      record.notification_id.trim().length > 0
    ) {
      return record.notification_id.trim();
    }
    if (typeof record.id === "string" && record.id.trim().length > 0) {
      return record.id.trim();
    }
  }
  return null;
}

export function isPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof navigator !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function getPushPermission(): NotificationPermission | "unsupported" {
  if (!isPushSupported()) return "unsupported";
  return Notification.permission;
}

export async function getExistingPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  try {
    const registration =
      (await navigator.serviceWorker.getRegistration("/sw.js")) ??
      (await navigator.serviceWorker.getRegistration());
    if (!registration?.pushManager) return null;
    return await registration.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function subscribeToWebPush(
  userId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isPushSupported()) {
    return {
      ok: false,
      error: "Web push notifications are not supported in this browser.",
    };
  }

  if (!userId) {
    return { ok: false, error: "You must be signed in to enable notifications." };
  }

  try {
    const registration = await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
    });
    await navigator.serviceWorker.ready;

    const permission =
      Notification.permission === "granted"
        ? "granted"
        : await Notification.requestPermission();

    if (permission !== "granted") {
      return {
        ok: false,
        error:
          permission === "denied"
            ? "Notifications are blocked in your browser settings."
            : "Notification permission was dismissed.",
      };
    }

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
    }

    const subJson = subscription.toJSON();
    const endpoint = subscription.endpoint || subJson.endpoint || "";
    const p256dh =
      subJson.keys?.p256dh ||
      arrayBufferToBase64Url(subscription.getKey("p256dh"));
    const auth =
      subJson.keys?.auth ||
      arrayBufferToBase64Url(subscription.getKey("auth"));

    if (!endpoint || !p256dh || !auth) {
      return {
        ok: false,
        error: "Could not read push subscription keys from browser.",
      };
    }

    const nowIso = new Date().toISOString();

    const { error: subError } = await supabase
      .from("push_subscriptions")
      .upsert(
        {
          user_id: userId,
          endpoint,
          p256dh,
          auth,
          user_agent: navigator.userAgent,
          platform: detectPlatform(),
          updated_at: nowIso,
        },
        { onConflict: "user_id,endpoint" }
      );

    if (subError) {
      return { ok: false, error: subError.message };
    }

    const { error: prefError } = await supabase
      .from("notification_preferences")
      .upsert(
        {
          user_id: userId,
          push_enabled: true,
          updated_at: nowIso,
        },
        { onConflict: "user_id" }
      );

    if (prefError) {
      return { ok: false, error: prefError.message };
    }

    return { ok: true };
  } catch (err) {
    const raw =
      err instanceof Error
        ? err.message
        : "Failed to subscribe to push notifications.";
    if (raw.toLowerCase().includes("push service error")) {
      return {
        ok: false,
        error:
          "Your browser blocked the push service. In Brave, turn ON 'Use Google services for push messaging' at brave://settings/privacy (then relaunch), or use Chrome/Edge.",
      };
    }
    return { ok: false, error: raw };
  }
}

export async function unsubscribeFromWebPush(userId: string): Promise<void> {
  if (!userId) return;

  let endpoint: string | null = null;
  const subscription = await getExistingPushSubscription();
  if (subscription) {
    endpoint = subscription.endpoint;
    try {
      await subscription.unsubscribe();
    } catch {
      // Proceed to clear server records even if browser unsubscribe fails
    }
  }

  if (endpoint) {
    await supabase
      .from("push_subscriptions")
      .delete()
      .eq("user_id", userId)
      .eq("endpoint", endpoint);
  }

  await supabase.from("notification_preferences").upsert(
    {
      user_id: userId,
      push_enabled: false,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );
}

export async function triggerTestNotification(): Promise<{
  ok: boolean;
  pushSent?: boolean;
  emailSent?: boolean;
  error?: string;
}> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      return {
        ok: false,
        error: "Please sign in before sending a test notification.",
      };
    }

    const { data: rpcData, error: rpcError } = await supabase.rpc(
      "send_test_notification"
    );

    if (rpcError) {
      return { ok: false, error: rpcError.message };
    }

    const notificationId = extractNotificationId(rpcData);
    if (!notificationId) {
      return {
        ok: false,
        error: "Test notification was created without a valid notification ID.",
      };
    }

    const res = await fetch(
      `${SUPABASE_URL}/functions/v1/dispatch-notification`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
          apikey: SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({ notification_id: notificationId }),
      }
    );

    const payload = (await res.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;

    if (!res.ok) {
      return {
        ok: false,
        error:
          (typeof payload.error === "string" && payload.error) ||
          `Notification dispatch failed (${res.status}).`,
      };
    }

    const pushSent =
      typeof payload.pushSent === "boolean"
        ? payload.pushSent
        : typeof payload.push_sent === "boolean"
          ? payload.push_sent
          : typeof payload.pushCount === "number"
            ? payload.pushCount > 0
            : typeof payload.push_count === "number"
              ? payload.push_count > 0
              : undefined;

    const emailSent =
      typeof payload.emailSent === "boolean"
        ? payload.emailSent
        : typeof payload.email_sent === "boolean"
          ? payload.email_sent
          : undefined;

    return {
      ok: true,
      pushSent,
      emailSent,
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Unable to send test notification.";
    return { ok: false, error: message };
  }
}
