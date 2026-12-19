import { readFileSync, existsSync, readdirSync } from "node:fs";
import { Script } from "node:vm";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { composeIndex } from "./build-html.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const problems = [];
const fail = (msg) => problems.push(msg);

const html = read("index.html");
if (html !== composeIndex()) fail("index.html is out of date: run npm run build:html");
if (/<!--/.test(html)) fail("index.html: contains an HTML comment");
if (/<style[\s>]/.test(html)) fail("index.html: contains an inline style block");
if (/<script(?![^>]*\ssrc=)[^>]*>/.test(html)) fail("index.html: contains an inline script");
if (!html.includes("__SITE_URL__")) fail("index.html: __SITE_URL__ placeholder missing");

const refs = [...html.matchAll(/(?:src|href)="((?:js|css)\/[^"]+)"/g)].map((m) => m[1]);
refs.forEach((ref) => { if (!existsSync(join(root, ref))) fail(`index.html: missing file ${ref}`); });
const jsFiles = readdirSync(join(root, "js")).filter((f) => f.endsWith(".js")).sort();
const cssFiles = readdirSync(join(root, "css")).filter((f) => f.endsWith(".css")).sort();
jsFiles.forEach((f) => { if (!refs.includes(`js/${f}`)) fail(`js/${f} is not loaded by index.html`); });
cssFiles.forEach((f) => { if (!refs.includes(`css/${f}`)) fail(`css/${f} is not linked by index.html`); });
const order = refs.filter((r) => r.startsWith("js/"));
if (order.join() !== order.slice().sort().join()) fail("scripts are not listed in filename order");

let combined = "";
jsFiles.forEach((f) => {
  const code = read(`js/${f}`);
  combined += code + "\n";
  try { new Script(code, { filename: `js/${f}` }); } catch (e) { fail(`js/${f}: ${e.message}`); }
  if (/^\s*\/\/|^\s*\/\*/m.test(code)) fail(`js/${f}: contains a comment`);
  if (/[ \t]+$/m.test(code)) fail(`js/${f}: trailing whitespace`);
});
try { new Script(combined, { filename: "all scripts" }); } catch (e) { fail(`scripts do not parse together: ${e.message}`); }
cssFiles.forEach((f) => {
  const code = read(`css/${f}`);
  if (/\/\*/.test(code)) fail(`css/${f}: contains a comment`);
  if (/[ \t]+$/m.test(code)) fail(`css/${f}: trailing whitespace`);
  if ((code.match(/\{/g) || []).length !== (code.match(/\}/g) || []).length) fail(`css/${f}: unbalanced braces`);
});

const worker = read("sw.js");
try { new Script(worker, { filename: "sw.js" }); } catch (e) { fail(`sw.js: ${e.message}`); }
if (!worker.includes('const VERSION = "dev";')) fail('sw.js: expected const VERSION = "dev"; for the build to replace');
if (/^\s*\/\/|^\s*\/\*/m.test(worker)) fail("sw.js: contains a comment");

const fileVersion = Number((combined.match(/const FILE_VERSION = (\d+);/) || [])[1]);
if (!fileVersion) fail("FILE_VERSION not found");

function checkLibrary(path, expectVersion) {
  let lib;
  try {
    lib = JSON.parse(read(path));
  } catch (e) {
    return fail(`${path}: invalid JSON: ${e.message}`);
  }
  if (expectVersion && lib.version !== fileVersion) fail(`${path}: version ${lib.version} does not match FILE_VERSION ${fileVersion}`);
  if (!Array.isArray(lib.workspaces) || !lib.workspaces.length) return fail(`${path}: workspaces must be a non-empty array`);
  const methods = new Set((lib.paymentMethods || []).map((m) => m.id));
  const wsIds = new Set();
  for (const ws of lib.workspaces) {
    if (!ws.id || wsIds.has(ws.id)) fail(`${path}: missing or duplicate workspace id "${ws.id}"`);
    wsIds.add(ws.id);
    const ids = new Set();
    for (const it of ws.items || []) {
      if (!it.id || ids.has(it.id)) fail(`${path}: missing or duplicate item id "${it.id}" in ${ws.name}`);
      ids.add(it.id);
      if (!(ws.categories || []).includes(it.category)) fail(`${path}: item ${it.id} uses unknown section "${it.category}"`);
      for (const img of it.images || []) {
        if (!/^(https?:|data:)/.test(img) && !existsSync(join(root, img))) fail(`${path}: missing image ${img}`);
      }
      for (const m of (it.purchase && it.purchase.bnpl) || []) {
        if (!methods.has(m)) fail(`${path}: item ${it.id} references unknown payment method ${m}`);
      }
    }
  }
  if (lib.activeWorkspace && !wsIds.has(lib.activeWorkspace)) fail(`${path}: activeWorkspace does not exist`);
}
checkLibrary("LIBRARY.json", true);
checkLibrary("examples/LIBRARY.sample.json", true);

const pkg = JSON.parse(read("package.json"));
const released = (read("CHANGELOG.md").match(/^## \[(\d+\.\d+\.\d+)\]/m) || [])[1];
if (!/^\d+\.\d+\.\d+$/.test(pkg.version || "")) fail("package.json: missing or invalid version");
else if (pkg.version !== released) fail(`package.json version ${pkg.version} does not match latest changelog release ${released}`);

try {
  const manifest = JSON.parse(read("manifest.webmanifest"));
  for (const icon of manifest.icons || []) {
    if (!existsSync(join(root, icon.src))) fail(`manifest.webmanifest: missing icon ${icon.src}`);
  }
} catch (e) {
  fail(`manifest.webmanifest: ${e.message}`);
}

for (const f of ["README.md", "LICENSE", "favicon.svg", "assets/social-preview.png", "assets/banner.svg", "404.html"]) {
  if (!existsSync(join(root, f))) fail(`missing file: ${f}`);
}

const readme = read("README.md");
for (const m of readme.matchAll(/\]\(((?!https?:|#|mailto:)[^)\s]+)\)/g)) {
  const target = m[1].split("#")[0];
  if (target && !existsSync(join(root, target))) fail(`README.md: broken link ${m[1]}`);
}
for (const m of readme.matchAll(/src="((?!https?:)[^"]+)"/g)) {
  if (!existsSync(join(root, m[1]))) fail(`README.md: missing image ${m[1]}`);
}

if (problems.length) {
  console.error(problems.map((p) => "x " + p).join("\n"));
  process.exit(1);
}
console.log("All checks passed.");
