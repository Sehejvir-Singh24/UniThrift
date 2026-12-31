// UniThrift & UniMatch Web Push Service Worker

const DEFAULT_TITLE = "UniThrift & UniMatch";
const DEFAULT_BODY = "You have a new campus update!";
const DEFAULT_URL = "/unimatch";
const DEFAULT_ICON = "/assets/unithrift-app-icon.svg";
const DEFAULT_BADGE = "/assets/unithrift-app-icon.svg";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {};

  if (event.data) {
    try {
      payload = event.data.json() || {};
    } catch {
      try {
        const text = event.data.text();
        payload = text ? { body: text } : {};
      } catch {
        payload = {};
      }
    }
  }

  const title =
    typeof payload.title === "string" && payload.title.trim()
      ? payload.title.trim()
      : DEFAULT_TITLE;
  const body =
    typeof payload.body === "string" && payload.body.trim()
      ? payload.body.trim()
      : DEFAULT_BODY;
  const url =
    typeof payload.url === "string" && payload.url.trim()
      ? payload.url.trim()
      : DEFAULT_URL;
  const icon =
    typeof payload.icon === "string" && payload.icon.trim()
      ? payload.icon.trim()
      : DEFAULT_ICON;
  const badge =
    typeof payload.badge === "string" && payload.badge.trim()
      ? payload.badge.trim()
      : DEFAULT_BADGE;
  const tag =
    typeof payload.tag === "string" && payload.tag.trim()
      ? payload.tag.trim()
      : undefined;

  const options = {
    body,
    icon,
    badge,
    data: { url },
  };

  if (tag) {
    options.tag = tag;
    options.renotify = true;
  }

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const rawUrl =
    (event.notification &&
      event.notification.data &&
      typeof event.notification.data.url === "string" &&
      event.notification.data.url.trim()) ||
    DEFAULT_URL;

  let targetUrl;
  try {
    targetUrl = new URL(rawUrl, self.location.origin).href;
  } catch {
    targetUrl = new URL(DEFAULT_URL, self.location.origin).href;
  }

  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      const matchingClient = windowClients.find((client) => {
        try {
          return new URL(client.url).origin === self.location.origin;
        } catch {
          return false;
        }
      });

      if (matchingClient) {
        try {
          if (
            "navigate" in matchingClient &&
            matchingClient.url !== targetUrl
          ) {
            const navigated = await matchingClient.navigate(targetUrl);
            if (navigated && "focus" in navigated) {
              return navigated.focus();
            }
          }
          if ("focus" in matchingClient) {
            return matchingClient.focus();
          }
        } catch {
          if ("focus" in matchingClient) {
            return matchingClient.focus();
          }
        }
      }

      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })()
  );
});
