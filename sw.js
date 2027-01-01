/* Rezyme.al service worker: shows push notifications and opens the right page when one is tapped. */
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener("push", function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { b: e.data ? e.data.text() : "" }; }
  var url = typeof d.u === "string" && /^(\/|https:\/\/)/.test(d.u) ? d.u : "/";
  e.waitUntil(self.registration.showNotification(String(d.t || "Rezyme.al").slice(0, 80), {
    body: String(d.b || "").slice(0, 200),
    icon: "/img/brand/apple-touch-icon.png",
    badge: "/img/brand/favicon-32.png",
    data: { url: url },
    tag: d.g ? String(d.g).slice(0, 40) : undefined
  }));
});
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var url = new URL((e.notification.data && e.notification.data.url) || "/", self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) { if (list[i].url === url && "focus" in list[i]) return list[i].focus(); }
    return self.clients.openWindow(url);
  }));
});
