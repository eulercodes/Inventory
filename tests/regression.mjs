import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { readFileSync } from "node:fs";
import { readFile as readFileAsync } from "node:fs/promises";
import { join, extname, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const types = { ".html": "text/html", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json", ".css": "text/css", ".js": "text/javascript" };
const sample = JSON.parse(readFileSync(join(root, "LIBRARY.json"), "utf8"));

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
  await settle(page);
}

test("boots with the sample library and no console errors", async () => {
  const { context, page, errors } = await openApp();
  assert.equal(await cards(page), sample.items.length);
  assert.equal(await page.locator("#app-title").innerText(), sample.title);
  assert.deepEqual(errors, []);
  await context.close();
});

test("totals match the recorded baseline", async () => {
  const { context, page } = await openApp();
  assert.equal(await stat(page, "paid"), "936");
  assert.equal(await stat(page, "total"), "1,467.15");
  await context.close();
});

test("adds an item", async () => {
  const { context, page } = await openApp();
  await addItem(page, "Regression Lantern", 25, "Camping");
  assert.equal(await cards(page), sample.items.length + 1);
  assert.equal(await page.locator(".card .name-en", { hasText: "Regression Lantern" }).count(), 1);
  await context.close();
});

test("edits an item", async () => {
  const { context, page } = await openApp();
  await menuAction(page, "item-drill", "edit");
  await page.locator("#m-name").fill("Drill renamed");
  await page.locator("#m-save").click();
  await settle(page);
  assert.equal(await card(page, "item-drill").locator(".name-en").innerText(), "Drill renamed");
  await context.close();
});

test("deletes an item and undoes the deletion", async () => {
  const { context, page } = await openApp();
  await menuAction(page, "item-saw", "del");
  await page.locator("#confirm-ok").click();
  await settle(page);
  assert.equal(await cards(page), sample.items.length - 1);
  await page.keyboard.press("z");
  await settle(page);
  assert.equal(await cards(page), sample.items.length);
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
  assert.equal(exported.items.length, sample.items.length);
  assert.deepEqual(exported.categories, sample.categories);
  assert.equal(exported.items[0].id, sample.items[0].id);
  await context.close();

  const second = await openApp();
  await second.page.setInputFiles("#import-json-file", saved);
  await settle(second.page, 1000);
  if (await second.page.locator("#confirm-bg").isVisible()) await second.page.locator("#confirm-ok").click();
  await settle(second.page);
  assert.equal(await cards(second.page), sample.items.length);
  assert.equal(await stat(second.page, "total"), "1,467.15");
  await second.context.close();
});

test("offers an autosave after a reload and restores it", async () => {
  const { context, page } = await openApp();
  await menuAction(page, "item-drill", "edit");
  await page.locator("#m-name").fill("Autosaved drill");
  await page.locator("#m-save").click();
  await settle(page, 900);
  await page.reload();
  await page.locator("#confirm-bg").waitFor({ state: "visible" });
  assert.match(await page.locator("#confirm-message").innerText(), /auto-saved/);
  await page.locator("#confirm-ok").click();
  await settle(page, 900);
  assert.equal(await card(page, "item-drill").locator(".name-en").innerText(), "Autosaved drill");
  await context.close();
});

test("keeping the file discards the autosave", async () => {
  const { context, page } = await openApp();
  await menuAction(page, "item-drill", "edit");
  await page.locator("#m-name").fill("Discard me");
  await page.locator("#m-save").click();
  await settle(page, 900);
  await page.reload();
  await page.locator("#confirm-bg").waitFor({ state: "visible" });
  await page.locator("#confirm-cancel").click();
  await settle(page, 900);
  assert.equal(await card(page, "item-drill").locator(".name-en").innerText(), "Cordless Drill 18 V");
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
  await context.close();
});

test("rejects a malformed import and keeps current data", async () => {
  const { context, page } = await openApp();
  await page.setInputFiles("#import-json-file", join(root, "tests/fixtures/malformed.json"));
  await settle(page, 1000);
  assert.equal(await cards(page), sample.items.length);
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
  await card(page, "item-saw").locator(".bulk-check").check({ force: true });
  await card(page, "item-iron").locator(".bulk-check").check({ force: true });
  await page.locator("#bulk-delete-btn").click();
  await page.locator("#confirm-ok").click();
  await settle(page);
  assert.equal(await cards(page), sample.items.length - 2);
  await context.close();
});

test("toggles dark mode", async () => {
  const { context, page } = await openApp();
  await page.locator("#mode-toggle").click();
  await settle(page, 300);
  assert.equal(await page.evaluate(() => document.documentElement.dataset.mode), "dark");
  await context.close();
});

test("renders on a narrow viewport without horizontal overflow", async () => {
  const { context, page } = await openApp({ viewport: { width: 390, height: 844 } });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 1, `horizontal overflow of ${overflow}px`);
  assert.equal(await cards(page), sample.items.length);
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
