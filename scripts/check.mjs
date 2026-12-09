import { readFileSync, existsSync } from "node:fs";
import { Script } from "node:vm";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const problems = [];
const fail = (msg) => problems.push(msg);

const html = read("index.html");
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
if (scripts.length !== 1) fail(`index.html: expected 1 inline script, found ${scripts.length}`);
scripts.forEach((code, i) => {
  try {
    new Script(code, { filename: `index.html#script${i}` });
  } catch (e) {
    fail(`index.html: script does not parse: ${e.message}`);
  }
});

if (/<!--/.test(html)) fail("index.html: contains an HTML comment");
const styles = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]);
if (styles.some((c) => /\/\*/.test(c))) fail("index.html: contains a CSS comment");
if (scripts.some((c) => /^\s*\/\/|^\s*\/\*/m.test(c))) fail("index.html: contains a script comment");
if (/[ \t]+$/m.test(html)) fail("index.html: trailing whitespace");
if (!html.endsWith("\n")) fail("index.html: missing final newline");
if (!html.includes("__SITE_URL__")) fail("index.html: __SITE_URL__ placeholder missing");

const fileVersion = Number((html.match(/const FILE_VERSION = (\d+);/) || [])[1]);
if (!fileVersion) fail("index.html: FILE_VERSION not found");

function checkLibrary(path) {
  let lib;
  try {
    lib = JSON.parse(read(path));
  } catch (e) {
    return fail(`${path}: invalid JSON: ${e.message}`);
  }
  if (lib.version !== fileVersion) fail(`${path}: version ${lib.version} does not match FILE_VERSION ${fileVersion}`);
  if (!Array.isArray(lib.categories) || !Array.isArray(lib.items)) return fail(`${path}: categories and items must be arrays`);
  const ids = new Set();
  const methods = new Set((lib.paymentMethods || []).map((m) => m.id));
  for (const it of lib.items) {
    if (!it.id || ids.has(it.id)) fail(`${path}: missing or duplicate item id "${it.id}"`);
    ids.add(it.id);
    if (!lib.categories.includes(it.category)) fail(`${path}: item ${it.id} uses unknown section "${it.category}"`);
    for (const img of it.images || []) {
      if (!/^(https?:|data:)/.test(img) && !existsSync(join(root, img))) fail(`${path}: missing image ${img}`);
    }
    for (const m of (it.purchase && it.purchase.bnpl) || []) {
      if (!methods.has(m)) fail(`${path}: item ${it.id} references unknown payment method ${m}`);
    }
  }
}
checkLibrary("LIBRARY.json");
checkLibrary("examples/LIBRARY.sample.json");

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
