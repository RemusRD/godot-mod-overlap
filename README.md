# Godot Mod Overlap

[**Compare mods in your browser**](https://remusrd.github.io/godot-mod-overlap/) · [Offline HTML](https://github.com/RemusRD/godot-mod-overlap/releases/latest) · [Español](README.es.md)

Two Godot mods work alone but break the same menu together. Where do you start? Drop their ZIPs into this tool to find which GDScript methods they both declare, down to the file and line. Try the built-in example without any mods.

![A sample report showing two mods changing the same GDScript method](preview.png)

## Review a match

1. Select the ZIPs together. Each mod needs a folder with a `manifest.json` and readable `.gd` files. A manifest at the ZIP root uses the ZIP name as the mod ID.
2. Expand a shared script. The green names are methods declared by more than one mod on that target. Line numbers start at 1.
3. Check how both methods call the parent, then test each mod alone and together. A shared name is a lead, not proof of a conflict.
4. Save JSON to share a report. Review the mod IDs, relative paths and method names before posting it publicly.

**Local processing.** Your files stay in the browser. The tool does not run mod code or send analytics. For offline use, download the HTML from Releases and open it in a recent Chrome browser. The hosted page is served by GitHub Pages.

## Scope

Built for Godot Mod Loader packages such as Brotato mods. Matches literal top-level `extends "res://…gd"` declarations and top-level functions. It does not resolve class names, relative paths, dynamic hooks, registration, load order, compiled scripts or nested ZIPs. Unused scripts can appear. A clean report cannot guarantee compatibility.

Use trusted, unencrypted ZIPs. Limit the selection to 64 ZIPs, 256 MiB combined, 20,000 entries and 32 MiB of UTF-8 scripts (4 MiB each). Manifest files mark directories. Their contents are not validated.

## Development

Use Node.js 24 and a current Chrome installation.

```sh
npm ci --ignore-scripts
npm test
npm run build
npm run test:browser
```

Open `docs/index.html` directly. Commit the rebuilt file with source changes. The browser test uses synthetic mods, checks the exported JSON and fails if the offline page makes an additional request.

[Report a missed match or false positive](https://github.com/RemusRD/godot-mod-overlap/issues/new). Please include a minimal original example, browser version and expected result. Keep third-party game files and private paths out of reports.

The [companion Python proposal](https://github.com/RemusRD/brotato-mods/pull/2) supports unpacked directories and command-line checks. Its five-package sample produced the same JSON here when zipped by mod folder. Those packages are test inputs, not endorsements.

## License

MPL-2.0. The portable HTML includes third-party notices for zip.js and Lucide.
