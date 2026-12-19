const VERSION = "dev";
const CACHE = "inventory-" + VERSION;
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./favicon.svg", "./assets/icon-192.png", "./LIBRARY.json"];

async function precache() {
  const cache = await caches.open(CACHE);
  const wanted = new Set(SHELL);
  try {
    const res = await fetch("./index.html", { cache: "reload" });
    const html = await res.text();
    for (const m of html.matchAll(/(?:href|src)="([^"#?:]+\.(?:css|js|svg|png|webmanifest))"/g)) wanted.add("./" + m[1].replace(/^\.\//, ""));
  } catch (e) {
    wanted.add("./app.css");
    wanted.add("./app.js");
  }
  try {
    const lib = await (await fetch("./LIBRARY.json", { cache: "reload" })).json();
    const images = [];
    (lib.workspaces || []).forEach((ws) => (ws.items || []).forEach((it) => (it.images || []).forEach((src) => images.push(src))));
    images.filter((src) => typeof src === "string" && !/^(?:[a-z]+:|\/\/)/i.test(src)).slice(0, 200).forEach((src) => wanted.add("./" + src.replace(/^\.\//, "")));
  } catch (e) {
    wanted.add("./LIBRARY.json");
  }
  await Promise.all([...wanted].map(async (path) => {
    try {
      const res = await fetch(path, { cache: "reload" });
      if (res.ok) await cache.put(path, res);
    } catch (e) {
      return;
    }
  }));
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key !== CACHE && key.startsWith("inventory-")) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch (e) {
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    if (request.mode === "navigate") {
      const page = (await cache.match("./index.html")) || (await cache.match("./"));
      if (page) return page;
    }
    throw e;
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request, { ignoreSearch: true });
  const refresh = fetch(request).then((res) => {
    if (res.ok) cache.put(request, res.clone());
    return res;
  }).catch(() => null);
  if (hit) return hit;
  const res = await refresh;
  if (res) return res;
  return Response.error();
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate" || url.pathname.endsWith("/LIBRARY.json")) event.respondWith(networkFirst(request));
  else event.respondWith(staleWhileRevalidate(request));
});
