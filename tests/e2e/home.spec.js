import { test, expect } from "@playwright/test";

// The bare address opens the home page; #deckbuilder and #collection are the app's two views,
// and deck and set links skip the home page.

const ready = page => page.waitForFunction(
  () => typeof POOL_READY !== "undefined" && POOL_READY, null, { timeout: 15_000 });

test("the bare address shows the home page, not the deckbuilder", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await expect(page.locator("#home")).toBeVisible();
  await expect(page.locator("#homeTitle")).toHaveText("Build decks and fill your binder");
  await expect(page.locator(".layout")).toBeHidden();
  await expect(page.locator("#setBar")).toBeHidden();
  await expect(page.locator(".vtab.on")).toHaveCount(0);
  // The before/after page is filled with nine cards on each side.
  await expect(page.locator("#homeBA .after img")).toHaveCount(9);
});

test("Start a deck opens the deckbuilder, and Back returns home", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.getByRole("button", { name: "Start a deck" }).click();
  await expect(page).toHaveURL(/#deckbuilder$/);
  await expect(page.locator("#results .tile").first()).toBeVisible();
  await expect(page.locator('.vtab[data-goview="deck"]')).toHaveClass(/on/);
  await page.goBack();
  await expect(page.locator("#home")).toBeVisible();
  await expect(page.locator(".layout")).toBeHidden();
});

test("the logo goes home without reloading the app", async ({ page }) => {
  await page.goto("/#collection");
  await ready(page);
  await page.evaluate(() => { window.__same = true; });
  await page.locator("#brandLink").click();
  await expect(page.locator("#home")).toBeVisible();
  expect(await page.evaluate(() => window.__same)).toBe(true);
  expect(new URL(page.url()).hash).toBe("");
});

test("a set page link skips the home page", async ({ page }) => {
  await page.goto("/?game=riftbound&set=OGN");
  await ready(page);
  await expect(page).toHaveURL(/\/#deckbuilder$/);
  await expect(page.locator("#home")).toBeHidden();
  await expect(page.locator("#results .tile").first()).toBeVisible();
});

test("a shared deck link skips the home page", async ({ page }) => {
  await page.goto("/?deck=riftbound.AAAAnotadeck");
  await ready(page);
  await expect(page).toHaveURL(/\/#deckbuilder$/);
  await expect(page.locator("#home")).toBeHidden();
});

test("picking Pokémon on the home page opens its deckbuilder", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.locator('.acc [data-a1="pokemon"]').click();
  await expect(page).toHaveURL(/#deckbuilder$/);
  await page.waitForFunction(() => ACTIVE_GAME === "pokemon" && POOL_READY, null, { timeout: 15_000 });
  await expect(page.locator("#gameLabel")).toHaveText("Pokémon TCG");
});

test("picking My Little Pony opens its collection", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.locator('.acc [data-a1="mlp"]').click();
  await expect(page).toHaveURL(/#collection$/);
  await page.waitForFunction(() => ACTIVE_GAME === "mlp", null, { timeout: 15_000 });
});

test("the sign-up box offers an account when signed out", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await expect(page.locator("#homeCta .ctaout")).toBeVisible();
  await expect(page.locator("#homeCta .ctain")).toBeHidden();
});

test.describe("with reduced motion", () => {
  test("the home page draws without animating or erroring", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto("/");
    await ready(page);
    await page.locator("#homeCta").scrollIntoViewIfNeeded();
    await expect(page.locator("#homeBA")).toHaveAttribute("style", /--pos:\s*50%/);
    expect(errors).toEqual([]);
    await ctx.close();
  });
});

test("the Set lists link stays a plain link, not a toggle", async ({ page }) => {
  await page.goto("/#collection");
  await ready(page);
  await page.getByRole("button", { name: "Deckbuilder" }).click();
  await expect(page.locator('a.vtab[href="/sets/"]')).not.toHaveAttribute("aria-pressed", /.*/);
});

test("a reload keeps the scroll position on the collection", async ({ page }) => {
  await page.goto("/#collection");
  await ready(page);
  await page.evaluate(() => scrollTo(0, 900));
  await page.reload();
  await ready(page);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
});

// The card close-up has its own history entry: Back closes it and stays on the page,
// and closing it any other way doesn't leave an extra Back step behind.
test("Back closes the card close-up and stays on the deckbuilder", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.getByRole("button", { name: "Start a deck" }).click();
  await expect(page).toHaveURL(/#deckbuilder$/);
  const tile = page.locator("#results .tile [data-a=openCard]").first();
  await tile.click();
  await expect(page.locator("#modal")).toHaveClass(/open/);
  await page.goBack();
  await expect(page.locator("#modal")).not.toHaveClass(/open/);
  await expect(page).toHaveURL(/#deckbuilder$/);
  await expect(page.locator(".layout")).toBeVisible();
  // Closing with the button removes the entry, so the next Back still goes home.
  await tile.click();
  await expect(page.locator("#modal")).toHaveClass(/open/);
  await page.locator("#modalBox .btn", { hasText: "Close" }).click();
  await expect(page.locator("#modal")).not.toHaveClass(/open/);
  await expect(page).toHaveURL(/#deckbuilder$/);
  await page.goBack();
  await expect(page.locator("#home")).toBeVisible();
});

test("closing the card close-up with Escape leaves no extra Back step", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.getByRole("button", { name: "Track my collection" }).click();
  await expect(page).toHaveURL(/#collection$/);
  await page.locator("#colResults [data-a=openCard], .colshelf [data-a=openCard]").first().click();
  await expect(page.locator("#modal")).toHaveClass(/open/);
  await page.keyboard.press("Escape");
  await expect(page.locator("#modal")).not.toHaveClass(/open/);
  await page.goBack();
  await expect(page.locator("#home")).toBeVisible();
});

test("Forward after Back opens the same card close-up again", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.getByRole("button", { name: "Start a deck" }).click();
  const tile = page.locator("#results .tile [data-a=openCard]").first();
  const id = await tile.getAttribute("data-a1");
  await tile.click();
  await expect(page.locator("#modal")).toHaveClass(/open/);
  await page.goBack();
  await expect(page.locator("#modal")).not.toHaveClass(/open/);
  await page.goForward();
  await expect(page.locator("#modal")).toHaveClass(/open/);
  expect(await page.locator("#modal").getAttribute("data-card")).toBe(id);
  // One Back closes it again, and the next goes home: no dead steps.
  await page.goBack();
  await expect(page.locator("#modal")).not.toHaveClass(/open/);
  await page.goBack();
  await expect(page.locator("#home")).toBeVisible();
});

test("a reload with the card close-up open keeps it open, and Back still closes it", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.getByRole("button", { name: "Start a deck" }).click();
  await page.locator("#results .tile [data-a=openCard]").first().click();
  await expect(page.locator("#modal")).toHaveClass(/open/);
  await page.reload();
  await ready(page);
  await expect(page.locator("#modal")).toHaveClass(/open/);
  await page.goBack();
  await expect(page.locator("#modal")).not.toHaveClass(/open/);
  await expect(page).toHaveURL(/#deckbuilder$/);
  await page.goBack();
  await expect(page.locator("#home")).toBeVisible();
});

test("closing and quickly opening another card leaves one history entry", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.getByRole("button", { name: "Start a deck" }).click();
  const tiles = page.locator("#results .tile [data-a=openCard]");
  await tiles.first().click();
  await expect(page.locator("#modal")).toHaveClass(/open/);
  const len = await page.evaluate(() => history.length);
  // Close and reopen in the same task, before the Back from closing has landed.
  await page.evaluate(() => {
    closeModal();
    document.querySelectorAll("#results .tile [data-a=openCard]")[1].click();
  });
  await expect(page.locator("#modal")).toHaveClass(/open/);
  await page.waitForTimeout(300);
  await expect(page.locator("#modal")).toHaveClass(/open/);
  expect(await page.evaluate(() => history.length)).toBe(len);
  await page.goBack();
  await expect(page.locator("#modal")).not.toHaveClass(/open/);
  await page.goBack();
  await expect(page.locator("#home")).toBeVisible();
});

test("an address rewritten while the close-up is open is kept after closing", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.getByRole("button", { name: "Start a deck" }).click();
  await page.locator("#results .tile [data-a=openCard]").first().click();
  await expect(page.locator("#modal")).toHaveClass(/open/);
  // What the sign-in return does: tidy the address in place.
  await page.evaluate(() => history.replaceState(history.state, "", "/?tidy=1#deckbuilder"));
  await page.locator("#modalBox .btn", { hasText: "Close" }).click();
  await expect(page.locator("#modal")).not.toHaveClass(/open/);
  await expect(page).toHaveURL(/\?tidy=1#deckbuilder$/);
  // No dead step: the next Back leaves the deckbuilder entry for the home entry.
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
});
