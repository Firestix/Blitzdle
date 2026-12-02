let queryData = [...location.search.matchAll(/[\?&]*([^=&]+)(?:=([^&=]+)|)/g)]
const queryVars = {};
for (let q of queryData) {
    queryVars[q[1]] = q[2];
}

let networkFirstMode = false;

if (queryVars.hasOwnProperty("rmsw")) {
    networkFirstMode = true;
    console.info("Service Worker operating in network first mode.")
}

let baseURL = location.pathname.split("sw.js")[0];

const precacheResources = [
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

const cache = self.caches.open(queryVars["v"]);

async function cacheFirst(req) {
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
    const c = await cache;
    const fetchRes = fetch(req).then(async networkRes=>{
        if (networkRes.ok) c.put(req,networkRes.clone())
        return networkRes;
    });
    return (await c.match(req)) || (await fetchRes)
}

async function networkFirst(req) {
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
    e.waitUntil(precache())
})