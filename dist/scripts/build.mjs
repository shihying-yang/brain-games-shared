import fs from "node:fs";
import path from "node:path";
import { stripTypeScriptTypes } from "node:module";

const output = path.resolve(process.argv[2] ?? "dist");
fs.rmSync(output, { recursive: true, force: true });

for (const directory of ["src", "bin", "public", "seed", "scripts", "migrations"]) {
  if (!fs.existsSync(directory)) continue;
  fs.mkdirSync(path.join(output, directory), { recursive: true });
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const source = path.join(directory, entry.name);
    const targetName = entry.name.endsWith(".ts") ? entry.name.replace(/\.ts$/u, ".mjs") : entry.name;
    const target = path.join(output, directory, targetName);
    if (entry.name.endsWith(".ts")) {
      const code = fs.readFileSync(source, "utf8")
        .replaceAll(/from "([^"]+)\.ts"/gu, 'from "$1.mjs"');
      fs.writeFileSync(target, stripTypeScriptTypes(code, { mode: "strip" }).replaceAll(/[ \t]+$/gmu, ""));
    } else fs.copyFileSync(source, target);
  }
}

fs.copyFileSync("package.json", path.join(output, "package.json"));
console.log("Built " + output);
