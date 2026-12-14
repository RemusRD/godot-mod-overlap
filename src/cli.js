// SPDX-License-Identifier: MPL-2.0
import { openAsBlob } from "node:fs";
import { lstat, readFile, opendir } from "node:fs/promises";
import { resolve, basename, join } from "node:path";
import { parseArgs } from "node:util";
import { scan } from "./scan.js";

const help = `Usage: node mod-overlap.mjs [--check] [--baseline previous.json] <folder-or-zip>...
Print a JSON report. Supply one package to check dependencies, or multiple mods to compare scripts.
--check returns 1 for review findings. With --baseline, only new findings count.
Input errors return 2. Use -- before paths beginning with a dash.`;

async function* walk(dir, prefix = "") {
  for await (const file of await opendir(dir)) {
    if (
      file.name.startsWith(".") ||
      file.isSymbolicLink() ||
      file.name === "node_modules"
    )
      continue;
    const path = join(dir, file.name),
      name = prefix + file.name;
    if (file.isDirectory()) yield* walk(path, name + "/");
    else if (
      file.isFile() &&
      (file.name === "manifest.json" || file.name.endsWith(".gd"))
    ) {
      yield {
        name,
        size: (await lstat(path)).size,
        read: () => readFile(path),
      };
    }
  }
}

async function input(arg) {
  const path = resolve(arg),
    stat = await lstat(path);
  if (stat.isDirectory())
    return { name: basename(path), size: 0, localEntries: walk(path) };
  if (!stat.isFile())
    throw new Error("Expected a regular ZIP file or directory");
  return new File([await openAsBlob(path)], basename(path));
}

function findings(report) {
  const items = [...report.manifestIssues];
  for (const { base, shared, scripts } of report.overlaps) {
    for (const method of shared) {
      const owners = [
        ...new Set(
          scripts
            .filter((s) => Object.hasOwn(s.methods, method))
            .map((s) => s.mod),
        ),
      ].sort();
      items.push({ kind: "shared", base, method, owners });
    }
  }
  return items;
}

const key = (f) =>
  JSON.stringify(
    f.kind === "shared"
      ? [f.kind, f.base, f.method, f.owners]
      : [f.kind, f.mod, f.target],
  );

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: "boolean", short: "h" },
      check: { type: "boolean" },
      baseline: { type: "string" },
    },
  });
  if (values.help) {
    console.log(help);
    return;
  }
  if (!positionals.length || positionals.length > 64) throw new Error(help);
  const report = await scan(await Promise.all(positionals.map(input)));
  let review = findings(report);
  if (values.baseline !== undefined) {
    const before = JSON.parse(await readFile(values.baseline, "utf8"));
    const known = new Set(findings(before).map(key));
    review = review.filter((f) => !known.has(key(f)));
  }
  console.log(
    JSON.stringify(
      { ...report, review, comparedToBaseline: values.baseline !== undefined },
      null,
      2,
    ),
  );
  if (values.check && review.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(JSON.stringify({ error: error.message }));
  process.exitCode = 2;
});
