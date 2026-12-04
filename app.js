import { pageParams } from "./modules/PageParams.js";

async function registerServiceWorker() {
    if ("serviceWorker" in navigator) {
        let rmswIsSet = pageParams.get("rmsw") !== null;
        try {
            let reg = await navigator.serviceWorker.getRegistration(`./sw.js`);
            if (rmswIsSet) {
                if (reg) {
                    await reg.unregister()
                }
                throw "rmsw set";
            } else {
                reg = await navigator.serviceWorker.register(`./sw.js`);
                await navigator.serviceWorker.ready;
            }
            openApp();
        } catch (err) {
            console.error(err);
            console.log("starting app without service worker");
            openApp();
        }
    } else {
        console.log("service worker not supported");
        console.log("starting app without service worker");
        openApp();
    }
}

registerServiceWorker();

async function openApp() {
    console.log("launching app")
    let gamestr = "./game.js";
    import(gamestr);
}