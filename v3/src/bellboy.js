// The service worker of bell.js. It keeps nothing and answers for no file: a tap on what it wrote leads back into the game.
self.onnotificationclick = a => {
  a.notification.close()
  a.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(all => all[0]?.focus()))
}
