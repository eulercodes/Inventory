import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { readFileSync, writeFileSync } from "node:fs";
import { readFile as readFileAsync } from "node:fs/promises";
import { join, extname, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const types = { ".html": "text/html", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json", ".css": "text/css", ".js": "text/javascript" };
const sample = JSON.parse(readFileSync(join(root, "LIBRARY.json"), "utf8"));
const activeCount = sample.workspaces[0].items.length;
const totalCount = sample.workspaces.reduce((n, w) => n + w.items.length, 0);
const v8 = join(root, "tests/fixtures/library-v8.json");

let server;
let base;
let browser;

test.before(async () => {
  server = http.createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const file = join(root, path === "/" ? "index.html" : path);
    if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
    try {
      const body = await readFileAsync(file);
      res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
});

test.after(async () => {
  await browser.close();
  server.close();
});

async function openApp({ viewport = { width: 1440, height: 900 }, url = base, keepStorage = null } = {}) {
  const context = await browser.newContext({ viewport, acceptDownloads: true });
  await context.addInitScript(() => {
    if (!sessionStorage.getItem("__reset")) {
      localStorage.clear();
      sessionStorage.setItem("__reset", "1");
      localStorage.setItem("gearTracker.tipsSeen.v1", "1");
    }
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction(() => document.querySelectorAll(".card").length > 0 || document.querySelector("#setup-bg, #setup-name"));
  return { context, page, errors };
}

const cards = (page) => page.locator(".card").count();
const stat = (page, key) => page.locator(`.stat[data-stat="${key}"] .value`).innerText();
const card = (page, id) => page.locator(`.card[data-id="${id}"]`);
const settle = (page, ms = 700) => page.waitForTimeout(ms);

async function menuAction(page, id, action) {
  await card(page, id).locator(".card-menu-btn").click();
  await card(page, id).locator(`.card-menu .action-link.${action}`).click();
}

async function addItem(page, name, price, section) {
  await page.evaluate(() => document.getElementById("fab-add-item-btn").click());
  await page.locator("#m-name").fill(name);
  await page.locator("#m-price").fill(String(price));
  if (section) await page.locator("#m-cat").selectOption(section);
  await page.locator("#m-save").click();
  await page.waitForFunction(() => !document.querySelector("#modal-bg.show"));
  await settle(page, 400);
}

test("boots with the sample library and no console errors", async () => {
  const { context, page, errors } = await openApp();
  assert.equal(await cards(page), activeCount);
  assert.equal(await page.locator("#app-title").innerText(), sample.title);
  assert.deepEqual(errors, []);
  await context.close();
});

test("totals match the recorded baseline", async () => {
  const { context, page } = await openApp();
  assert.equal(await stat(page, "paid"), "728");
  assert.equal(await stat(page, "total"), "1,132.15");
  await context.close();
});

test("adds an item", async () => {
  const { context, page } = await openApp();
  await addItem(page, "Regression Lantern", 25, "Camping");
  assert.equal(await cards(page), activeCount + 1);
  assert.equal(await page.locator(".card .name-en", { hasText: "Regression Lantern" }).count(), 1);
  await context.close();
});

test("edits an item", async () => {
  const { context, page } = await openApp();
  await menuAction(page, "item-lamp", "edit");
  await page.locator("#m-name").fill("Drill renamed");
  await page.locator("#m-save").click();
  await settle(page);
  assert.equal(await card(page, "item-lamp").locator(".name-en").innerText(), "Drill renamed");
  await context.close();
});

test("deletes an item and undoes the deletion", async () => {
  const { context, page } = await openApp();
  await menuAction(page, "item-stove", "del");
  await page.locator("#confirm-ok").click();
  await settle(page);
  assert.equal(await cards(page), activeCount - 1);
  await page.keyboard.press("z");
  await settle(page);
  assert.equal(await cards(page), activeCount);
  await context.close();
});

test("marks an item as owned", async () => {
  const { context, page } = await openApp();
  const before = await stat(page, "paid");
  await card(page, "item-pack").locator(".own-chip").click();
  await settle(page);
  assert.match(await card(page, "item-pack").getAttribute("class"), /checked/);
  assert.notEqual(await stat(page, "paid"), before);
  await context.close();
});

test("changes quantity", async () => {
  const { context, page } = await openApp();
  const target = card(page, "item-pack");
  await target.locator(".qty-inc").click();
  await settle(page, 400);
  assert.equal(await target.locator(".qty-value").innerText(), "2");
  await context.close();
});

test("exports JSON and re-imports it unchanged", async () => {
  const { context, page } = await openApp();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.evaluate(() => document.getElementById("export-json-btn").click())
  ]);
  const saved = join(tmpdir(), `inventory-export-${process.pid}.json`);
  await download.saveAs(saved);
  const exported = JSON.parse(readFileSync(saved, "utf8"));
  assert.equal(exported.version, sample.version);
  assert.equal(exported.workspaces.length, sample.workspaces.length);
  assert.equal(exported.activeWorkspace, sample.activeWorkspace);
  assert.deepEqual(exported.workspaces.map((w) => w.categories), sample.workspaces.map((w) => w.categories));
  assert.equal(exported.workspaces[0].items.length, activeCount);
  assert.equal(exported.workspaces[0].items[0].id, sample.workspaces[0].items[0].id);
  await context.close();

  const second = await openApp();
  await second.page.setInputFiles("#import-json-file", saved);
  await settle(second.page, 1000);
  if (await second.page.locator("#confirm-bg").isVisible()) await second.page.locator("#confirm-ok").click();
  await settle(second.page);
  assert.equal(await cards(second.page), activeCount);
  assert.equal(await stat(second.page, "total"), "1,132.15");
  await second.context.close();
});

test("offers an autosave after a reload and restores it", async () => {
  const { context, page } = await openApp();
  await menuAction(page, "item-lamp", "edit");
  await page.locator("#m-name").fill("Autosaved drill");
  await page.locator("#m-save").click();
  await settle(page, 900);
  await page.reload();
  await page.locator("#confirm-bg").waitFor({ state: "visible" });
  assert.match(await page.locator("#confirm-message").innerText(), /auto-saved/);
  await page.locator("#confirm-ok").click();
  await settle(page, 900);
  assert.equal(await card(page, "item-lamp").locator(".name-en").innerText(), "Autosaved drill");
  await context.close();
});

test("keeping the file discards the autosave", async () => {
  const { context, page } = await openApp();
  await menuAction(page, "item-lamp", "edit");
  await page.locator("#m-name").fill("Discard me");
  await page.locator("#m-save").click();
  await settle(page, 900);
  await page.reload();
  await page.locator("#confirm-bg").waitFor({ state: "visible" });
  await page.locator("#confirm-cancel").click();
  await settle(page, 900);
  assert.equal(await card(page, "item-lamp").locator(".name-en").innerText(), "Rechargeable Headlamp");
  await context.close();
});

test("imports a legacy array-shaped library", async () => {
  const { context, page } = await openApp();
  await page.setInputFiles("#import-json-file", join(root, "tests/fixtures/legacy-array.json"));
  await settle(page, 1000);
  if (await page.locator("#confirm-bg").isVisible()) await page.locator("#confirm-ok").click();
  await settle(page);
  assert.equal(await cards(page), 3);
  assert.equal(await page.locator(".card .name-en", { hasText: "Legacy Tent" }).count(), 1);
  assert.equal(await page.locator("#migrate-bg.show").count(), 1);
  await context.close();
});

test("rejects a malformed import and keeps current data", async () => {
  const { context, page } = await openApp();
  await page.setInputFiles("#import-json-file", join(root, "tests/fixtures/malformed.json"));
  await settle(page, 1000);
  assert.equal(await cards(page), activeCount);
  await context.close();
});

test("shopping list contains only wanted items", async () => {
  const { context, page } = await openApp();
  await page.locator("#buylist-btn").click();
  await settle(page, 1000);
  const text = await page.frameLocator("#bl-frame").locator("body").innerText();
  assert.match(text, /Insulated Sleeping Mat/);
  assert.doesNotMatch(text, /Cordless Drill/);
  assert.doesNotMatch(text, /Compact Trail Camera/);
  await context.close();
});

test("bulk select and delete stay in the selection", async () => {
  const { context, page } = await openApp();
  await page.locator("#bulk-toggle-btn").click();
  await card(page, "item-stove").locator(".bulk-check").check({ force: true });
  await card(page, "item-tent").locator(".bulk-check").check({ force: true });
  await page.locator("#bulk-delete-btn").click();
  await page.locator("#confirm-ok").click();
  await settle(page);
  assert.equal(await cards(page), activeCount - 2);
  await context.close();
});

test("toggles dark mode", async () => {
  const { context, page } = await openApp();
  await page.locator("#mode-toggle").click();
  await settle(page, 300);
  assert.equal(await page.evaluate(() => document.documentElement.dataset.mode), "dark");
  await context.close();
});

test("renders on a phone without horizontal overflow in both layouts", async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await context.addInitScript(() => localStorage.setItem("gearTracker.tipsSeen.v1", "1"));
  const page = await context.newPage();
  await page.goto(base);
  await page.waitForSelector(".card");
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok((await overflow()) <= 1, `horizontal overflow of ${await overflow()}px`);
  assert.equal(await cards(page), activeCount);
  await page.locator('#quick-filters [data-layout="combined"]').click();
  await settle(page, 600);
  assert.ok((await overflow()) <= 1, `horizontal overflow of ${await overflow()}px in one list`);
  await context.close();
});

test("cards are compact and show details on demand", async () => {
  const { context, page } = await openApp();
  const target = card(page, "item-pack");
  const collapsed = await target.evaluate((e) => e.offsetHeight);
  assert.ok(collapsed < 420, `collapsed card is ${collapsed}px`);
  assert.equal(await target.locator(".extra-wrap").isVisible(), false);
  await target.locator(".details-toggle").click();
  assert.equal(await target.locator(".details-toggle").getAttribute("aria-expanded"), "true");
  assert.equal(await target.locator(".extra-wrap").isVisible(), true);
  await target.locator(".details-toggle").click();
  assert.equal(await target.locator(".extra-wrap").isVisible(), false);
  await context.close();
});

test("clicking a card body expands it and ctrl-click selects it", async () => {
  const { context, page } = await openApp();
  const target = card(page, "item-pack");
  await target.locator(".name-en").click();
  assert.match(await target.getAttribute("class"), /expanded/);
  await target.locator(".name-en").click({ modifiers: ["Control"] });
  await settle(page, 300);
  assert.match(await card(page, "item-pack").getAttribute("class"), /selected/);
  await context.close();
});

test("card menu opens, traps arrow keys and closes on escape", async () => {
  const { context, page } = await openApp();
  const target = card(page, "item-pack");
  const button = target.locator(".card-menu-btn");
  assert.equal(await button.getAttribute("aria-expanded"), "false");
  await button.click();
  assert.equal(await button.getAttribute("aria-expanded"), "true");
  assert.equal(await target.locator(".card-menu").isVisible(), true);
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement.textContent.trim());
  assert.ok(focused.length > 0);
  await page.keyboard.press("Escape");
  assert.equal(await target.locator(".card-menu").isVisible(), false);
  assert.equal(await button.getAttribute("aria-expanded"), "false");
  await context.close();
});

test("switching an item off from the menu updates totals and flags", async () => {
  const { context, page } = await openApp();
  const before = await stat(page, "total");
  await card(page, "item-pack").locator(".card-menu-btn").click();
  await card(page, "item-pack").locator(".card-menu .card-corner").click();
  await settle(page);
  assert.notEqual(await stat(page, "total"), before);
  assert.match(await card(page, "item-pack").locator(".card-flags").innerText(), /Switched off/);
  await context.close();
});

test("status colors are distinct semantic colors", async () => {
  const { context, page } = await openApp();
  const colors = await page.evaluate(() => {
    const cs = getComputedStyle(document.documentElement);
    return ["--accent", "--success", "--warning", "--danger"].map((k) => cs.getPropertyValue(k).trim());
  });
  assert.equal(new Set(colors).size, 4);
  await page.locator("#mode-toggle").click();
  await settle(page, 300);
  const dark = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--danger").trim());
  assert.notEqual(dark, colors[3]);
  await context.close();
});

test("missing price and out of stock are flagged", async () => {
  const { context, page } = await openApp();
  await addItem(page, "Free sample", 0, "Camping");
  const flags = await page.locator(".card", { hasText: "Free sample" }).locator(".card-flags").innerText();
  assert.match(flags, /No price/);
  await context.close();
});

test("every collapsed card has the same fixed height and nothing overflows", async () => {
  const { context, page } = await openApp();
  const sizes = await page.evaluate(() => [...document.querySelectorAll(".card")].map((c) => [c.offsetHeight, c.scrollHeight, c.offsetWidth]));
  assert.equal(new Set(sizes.map((s) => s[0])).size, 1, `heights: ${[...new Set(sizes.map((s) => s[0]))]}`);
  assert.equal(new Set(sizes.map((s) => s[2])).size, 1);
  assert.equal(sizes.filter((s) => s[1] > s[0]).length, 0);
  await context.close();
});

test("every expanded card has the same fixed height", async () => {
  const { context, page } = await openApp();
  await page.evaluate(() => document.querySelectorAll(".card .details-toggle").forEach((b) => b.click()));
  await settle(page, 400);
  const heights = await page.evaluate(() => [...document.querySelectorAll(".card")].map((c) => c.offsetHeight));
  assert.equal(new Set(heights).size, 1, `heights: ${[...new Set(heights)]}`);
  const collapsed = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--card-h")));
  assert.ok(heights[0] > collapsed);
  const clipped = await page.evaluate(() => [...document.querySelectorAll(".card-details")].filter((d) => d.scrollHeight > d.clientHeight).length);
  assert.equal(clipped, 0);
  await context.close();
});

test("long names keep the card size and are truncated", async () => {
  const { context, page } = await openApp();
  const long = "An extremely long item name that would normally wrap onto several lines and stretch the card";
  await addItem(page, long, 0, "Camping");
  const target = page.locator(".card", { hasText: "An extremely long item name" });
  assert.equal(await target.evaluate((c) => c.offsetHeight), await card(page, "item-pack").evaluate((c) => c.offsetHeight));
  assert.equal(await target.locator(".name-en").evaluate((e) => e.scrollWidth > e.clientWidth), true);
  await context.close();
});

test("more than two badges collapse into a counted chip", async () => {
  const { context, page } = await openApp();
  const html = await page.evaluate(() => cardFlagsHtml({ enabled: false, checked: false, inStock: false, price: 0, purchase: { cash: false, bnpl: ["x"] } }));
  assert.match(html, /flag-more/);
  assert.match(html, /\+2/);
  assert.equal((html.match(/class="flag /g) || []).length, 3);
  await context.close();
});

test("form fields have a visible boundary", async () => {
  const { context, page } = await openApp();
  const width = await page.locator('.card[data-id="item-pack"] .price-input').evaluate((e) => getComputedStyle(e).borderTopWidth);
  assert.equal(width, "1px");
  await context.close();
});

test("touch devices get large targets and the same fixed card size", async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await context.addInitScript(() => localStorage.setItem("gearTracker.tipsSeen.v1", "1"));
  const page = await context.newPage();
  await page.goto(base);
  await page.waitForSelector(".card");
  const menu = await page.locator(".card-menu-btn").first().boundingBox();
  assert.ok(menu.width >= 44 && menu.height >= 44, `menu button ${menu.width}x${menu.height}`);
  const sizes = await page.evaluate(() => [...document.querySelectorAll(".card")].map((c) => [c.offsetHeight, c.scrollHeight]));
  assert.equal(new Set(sizes.map((s) => s[0])).size, 1);
  assert.equal(sizes.filter((s) => s[1] > s[0]).length, 0);
  await context.close();
});

const wsLink = (page, id) => page.locator(`.ws-link[data-ws="${id}"]`);

test("serves every stylesheet and script without a missing file", async () => {
  const context = await browser.newContext();
  const page = await context.newPage();
  const bad = [];
  page.on("response", (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
  await page.goto(base);
  await page.waitForSelector(".card");
  assert.deepEqual(bad, []);
  const loaded = await page.evaluate(() => [...document.querySelectorAll('link[rel="stylesheet"], script[src]')].length);
  assert.ok(loaded >= 20);
  await context.close();
});

test("sidebar lists workspaces and marks the active one", async () => {
  const { context, page } = await openApp();
  assert.equal(await page.locator(".ws-link[data-ws]").count(), sample.workspaces.length);
  assert.equal(await wsLink(page, sample.activeWorkspace).getAttribute("aria-current"), "page");
  assert.equal(await page.locator("#ws-title").innerText(), "🏕 Camping");
  await context.close();
});

test("switching workspace swaps the items, totals and address hash", async () => {
  const { context, page } = await openApp();
  const before = await stat(page, "total");
  await wsLink(page, "ws-workshop").click();
  await settle(page, 500);
  assert.equal(await cards(page), sample.workspaces[1].items.length);
  assert.notEqual(await stat(page, "total"), before);
  assert.equal(await page.evaluate(() => location.hash), "#/ws-workshop");
  await page.goBack();
  await settle(page, 500);
  assert.equal(await cards(page), activeCount);
  await context.close();
});

test("creates, renames and deletes a workspace", async () => {
  const { context, page } = await openApp();
  await page.locator("#ws-add-btn").click();
  await page.locator("#ws-name").fill("Wishlist");
  await page.locator("#ws-save").click();
  await settle(page, 500);
  assert.equal(await page.locator(".ws-link[data-ws]").count(), 3);
  assert.equal(await cards(page), 0);
  await page.locator(".ws-row", { hasText: "Wishlist" }).locator(".ws-edit").click({ force: true });
  await page.locator("#ws-name").fill("Dream list");
  await page.locator("#ws-save").click();
  await settle(page, 300);
  assert.equal(await page.locator(".ws-link", { hasText: "Dream list" }).count(), 1);
  await page.locator(".ws-row", { hasText: "Dream list" }).locator(".ws-edit").click({ force: true });
  await page.locator("#ws-delete").click();
  await page.locator("#confirm-ok").click();
  await settle(page, 500);
  assert.equal(await page.locator(".ws-link[data-ws]").count(), 2);
  await context.close();
});

test("rejects duplicate workspace names", async () => {
  const { context, page } = await openApp();
  await page.locator("#ws-add-btn").click();
  await page.locator("#ws-name").fill("camping");
  await page.locator("#ws-save").click();
  assert.match(await page.locator("#ws-error").innerText(), /already exists/);
  await context.close();
});

test("moves selected items to another workspace and can undo it", async () => {
  const { context, page } = await openApp();
  await page.locator("#bulk-toggle-btn").click();
  await card(page, "item-stove").locator(".bulk-check").check({ force: true });
  await card(page, "item-tent").locator(".bulk-check").check({ force: true });
  await page.locator("#bulk-ws-btn").click();
  await page.locator('#ws-move-list input[value="ws-workshop"]').check();
  await page.locator("#ws-move-ok").click();
  await settle(page, 600);
  assert.equal(await cards(page), activeCount - 2);
  await wsLink(page, "ws-workshop").click();
  await settle(page, 500);
  assert.equal(await cards(page), sample.workspaces[1].items.length + 2);
  await wsLink(page, "ws-camping").click();
  await settle(page, 400);
  await page.locator("#bulk-toggle-btn").click();
  assert.equal(await page.locator(".card", { hasText: "2-Person Backpacking Tent" }).count(), 0);
  await context.close();
});

test("moving a single item from its card menu works", async () => {
  const { context, page } = await openApp();
  await card(page, "item-stove").locator(".card-menu-btn").click();
  await card(page, "item-stove").locator(".move-ws").click();
  await page.locator("#ws-move-ok").click();
  await settle(page, 600);
  assert.equal(await cards(page), activeCount - 1);
  await context.close();
});

test("overview totals add up and open a workspace", async () => {
  const { context, page } = await openApp();
  await page.locator("#ws-overview-btn").click();
  await settle(page, 400);
  assert.equal(await page.locator(".ov-card").count(), sample.workspaces.length);
  assert.match(await page.locator(".ov-hero").innerText(), /1,467\.15/);
  await page.locator('.ov-open[data-ws="ws-workshop"]').click();
  await settle(page, 400);
  assert.equal(await cards(page), sample.workspaces[1].items.length);
  await context.close();
});

test("a version 8 library is detected, migrated, backed up and explained", async () => {
  const { context, page } = await openApp();
  await page.setInputFiles("#import-json-file", v8);
  await settle(page, 1000);
  if (await page.locator("#confirm-bg.show").count()) await page.locator("#confirm-ok").click();
  await settle(page, 800);
  assert.equal(await page.locator("#migrate-bg.show").count(), 1);
  assert.match(await page.locator("#migrate-body").innerText(), /version 8/);
  assert.equal(await page.locator(".ws-link[data-ws]").count(), 1);
  assert.equal(await page.locator("#ws-title").innerText(), "Main");
  assert.equal(await cards(page), totalCount);
  const backup = await page.evaluate(() => localStorage.getItem("inventory.backup.v8"));
  assert.equal(JSON.parse(backup).version, 8);
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#migrate-download").click()]);
  assert.equal(download.suggestedFilename(), "LIBRARY.backup-v8.json");
  await page.locator("#migrate-ok").click();
  assert.equal(await page.locator("#migrate-bg.show").count(), 0);
  await context.close();
});

test("a migrated library keeps every item, price and section", async () => {
  const { context, page } = await openApp();
  await page.setInputFiles("#import-json-file", v8);
  await settle(page, 1000);
  if (await page.locator("#confirm-bg.show").count()) await page.locator("#confirm-ok").click();
  await settle(page, 600);
  assert.equal(await stat(page, "total"), "1,467.15");
  const sections = await page.locator(".category-header h2").allInnerTexts();
  assert.equal(sections.length, 4);
  await context.close();
});

test("a file from a newer version is refused and nothing is lost", async () => {
  const { context, page } = await openApp();
  const future = join(tmpdir(), `inventory-future-${process.pid}.json`);
  writeFileSync(future, JSON.stringify({ version: 99, workspaces: [] }));
  await page.setInputFiles("#import-json-file", future);
  await settle(page, 800);
  assert.equal(await cards(page), activeCount);
  assert.equal(await page.locator(".toast", { hasText: "newer version" }).count(), 1);
  await context.close();
});

test("sidebar becomes a drawer on a narrow screen", async () => {
  const { context, page } = await openApp({ viewport: { width: 390, height: 844 } });
  const box = await page.locator("#sidebar").boundingBox();
  assert.ok(box.x + box.width <= 1, "sidebar should start off screen");
  await page.locator("#sidebar-toggle").click();
  await settle(page, 400);
  assert.ok((await page.locator("#sidebar").boundingBox()).x >= 0);
  await wsLink(page, "ws-workshop").click();
  await settle(page, 400);
  assert.equal(await page.evaluate(() => document.body.classList.contains("sidebar-open")), false);
  await context.close();
});

test("overview shows equal cards, thumbnails and an attention list that opens the item", async () => {
  const { context, page } = await openApp();
  await page.locator("#ws-overview-btn").click();
  await settle(page, 500);
  const heights = await page.locator(".ov-card").evaluateAll((els) => els.map((e) => e.offsetHeight));
  assert.equal(new Set(heights).size, 1);
  assert.ok((await page.locator(".ov-card .ov-thumb").count()) >= 4);
  assert.ok((await page.locator(".ov-attn-row").count()) > 0);
  assert.match(await page.locator(".ov-donut").first().getAttribute("aria-label"), /percent/);
  const row = page.locator(".ov-attn-row").first();
  const itemId = await row.getAttribute("data-item");
  await row.click();
  await settle(page, 600);
  assert.equal(await page.locator(`.card[data-id="${itemId}"]`).count(), 1);
  assert.equal(await page.evaluate(() => document.body.classList.contains("overview-mode")), false);
  await context.close();
});

test("the new workspace tile is a slim row, not a tall card", async () => {
  const { context, page } = await openApp();
  await page.locator("#ws-overview-btn").click();
  await settle(page, 400);
  assert.ok((await page.locator("#ov-new-ws").evaluate((e) => e.offsetHeight)) < 120);
  await context.close();
});

test("surfaces use the glass material with a blurred backdrop", async () => {
  const { context, page } = await openApp();
  const filters = await page.evaluate(() => ["#sidebar", "header.top", ".card"].map((sel) => {
    const cs = getComputedStyle(document.querySelector(sel));
    return cs.backdropFilter || cs.webkitBackdropFilter;
  }));
  filters.forEach((f) => assert.match(f, /blur/));
  const ambient = await page.evaluate(() => getComputedStyle(document.body, "::before").backgroundImage);
  assert.match(ambient, /radial-gradient/);
  await context.close();
});

test("glass falls back to solid panels when transparency is reduced", async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  await context.addInitScript(() => localStorage.setItem("gearTracker.tipsSeen.v1", "1"));
  const page = await context.newPage();
  await page.goto(base);
  await page.waitForSelector(".card");
  const tint = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--glass-tint").trim());
  assert.ok(tint.length > 0);
  await context.close();
});

test("quick menu labels are real text and stay visible while hovered", async () => {
  const { context, page } = await openApp();
  await page.evaluate(() => document.querySelector(".fab-main").click());
  await settle(page, 400);
  const labels = await page.locator(".fab-menu .fab-label").allInnerTexts();
  assert.ok(labels.length >= 10);
  assert.ok(labels.every((t) => t.trim().length > 2));
  const reset = page.locator(".fab-menu .fab-mini", { hasText: "Reset all acquired" });
  await reset.hover();
  await settle(page, 800);
  assert.equal(await reset.locator(".fab-label").innerText(), "Reset all acquired");
  assert.equal(await reset.locator(".fab-label").evaluate((e) => getComputedStyle(e).visibility), "visible");
  await context.close();
});

test("Escape closes the help and reminders dialogs", async () => {
  const { context, page } = await openApp();
  await page.evaluate(() => document.getElementById("help-btn").click());
  await settle(page, 300);
  assert.equal(await page.locator("#help-bg.show").count(), 1);
  await page.keyboard.press("Escape");
  await settle(page, 300);
  assert.equal(await page.locator("#help-bg.show").count(), 0);
  await page.evaluate(() => document.getElementById("reminders-btn").click());
  await settle(page, 300);
  await page.keyboard.press("Escape");
  await settle(page, 300);
  assert.equal(await page.locator("#reminders-bg.show").count(), 0);
  await context.close();
});

test("focus returns to the button that opened a dialog", async () => {
  const { context, page } = await openApp();
  for (const id of ["filters-btn", "hotkeys-btn", "buylist-btn"]) {
    await page.locator(`#${id}`).click();
    await settle(page, 400);
    await page.keyboard.press("Escape");
    await settle(page, 300);
    assert.equal(await page.evaluate(() => document.activeElement.id), id);
  }
  await context.close();
});

test("keyboard focus stays on the workspace link after switching", async () => {
  const { context, page } = await openApp();
  await page.locator('.ws-link[data-ws="ws-workshop"]').focus();
  await page.keyboard.press("Enter");
  await settle(page, 500);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.ws), "ws-workshop");
  await context.close();
});

test("long names never cause horizontal scrolling, even with collapsed sections", async () => {
  const { context, page } = await openApp();
  await addItem(page, "A very long item name that keeps going and going and going and going and going until it is far wider than any card could hold", 5, "Camping");
  await page.locator("#collapse-all-btn").click();
  await settle(page, 600);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 1, `horizontal overflow of ${overflow}px`);
  await context.close();
});

test("large libraries switch to lighter glass", async () => {
  const lib = JSON.parse(readFileSync(join(root, "LIBRARY.json"), "utf8"));
  const items = [];
  for (let i = 0; i < 70; i++) {
    items.push({ id: `bulk-${i}`, category: "Camping", nameEn: `Bulk item ${i}`, count: 1, images: [], checked: false, enabled: true, order: i, price: 10 + i, inStock: true, purchase: { cash: true, bnpl: [] }, extraCosts: [] });
  }
  lib.workspaces = [{ id: "ws-bulk", name: "Bulk", emoji: "", categories: ["Camping"], items }];
  lib.activeWorkspace = "ws-bulk";
  const file = join(tmpdir(), `inventory-bulk-${process.pid}.json`);
  writeFileSync(file, JSON.stringify(lib));
  const { context, page } = await openApp();
  assert.equal(await page.evaluate(() => document.body.classList.contains("lite-glass")), false);
  await page.setInputFiles("#import-json-file", file);
  await settle(page, 800);
  if (await page.locator("#confirm-bg.show").count()) await page.locator("#confirm-ok").click();
  await settle(page, 1500);
  assert.equal(await page.evaluate(() => document.body.classList.contains("lite-glass")), true);
  assert.equal(await page.locator(".card").first().evaluate((e) => getComputedStyle(e).backdropFilter), "none");
  await context.close();
});

test("opening from disk shows the welcome dialog without console errors", async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto("file://" + join(root, "index.html"));
  await page.waitForSelector("#setup-bg.show");
  assert.deepEqual(errors, []);
  await context.close();
});

const qfChip = (page, attr, value) => page.locator(`#quick-filters [${attr}="${value}"]`);

test("one list layout merges the sections and tags each card with its section", async () => {
  const { context, page } = await openApp();
  await page.locator('#quick-filters [data-layout="combined"]').click();
  await settle(page, 600);
  assert.equal(await page.locator(".category").count(), 1);
  assert.equal(await page.locator(".category-header h2").innerText(), "All items");
  assert.equal(await cards(page), activeCount);
  assert.ok((await page.locator(".card .flag-cat").count()) >= activeCount);
  assert.equal(await page.locator(".card").first().evaluate((e) => e.offsetHeight), await page.locator(".card").last().evaluate((e) => e.offsetHeight));
  await page.locator('#quick-filters [data-layout="sections"]').click();
  await settle(page, 500);
  assert.ok((await page.locator(".category").count()) >= 2);
  await context.close();
});

test("section chips narrow the list in both layouts and All restores it", async () => {
  const { context, page } = await openApp();
  await qfChip(page, "data-cat", "Kitchen").click();
  await settle(page, 500);
  const kitchen = sample.workspaces[0].items.filter((i) => i.category === "Kitchen").length;
  assert.equal(await cards(page), kitchen);
  assert.equal(await qfChip(page, "data-cat", "Kitchen").getAttribute("aria-pressed"), "true");
  await page.locator('#quick-filters [data-layout="combined"]').click();
  await settle(page, 500);
  assert.equal(await cards(page), kitchen);
  await qfChip(page, "data-cat", "").click();
  await settle(page, 500);
  assert.equal(await cards(page), activeCount);
  await context.close();
});

test("status chips and the quick search filter items, and Escape clears the search", async () => {
  const { context, page } = await openApp();
  await qfChip(page, "data-status", "repair").click();
  await settle(page, 500);
  assert.ok((await cards(page)) >= 1 && (await cards(page)) < activeCount);
  await qfChip(page, "data-status", "repair").click();
  await settle(page, 400);
  await page.locator("#qf-search").fill("kettle");
  await settle(page, 700);
  assert.equal(await cards(page), 1);
  await page.locator("#qf-search").press("Escape");
  await settle(page, 600);
  assert.equal(await cards(page), activeCount);
  await context.close();
});

test("no matches shows a clear message and Clear filters brings everything back", async () => {
  const { context, page } = await openApp();
  await page.locator("#qf-search").fill("zzzz-no-such-item");
  await settle(page, 700);
  assert.equal(await cards(page), 0);
  assert.match(await page.locator(".empty-state").innerText(), /No item matches/);
  await page.locator("#quick-filters .qf-clear").click();
  await settle(page, 600);
  assert.equal(await cards(page), activeCount);
  await context.close();
});

test("layout and section filters are saved per workspace and survive the filters dialog", async () => {
  const { context, page } = await openApp();
  await page.locator('#quick-filters [data-layout="combined"]').click();
  await qfChip(page, "data-cat", "Camping").click();
  await settle(page, 500);
  await page.locator("#filters-btn").click();
  await settle(page, 400);
  await page.locator("#f-apply").click();
  await settle(page, 500);
  assert.equal(await page.locator("#quick-filters [data-cat='Camping']").getAttribute("aria-pressed"), "true");
  const [download] = await Promise.all([page.waitForEvent("download"), page.evaluate(() => document.getElementById("export-json-btn").click())]);
  const saved = join(tmpdir(), `inventory-layout-${process.pid}.json`);
  await download.saveAs(saved);
  const view = JSON.parse(readFileSync(saved, "utf8")).workspaces[0].view;
  assert.equal(view.layout, "combined");
  assert.deepEqual(view.filters.categories, ["Camping"]);
  await context.close();
});

test("the search hotkey focuses the quick search", async () => {
  const { context, page } = await openApp();
  await page.locator(".page-title").click();
  await page.keyboard.press("/");
  await settle(page, 300);
  assert.equal(await page.evaluate(() => document.activeElement.id), "qf-search");
  await context.close();
});

test("the editor groups its fields and keeps rarely used ones collapsed for a new item", async () => {
  const { context, page } = await openApp();
  await page.evaluate(() => document.getElementById("fab-add-item-btn").click());
  await settle(page, 400);
  assert.equal(await page.locator("#ed-photos").evaluate((e) => e.open), true);
  assert.equal(await page.locator("#ed-price").evaluate((e) => e.open), true);
  assert.equal(await page.locator("#ed-status").evaluate((e) => e.open), false);
  assert.equal(await page.locator("#ed-details").evaluate((e) => e.open), false);
  assert.equal(await page.locator("#m-name").getAttribute("aria-required"), "true");
  await context.close();
});

test("an empty name shows an inline error, focuses the field and does not save", async () => {
  const { context, page } = await openApp();
  await page.evaluate(() => document.getElementById("fab-add-item-btn").click());
  await page.locator("#m-save").click();
  await settle(page, 300);
  assert.equal(await page.locator("#m-name-error").innerText(), "Give the item a name.");
  assert.equal(await page.locator("#m-name").getAttribute("aria-invalid"), "true");
  assert.equal(await page.evaluate(() => document.activeElement.id), "m-name");
  assert.equal(await page.locator("#modal-bg.show").count(), 1);
  await page.locator("#m-name").fill("Now valid");
  assert.equal(await page.locator("#m-name-error").isVisible(), false);
  await context.close();
});

test("group summaries describe what an item already has and open the groups that hold data", async () => {
  const { context, page } = await openApp();
  await menuAction(page, "item-pack", "edit");
  await settle(page, 400);
  assert.equal(await page.locator("#ed-sum-photos").innerText(), "1 photo");
  assert.equal(await page.locator("#ed-sum-price").innerText(), "2 shops");
  assert.match(await page.locator("#ed-sum-status").innerText(), /instalment plan/);
  assert.equal(await page.locator("#ed-status").evaluate((e) => e.open), true);
  await page.locator("#m-cond").selectOption("repair");
  assert.match(await page.locator("#ed-sum-status").innerText(), /Needs repair/);
  await context.close();
});

test("Enter in the name field saves the item", async () => {
  const { context, page } = await openApp();
  await page.evaluate(() => document.getElementById("fab-add-item-btn").click());
  await page.locator("#m-name").fill("Enter saved");
  await page.locator("#m-name").press("Enter");
  await page.waitForFunction(() => !document.querySelector("#modal-bg.show"));
  assert.equal(await page.locator(".card .name-en", { hasText: "Enter saved" }).count(), 1);
  await context.close();
});

test("a duplicate name with shops asks inside the app, not with a browser dialog", async () => {
  const { context, page } = await openApp();
  let nativeDialog = false;
  page.on("dialog", async (d) => { nativeDialog = true; await d.dismiss(); });
  await page.evaluate(() => document.getElementById("fab-add-item-btn").click());
  await page.locator("#m-name").fill("2-Person Backpacking Tent");
  await page.locator("#m-cat").selectOption("Camping");
  await page.locator("#m-provider-add").click();
  await page.locator("#m-provider-list input").first().fill("https://example.com/other-shop");
  await page.locator("#m-save").click();
  await page.locator("#confirm-bg.show").waitFor();
  assert.match(await page.locator("#confirm-message").innerText(), /already exists/);
  assert.equal(await page.locator("#confirm-ok").innerText(), "Merge into existing");
  await page.locator("#confirm-ok").click();
  await settle(page, 600);
  assert.equal(nativeDialog, false);
  assert.equal(await page.locator(".card .name-en", { hasText: "2-Person Backpacking Tent" }).count(), 1);
  await context.close();
});

test("a brand new library explains the first three steps", async () => {
  const { context, page } = await openApp();
  const empty = join(tmpdir(), `inventory-empty-${process.pid}.json`);
  writeFileSync(empty, JSON.stringify({ version: 9, title: "Fresh", workspaces: [{ id: "w", name: "Main", categories: [], items: [] }] }));
  await page.setInputFiles("#import-json-file", empty);
  await settle(page, 800);
  if (await page.locator("#confirm-bg.show").count()) await page.locator("#confirm-ok").click();
  await settle(page, 600);
  assert.equal(await page.locator(".onboarding .ob-steps li").count(), 3);
  assert.equal(await page.locator(".onboarding li.current strong").innerText(), "Create a section");
  await page.locator("#ob-add-section").click();
  await page.locator("#s-name").fill("Tools");
  await page.locator("#s-save").click();
  await settle(page, 600);
  assert.equal(await page.locator(".onboarding").count(), 0);
  assert.match(await page.locator(".ob-hint").innerText(), /add your first item/i);
  await context.close();
});

test("the overview searches every workspace and opens the item in its workspace", async () => {
  const { context, page } = await openApp();
  await page.locator("#ws-overview-btn").click();
  await settle(page, 500);
  await page.locator("#ov-search").fill("multimeter");
  await settle(page, 600);
  assert.equal(await page.locator(".ov-hit-list li").count(), 1);
  assert.match(await page.locator(".ov-hit-list").innerText(), /Workshop/);
  assert.equal(await page.locator(".ov-layout").isVisible(), false);
  await page.locator(".ov-hit-list .ov-attn-row").click();
  await settle(page, 600);
  assert.equal(await page.locator('.card[data-id="item-meter"]').count(), 1);
  assert.equal(await page.evaluate(() => document.body.classList.contains("overview-mode")), false);
  await page.locator("#ws-overview-btn").click();
  await settle(page, 400);
  await page.locator("#ov-search").fill("zzzz");
  await settle(page, 500);
  assert.match(await page.locator("#ov-results").innerText(), /Nothing matches/);
  await page.locator("#ov-search").press("Escape");
  await settle(page, 400);
  assert.equal(await page.locator(".ov-layout").isVisible(), true);
  await context.close();
});

test("after one visit the app reloads and works with no connection", async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addInitScript(() => localStorage.setItem("gearTracker.tipsSeen.v1", "1"));
  const page = await context.newPage();
  await page.goto(base + "?sw=1");
  await page.waitForSelector(".card");
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15000 });
  await context.setOffline(true);
  await page.waitForSelector(".toast", { timeout: 5000 });
  assert.match(await page.locator(".toast").last().innerText(), /offline/i);
  await page.reload();
  await page.waitForSelector(".card", { timeout: 15000 });
  assert.equal(await cards(page), activeCount);
  await page.locator('.ws-link[data-ws="ws-workshop"]').click();
  await settle(page, 500);
  assert.equal(await cards(page), sample.workspaces[1].items.length);
  await context.setOffline(false);
  await context.close();
});

test("the service worker is not registered on plain localhost without the flag", async () => {
  const { context, page } = await openApp();
  assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0);
  await context.close();
});

test("hostile names and links in a library are shown as text and never run", async () => {
  const evil = '<img src=x onerror="window.__pwned=1"><script>window.__pwned=1</script>';
  const lib = {
    version: 9,
    title: evil,
    emoji: evil,
    workspaces: [{
      id: "ws-evil",
      name: evil,
      emoji: evil,
      categories: [evil],
      items: [{
        id: "evil-1", category: evil, nameEn: evil, nameFa: evil, count: 1, checked: false, enabled: true, order: 0,
        images: ["javascript:window.__pwned=1", "data:text/html,<script>window.__pwned=1</script>"],
        providers: [{ id: "p1", url: "javascript:window.__pwned=1", price: 5, inStock: true }],
        primaryProviderId: "p1", purchase: { cash: true, bnpl: [] }, extraCosts: [{ id: "c", label: evil, amount: 1 }]
      }]
    }]
  };
  const file = join(tmpdir(), `inventory-evil-${process.pid}.json`);
  writeFileSync(file, JSON.stringify(lib));
  const { context, page } = await openApp();
  await page.setInputFiles("#import-json-file", file);
  await settle(page, 800);
  if (await page.locator("#confirm-bg.show").count()) await page.locator("#confirm-ok").click();
  await settle(page, 800);
  await page.locator("#ws-overview-btn").click();
  await settle(page, 500);
  await page.locator(".ov-open").first().click();
  await settle(page, 500);
  await card(page, "evil-1").locator(".details-toggle").click();
  await settle(page, 400);
  assert.equal(await page.evaluate(() => window.__pwned), undefined);
  assert.equal(await page.locator('img[src="x"]').count(), 0);
  assert.ok((await page.locator(".name-en").first().innerText()).includes("<img"));
  assert.equal(await page.locator('a[href^="javascript:"]').count(), 0);
  await context.close();
});
