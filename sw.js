// Hazard Watch service worker: shows push notifications from the alert worker.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

self.addEventListener("push", e => {
  let m = {};
  try { m = e.data ? e.data.json() : {}; } catch { m = { title: "Hazard Watch", body: e.data && e.data.text() }; }
  const urgent = m.severity === "Extreme" || m.severity === "Severe";
  e.waitUntil(self.registration.showNotification(m.title || "Weather alert", {
    body: m.body || "",
    tag: m.tag,
    icon: "icon.svg",
    badge: "icon.svg",
    requireInteraction: urgent,
    data: { url: m.url || self.registration.scope },
  }));
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const w of wins) if (w.url.startsWith(self.registration.scope)) { await w.navigate(url).catch(() => {}); return w.focus(); }
    return self.clients.openWindow(url);
  })());
});
