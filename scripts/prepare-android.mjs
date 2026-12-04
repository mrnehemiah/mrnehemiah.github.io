import { cp, mkdir, readdir } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const output = path.join(root, "www");
const excluded = new Set([
  ".git", ".github", "node_modules", "android", "www", "scripts",
  "package.json", "package-lock.json", "capacitor.config.json",
  "README.md", "LICENSE"
]);

await mkdir(output, { recursive: true });
for (const entry of await readdir(root, { withFileTypes: true })) {
  if (excluded.has(entry.name)) continue;
  const source = path.join(root, entry.name);
  const destination = path.join(output, entry.name);
  await cp(source, destination, { recursive: true, force: true });
}
console.log("Prepared ZUNE Marketplace web assets in ./www");
