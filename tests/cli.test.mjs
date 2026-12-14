import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import {
  ZipWriter,
  BlobWriter,
  TextReader,
} from "@zip.js/zip.js/index-native.js";
const cli = fileURLToPath(
  new URL(
    "../skills/godot-mod-overlap/scripts/mod-overlap.mjs",
    import.meta.url,
  ),
);
function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), "mod overlap "));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const run = (expected, ...args) => {
    const result = spawnSync(process.execPath, [cli, ...args], {
      cwd: dir,
      encoding: "utf8",
    });
    assert.equal(result.status, expected, result.stderr + " " + result.stdout);
    if (expected === 2) assert.equal(result.stdout, "");
    return JSON.parse(expected === 2 ? result.stderr : result.stdout);
  };
  function add(name, source, dependencies = []) {
    const root = join(dir, "mods", name);
    mkdirSync(root, { recursive: true });
    writeFileSync(
      join(root, "manifest.json"),
      JSON.stringify({ name, namespace: "Kit", dependencies }),
    );
    writeFileSync(join(root, "menu.gd"), source);
  }
  return { dir, run, add };
}
const menu = 'extends "res://menu.gd"\nfunc show_item():\n    pass';
test("standalone agent command detects a missing dependency and its resolution", (t) => {
  const { add, run } = setup(t);
  add("App", menu, ["Kit-Core"]);
  const first = run(1, "--check", "mods");
  assert.deepEqual(first.review, [
    { kind: "missing", mod: "App", target: "Kit-Core" },
  ]);
  assert.deepEqual(run(0, "mods"), first);
  add("Core", "extends Node");
  assert.deepEqual(run(0, "--check", "mods").review, []);
});
test("baseline ignores line shifts and detects a newly shared method", (t) => {
  const { add, dir, run } = setup(t);
  add("A", menu);
  add("B", menu);
  const before = run(1, "--check", "mods");
  assert.deepEqual(before.review, [
    {
      kind: "shared",
      method: "show_item",
      base: "res://menu.gd",
      owners: ["A", "B"],
    },
  ]);
  writeFileSync(join(dir, "old.json"), JSON.stringify(before));
  const args = ["--check", "--baseline", "old.json", "mods"];
  add("A", "\n\n" + menu);
  const shifted = run(0, ...args);
  assert.deepEqual(shifted.review, []);
  assert.equal(shifted.overlaps[0].scripts[0].methods.show_item, 4);
  for (const name of ["A", "B"]) add(name, menu + "\nfunc buy():\n    pass");
  assert.deepEqual(
    run(1, ...args).review.map((r) => r.method),
    ["buy"],
  );
});
test("agent command accepts ZIPs and directories together", async (t) => {
  const { add, dir, run } = setup(t);
  add("A", menu, ["Kit-B"]);
  const zw = new ZipWriter(new BlobWriter(), { useWebWorkers: false });
  await zw.add(
    "B/manifest.json",
    new TextReader('{"namespace":"Kit","name":"B"}'),
  );
  await zw.add("B/shop.gd", new TextReader(menu));
  writeFileSync(
    join(dir, "B.zip"),
    new Uint8Array(await (await zw.close()).arrayBuffer()),
  );
  const result = run(0, "mods", "B.zip");
  assert.deepEqual(result.manifestIssues, []);
  assert.deepEqual(result.overlaps[0].shared, ["show_item"]);
});
test("bad input never looks like a clean report", (t) => {
  const { dir, run, add } = setup(t);
  add("A", menu);
  writeFileSync(join(dir, "old.json"), "{}");
  for (const args of [
    [],
    ["--baseline", "old.json", "mods"],
    ["--missing"],
    ["unknown.zip"],
  ])
    assert.ok(run(2, ...args).error);
});
