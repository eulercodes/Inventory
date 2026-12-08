import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { minify } from "html-minifier-terser";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const siteUrl = (process.env.SITE_URL || "").replace(/\/+$/, "");

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

for (const name of ["LIBRARY.json", "favicon.svg", "manifest.webmanifest", "404.html", ".nojekyll", "assets", "images"]) {
  if (existsSync(join(root, name))) cpSync(join(root, name), join(dist, name), { recursive: true });
}

const options = {
  collapseWhitespace: true,
  conservativeCollapse: true,
  removeComments: true,
  removeRedundantAttributes: true,
  minifyCSS: true,
  minifyJS: true
};

let html = readFileSync(join(root, "index.html"), "utf8");
html = siteUrl
  ? html.replaceAll("__SITE_URL__", siteUrl)
  : html.replace(/^.*__SITE_URL__.*\n/gm, "");
const out = await minify(html, options);
writeFileSync(join(dist, "index.html"), out);

console.log(`Built dist/index.html: ${Buffer.byteLength(html)} -> ${Buffer.byteLength(out)} bytes`);
