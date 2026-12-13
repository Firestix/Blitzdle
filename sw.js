let swVersion = IS_PRODUCTION ? "v0.4.3b" : "DEVELOPMENT BUILD";;

let networkFirstMode = false;

let baseURL = location.pathname.split("sw.js")[0];

const precacheResources = [
    "app.js",
    "game.js",
    "favicon.ico",
    "icon.svg",
    "icon192.png",
    "icon512.png",
    "dialogs/credits.md",
    "dialogs/how_to_play.md",
    "wordlists/wordleblitz.txt",
    "wordlists/wordle.txt",
    "wordlists/wordlecommon.txt",
    "wordlists/CSW2104common.txt",
    "wordlists/CSW2104final.txt",
    "wordlists/CSW2106common.txt",
    "wordlists/CSW2106final.txt"
].map(v=>baseURL+v);

const allowedOrigins = [
    "https://fonts.googleapis.com",
    "https://fonts.gstatic.com",
    "https://cdnjs.cloudflare.com",
    "https://cdn.jsdelivr.net"
];

const networkOnlyResources = [
    "esbuild"
].map(v=>baseURL+v);

const cache = self.caches.open(swVersion);

async function cacheFirst(req) {
    console.log("cache first: ", req.url)
    const c = await cache;
    const cacheRes = await c.match(req);
    if (cacheRes) return cacheRes;
    try {
        const networkRes = await fetch(req);
        if (networkRes.ok) c.put(req,networkRes.clone());
        return networkRes;
    } catch (e) {
        console.error(e);
        return Response.error()
    }
}

async function cacheFirstWithRefresh(req) {
    console.log("cache first with refresh: ", req.url)
    const c = await cache;
    const fetchRes = fetch(req).then(async networkRes=>{
        if (networkRes.ok) c.put(req,networkRes.clone())
        return networkRes;
    });
    return (await c.match(req)) || (await fetchRes)
}

async function networkFirst(req) {
    console.log("network first: ", req.url)
    const c = await cache;
    try {
        const networkRes = await fetch(req);
        if (networkRes.ok) c.put(req,networkRes.clone());
        return networkRes;
    } catch (e) {
        const cacheRes = await c.match(req)
        return cacheRes || Response.error()
    }
}

async function networkOnly(req) {
    console.log("network only: ", req.url)
    try {
        return await fetch(req);
    } catch (e) {
        console.error(e);
        return Response.error()
    }
}

async function precache() {
    const c = await cache;
    return c.addAll(precacheResources);
}

async function removeCache(key) {
    await self.caches.delete(key);
    console.log(`removed cache ${key}`);
}

async function removeOldCaches() {
    const keys = await self.caches.keys();
    console.log(keys)
    const toDelete = keys.filter(key=>key !== swVersion);
    console.log(`removing ${toDelete.length} cache(s)`)
    await Promise.all(toDelete.map(removeCache))
}

self.addEventListener("fetch",(e)=>{
    if (networkFirstMode) {
        e.respondWith(networkFirst(e.request))
    } else {
        const url = new URL(e.request.url);
        if (url.origin === location.origin) {
            if (precacheResources.includes(url.pathname)) {
                e.respondWith(cacheFirst(e.request))
            } else if (networkOnlyResources.includes(url.pathname)) {
                e.respondWith(networkOnly(e.request))
            } else {
                e.respondWith(cacheFirstWithRefresh(e.request))
            }
        } else if (allowedOrigins.includes(url.origin)) {
            e.respondWith(cacheFirst(e.request))
        }
    }
})

self.addEventListener("install",(e)=>{
    console.log(`service worker ${swVersion} installing`)
    self.skipWaiting()
    e.waitUntil(precache())
})

self.addEventListener("activate",(e)=>{
    console.log(`service worker ${swVersion} activated`)
    e.waitUntil(Promise.all([clients.claim(),removeOldCaches()]))
})