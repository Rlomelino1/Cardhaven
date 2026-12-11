import { readFileSync } from "node:fs";

// The Riftbound sets and their sizes come from index.html and the committed pools, so
// the weekly data refresh can add cards or sets without editing tests.
const repo = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), "utf8");
export const RB_SETS = [...repo("index.html")
  .matchAll(/\{ code:"([A-Z0-9]+)",\s*name:"([^"]*)",\s*pool:"\.\/(data\/[^"/]+)"/g)]
  .map(([, code, name, pool]) => ({ code, name, n: JSON.parse(repo(pool)).length }));
export const RB_CODES = RB_SETS.map(s => s.code);
export const RB_POOL = RB_SETS.reduce((n, s) => n + s.n, 0);
export const rbWithout = code => RB_CODES.filter(c => c !== code);
export const rbCardsWithout = code =>
  RB_POOL - RB_SETS.find(s => s.code === code).n;

export async function openApp(page, { hash = "", query = "" } = {}) {
  await page.route(/(^|\/\/)esm\.sh\//, route => route.abort());

  await page.addInitScript(() => {
    let wrapped;
    Object.defineProperty(window, "onCloudSession", {
      configurable: true,
      get: () => wrapped,
      set: (fn) => {
        wrapped = typeof fn === "function"
          ? (...a) => { window.__authReported = true; return fn(...a); }
          : fn;
      },
    });
  });
  // The bare address is the home page; tests open the deckbuilder unless told otherwise.
  // A second open in the same test must boot the app again, not just change the hash.
  if(page.url() !== "about:blank") await page.goto("about:blank");
  await page.goto("/" + query + (hash || (query ? "" : "#deckbuilder")));
  await page.waitForFunction(() => typeof POOL_READY !== "undefined" && POOL_READY, null, {
    timeout: 15_000,
  });

  await page.waitForFunction(() => window.__authReported === true, null,
    { timeout: 15_000, polling: 50 });
}

export async function openPokemon(page, { hash = "", collection = null } = {}) {
  await page.addInitScript(([col]) => {
    localStorage.setItem("ch.game", "pokemon");
    if (col) localStorage.setItem("rb.collection", col);
  }, [collection ? JSON.stringify(collection) : null]);
  await openApp(page, { hash });
  await page.waitForFunction(() => PIDX !== null);
}
