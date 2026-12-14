import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { build } from "esbuild";
const read = (p) => readFileSync(p, "utf8");
const result = await build({
  entryPoints: ["src/app.js"],
  bundle: true,
  format: "iife",
  target: "es2022",
  write: false,
  minify: true,
  legalComments: "inline",
});
const notices = ["@zip.js/zip.js", "lucide"]
  .map((pkg) => pkg + "\n" + read("node_modules/" + pkg + "/LICENSE"))
  .join("\n");
const html = read("src/index.html")
  .replace("/*STYLE*/", () => read("src/style.css"))
  .replace(
    "/*JS*/",
    () =>
      "/*! Godot Mod Overlap · MPL-2.0 · https://github.com/RemusRD/godot-mod-overlap\n" +
      notices +
      "*/\n" +
      result.outputFiles[0].text,
  );
mkdirSync("docs", { recursive: true });
writeFileSync("docs/index.html", html);

await build({
  entryPoints: ["src/cli.js"],
  outfile: "skills/godot-mod-overlap/scripts/mod-overlap.mjs",
  bundle: true,
  format: "esm",
  target: "node22",
  platform: "node",
  minify: true,
  legalComments: "inline",
  banner: {
    js:
      "/*! Godot Mod Overlap · MPL-2.0 · https://github.com/RemusRD/godot-mod-overlap\n" +
      read("node_modules/@zip.js/zip.js/LICENSE") +
      "*/",
  },
});
