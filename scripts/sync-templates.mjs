// Copies the template dataset (../templates/*.json) into src/data/templates/
// so the app imports it as ordinary modules. Runs before dev, build and test.
// Paths are resolved from this file, so it works from any working directory.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const source = path.resolve(here, "..", "..", "templates");
const target = path.resolve(here, "..", "src", "data", "templates");

if (!fs.existsSync(source)) {
  if (fs.existsSync(path.join(target, "index.json"))) {
    console.warn(`sync-templates: ${source} not found; using the existing copy in ${target}`);
    process.exit(0);
  }
  console.error(
    `sync-templates: template dataset not found at ${source}.\n` +
      "Build the app from a full checkout of the repository (it needs the templates/ folder).",
  );
  process.exit(1);
}

fs.rmSync(target, { recursive: true, force: true });
fs.mkdirSync(target, { recursive: true });
const files = fs.readdirSync(source).filter((f) => f.endsWith(".json"));
for (const f of files) fs.copyFileSync(path.join(source, f), path.join(target, f));
console.log(`sync-templates: copied ${files.length} files to src/data/templates`);
