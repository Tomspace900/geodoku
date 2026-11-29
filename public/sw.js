// Service worker du rappel quotidien (#194). Il ne sert qu'au push : aucun
// cache, aucun gestionnaire `fetch`, la page reste servie par le réseau.
// Enregistré seulement quand le joueur s'abonne au rappel.

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = data.title || "Geodoku";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      // Android affiche toujours une grande icône à droite : sans `icon`,
      // Chrome en tire une lettre de l'adresse (« W » de www) sur fond gris.
      // Le logo dans un rond (le carré faisait gros), même en double de
      // l'icône de l'app à gauche. iOS l'ignore et prend l'icône de l'app.
      icon: "/notification-icon.png",
      // Petite icône de la barre d'état d'Android : une silhouette (seule la
      // transparence compte), sinon un carré plein.
      badge: "/notification-badge.png",
      tag: "daily-reminder",
      data: { url: data.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(
    event.notification.data?.url || "/",
    self.location.origin,
  );
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windows) => {
        const open = windows.find(
          (client) => new URL(client.url).origin === target.origin,
        );
        if (open) {
          return open.focus().then((client) => client.navigate(target.href));
        }
        return self.clients.openWindow(target.href);
      }),
  );
});
