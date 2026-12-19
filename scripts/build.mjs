import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { minify } from "html-minifier-terser";
import { minify as minifyJs } from "terser";
import CleanCSS from "clean-css";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const siteUrl = (process.env.SITE_URL || "").replace(/\/+$/, "");

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

for (const name of ["LIBRARY.json", "favicon.svg", "manifest.webmanifest", "404.html", ".nojekyll", "assets", "images"]) {
  if (existsSync(join(root, name))) cpSync(join(root, name), join(dist, name), { recursive: true });
}

const source = readFileSync(join(root, "index.html"), "utf8");
const listed = (re) => [...source.matchAll(re)].map((m) => join(root, m[1]));
const cssFiles = listed(/<link rel="stylesheet" href="(css\/[^"]+)">/g);
const jsFiles = listed(/<script src="(js\/[^"]+)"><\/script>/g);

const css = cssFiles.map((f) => readFileSync(f, "utf8")).join("\n");
const cssOut = new CleanCSS({ level: 2 }).minify(css);
if (cssOut.errors.length) throw new Error(cssOut.errors.join("\n"));
writeFileSync(join(dist, "app.css"), cssOut.styles);

const js = jsFiles.map((f) => readFileSync(f, "utf8")).join("\n");
const jsOut = await minifyJs(js, { compress: true, mangle: { toplevel: false }, format: { comments: false } });
writeFileSync(join(dist, "app.js"), jsOut.code);

let html = source;
html = html.replace(/<link rel="stylesheet" href="css\/[^"]+">\n?/g, "");
html = html.replace("</head>", '<link rel="stylesheet" href="app.css">\n</head>');
html = html.replace(/<script src="js\/[^"]+"><\/script>\n?/g, "");
html = html.replace("</body>", '<script src="app.js"></script>\n</body>');
html = siteUrl ? html.replaceAll("__SITE_URL__", siteUrl) : html.replace(/^.*__SITE_URL__.*\n/gm, "");
const out = await minify(html, { collapseWhitespace: true, conservativeCollapse: true, removeComments: true, removeRedundantAttributes: true });
writeFileSync(join(dist, "index.html"), out);

const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const worker = readFileSync(join(root, "sw.js"), "utf8").replace('const VERSION = "dev";', `const VERSION = ${JSON.stringify(pkg.version)};`);
writeFileSync(join(dist, "sw.js"), worker);

console.log(`Built dist: html ${Buffer.byteLength(out)} B, css ${Buffer.byteLength(cssOut.styles)} B, js ${Buffer.byteLength(jsOut.code)} B`);
