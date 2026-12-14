# Godot Mod Overlap

[**Compare mods in your browser**](https://remusrd.github.io/godot-mod-overlap/) · [Agent skill](skills/godot-mod-overlap/SKILL.md) · [Offline HTML](https://github.com/RemusRD/godot-mod-overlap/releases/latest) · [Español](README.es.md)

Two Godot mods work alone but break the same menu together. Where do you start? Drop their ZIPs into this tool to find which GDScript methods they both declare, down to the file and line. Or open one package to check its required dependencies. Try the built-in example without any mods.

![A sample report showing two mods changing the same GDScript method](preview.png)

## Review a match

1. Select the ZIPs together. Each mod needs a folder with a `manifest.json` and readable `.gd` files. A manifest at the ZIP root uses the ZIP name as the mod ID.
2. Expand a shared script. The green names are methods declared by more than one mod on that target. Line numbers start at 1.
3. Check how both methods call the parent, then test each mod alone and together. A shared name is a lead, not proof of a conflict.
4. Save JSON to share a report. Review the mod IDs, relative paths and method names before posting it publicly.

**Local processing.** Your files stay in the browser. The tool does not run mod code or send analytics. For offline use, download the HTML from Releases and open it in a recent Chrome browser. The hosted page is served by GitHub Pages.

## Agent and CI review

[Download the agent skill](https://github.com/RemusRD/godot-mod-overlap/releases/latest/download/godot-mod-overlap-skill.zip) or [get the standalone CLI](https://github.com/RemusRD/godot-mod-overlap/releases/latest/download/mod-overlap.mjs). Both use the same local scanner as the web app. Use Node.js 24. No npm install is needed for either download.

For a skill-aware agent, extract the ZIP into its skills directory. The folder should contain `godot-mod-overlap/SKILL.md` and `godot-mod-overlap/scripts/mod-overlap.mjs`. Example prompt for Codex:

> Use $godot-mod-overlap to compare the previous and candidate mod packs. Show new dependency warnings and shared methods, with both files and line numbers.

From a terminal, run the downloaded script directly. If using a checkout, the script lives in `skills/godot-mod-overlap/scripts/`.

```sh
node mod-overlap.mjs previous/mods-unpacked > previous.json
node mod-overlap.mjs --check --baseline previous.json candidate/mods-unpacked > review.json
```

- ZIPs and directories can be mixed. Pass each ZIP explicitly. Directory traversal skips hidden entries, symbolic links and node_modules.
- Standard output is JSON. `review` lists all findings, or only new findings when given a v0.2.0 baseline. Shared methods are keyed by target, method and set of mod owners. Moving a method to another line does not create noise. The full current result remains in `overlaps` and `manifestIssues`.
- Exit 0 means the scan completed. With `--check`, exit 1 means a finding needs review. Exit 2 means input or scan failure, with a JSON error on stderr. A zero-extension result gives no evidence about script compatibility.

## Manifest checks

The scanner checks the [Godot Mod Loader dependency lists](https://wiki.godotmodding.com/guides/modding/using_other_mods/) against the selected packages. IDs come from `namespace-name`, with a warning when a folder or archive name has to stand in. It also reports duplicate IDs and declared `extra.godot.incompatibilities`. Missing optional dependencies are ignored. Versioned dependency references require manual review.

“Missing” only means absent from this selection. The scanner cannot see what is installed, enabled or loaded in a game. It does not validate the full manifest schema.

## Scope

Built for Godot Mod Loader packages such as Brotato mods. Matches literal top-level `extends "res://…gd"` declarations and top-level functions. It does not resolve class names, relative paths, dynamic hooks, registration, load order, compiled scripts or nested ZIPs. Unused scripts can appear. A clean report cannot guarantee compatibility.

Use trusted, unencrypted ZIPs. Limit the selection to 64 ZIPs, 256 MiB combined, 20,000 entries and 32 MiB of UTF-8 scripts and manifests (4 MiB each).

## Development

Use Node.js 24 and a current Chrome installation.

```sh
npm ci --ignore-scripts
npm run build
npm test
npm run test:browser
```

Open `docs/index.html` directly. Commit the rebuilt HTML and bundled CLI with source changes. The browser test uses synthetic mods, checks the exported JSON and fails if the offline page makes an additional request.

[Report a missed match or false positive](https://github.com/RemusRD/godot-mod-overlap/issues/new). Please include a minimal original example, browser version and expected result. Keep third-party game files and private paths out of reports.

The [companion Python proposal](https://github.com/RemusRD/brotato-mods/pull/2) supports unpacked directories and command-line checks. The five-package sample produced identical script results when zipped by mod folder. Manifest reporting is specific to this project. Those packages are test inputs, not endorsements.

## License

MPL-2.0. The portable HTML includes third-party notices for zip.js and Lucide.
