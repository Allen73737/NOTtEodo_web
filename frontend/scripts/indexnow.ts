/**
 * Tells Bing, Yandex, Seznam, Naver and the other IndexNow engines about every page in the live sitemap.
 * Google does not take part: it reads the sitemap through Search Console.
 *   pnpm indexnow            all pages
 *   pnpm indexnow /faq /why  only these
 * The key is public by design: public/<key>.txt proves we own the site.
 */
import { readdirSync } from "node:fs";

const SITE = process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://") ? process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "") : "https://notteodo.netlify.app";

async function main() {
  const key = readdirSync("public").find((f) => /^[0-9a-f]{32}\.txt$/.test(f))?.slice(0, -4);
  if (!key) throw new Error("No IndexNow key file in public/.");
  const keyLocation = `${SITE}/${key}.txt`;
  const live = await fetch(keyLocation);
  if (!live.ok || (await live.text()).trim() !== key) throw new Error(`${keyLocation} is not live yet. Deploy first.`);

  const paths = process.argv.slice(2);
  const urlList = paths.length
    ? paths.map((p) => new URL(p, SITE).href)
    : [...(await (await fetch(`${SITE}/sitemap.xml`)).text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!);
  if (!urlList.length) throw new Error("The sitemap has no pages.");

  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(SITE).host, key, keyLocation, urlList }),
  });
  if (!res.ok) throw new Error(`IndexNow answered ${res.status}: ${await res.text()}`);
  console.log(`IndexNow accepted ${urlList.length} pages (HTTP ${res.status}).`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
