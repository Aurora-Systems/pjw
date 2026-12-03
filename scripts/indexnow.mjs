// Tell Bing (which powers ChatGPT search and Copilot), Yandex and other IndexNow engines that pages changed.
// Run after each deploy:  node scripts/indexnow.mjs   (reads the live sitemap; needs the key file deployed in public/)
const SITE = process.env.APP_PUBLIC_URL || "https://pocketjobs.co";
const KEY = "3b17f1196fdb4f71965f8ed7289e4085"; // public/3b17f1196fdb4f71965f8ed7289e4085.txt must contain exactly this key
const xml = await (await fetch(SITE + "/sitemap.xml")).text();
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).slice(0, 10000);
const host = new URL(SITE).host;
const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host, key: KEY, keyLocation: SITE + "/" + KEY + ".txt", urlList: urls }),
});
console.log("IndexNow:", res.status, res.statusText, "-", urls.length, "URLs submitted");
