import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = join(root, "src");

export function composeIndex() {
  const expand = (text, depth) => {
    if (depth > 8) throw new Error("include nesting is too deep");
    return text.replace(/<include src="([^"]+)"><\/include>\n?/g, (_, file) => {
      const part = readFileSync(join(srcDir, file), "utf8");
      const body = expand(part, depth + 1);
      return body.endsWith("\n") ? body : body + "\n";
    });
  };
  const out = expand(readFileSync(join(srcDir, "index.template.html"), "utf8"), 0);
  return out.replace(/[ \t]+$/gm, "").replace(/\n+$/, "\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(join(root, "index.html"), composeIndex());
  console.log("Composed index.html from src/partials");
}
