import test from "node:test";
import assert from "node:assert/strict";
import {
  ZipWriter,
  BlobWriter,
  TextReader,
} from "@zip.js/zip.js/index-native.js";
import { scan, compare, parse } from "../src/scan.js";

const code = 'extends "res://ui/shop.gd"\nfunc _ready():\n    pass';
async function zip(name, files) {
  const writer = new ZipWriter(new BlobWriter(), { useWebWorkers: false });
  for (const [file, body] of Object.entries(files))
    await writer.add(file, new TextReader(body));
  return new File([await writer.close()], name + ".zip");
}
const mod = (name) => zip(name, { "manifest.json": "{}", "a.gd": code });
test("top-level methods only, preserving original line numbers", () => {
  const text = [
    "# func nope():",
    "extends 'res://base.gd' # note",
    'var text = """',
    "func fake():",
    '"""',
    "class Inner:",
    "    func fake():",
    "static func real_name (x):",
  ].join("\r\n");
  const { base, methods } = parse(text);
  assert.equal(base, "res://base.gd");
  assert.deepEqual([...methods], [["real_name", 8]]);
});
test("same method on different base scripts is not an overlap", () => {
  assert.equal(
    compare(
      ["A", "B"],
      [
        { mod: "A", source: code },
        { mod: "B", source: code.replace("shop", "menu") },
      ],
    ).overlaps.length,
    0,
  );
});
test("two scripts from one owner do not create an overlap", () => {
  const row = { mod: "A", source: code };
  assert.deepEqual(compare(["A"], [row, row]).overlaps, []);
});
test("reports different methods separately", () => {
  const result = compare(
    ["A", "B"],
    [
      { mod: "A", source: code },
      { mod: "B", source: code.replace("_ready", "draw_item") },
    ],
  );
  assert.deepEqual(result.overlaps[0].shared, []);
});
test("reports exact owners of a shared method independent of input order", async () => {
  const files = await Promise.all([
    mod("B"),
    mod("A"),
    zip("C", { "manifest.json": "{}", "c.gd": code.replace("_ready", "test") }),
  ]);
  const result = await scan(files);
  assert.deepEqual(result, await scan(files.reverse()));
  assert.deepEqual(result.mods, ["A", "B", "C"]);
  assert.deepEqual(
    result.overlaps[0].scripts.map((s) => s.methods),
    [{ _ready: 2 }, { _ready: 2 }, {}],
  );
});
test("nearest manifest owns a script in nested packages", async () => {
  const file = await zip("bundle", {
    "mods/A/manifest.json": "{}",
    "mods/A/a.gd": code,
    "mods/A/B/manifest.json": "{}",
    "mods/A/B/b.gd": code,
    "outside.gd": code,
  });
  assert.deepEqual(
    await scan([file]),
    await scan([
      await mod("A"),
      await zip("B", { "manifest.json": "{}", "b.gd": code }),
    ]),
  );
});
test("duplicate identities are rejected", async () => {
  const a = await mod("A");
  await assert.rejects(scan([a, a]), /duplicate/);
});
test("missing manifest", async () =>
  await assert.rejects(scan([await zip("A", { "a.gd": code })]), /manifest/));
test("single mod can check dependencies without scripts", async () => {
  const single = await zip("Example", {
    "manifest.json": JSON.stringify({
      name: "Addon",
      namespace: "Kit",
      dependencies: ["Kit-Core"],
      extra: { godot: { optional_dependencies: ["Kit-Optional"] } },
    }),
  });
  const result = await scan([single]);
  assert.deepEqual(result.manifestIssues, [
    { kind: "missing", mod: "Example", target: "Kit-Core" },
  ]);
  assert.equal(result.extensions, 0);
  const core = await zip("download", {
    "manifest.json": '{"name":"Core","namespace":"Kit",}',
  });
  assert.deepEqual((await scan([single, core])).manifestIssues, []);
});
test("reports invalid manifests without losing script matches", async () => {
  const result = await scan([
    await zip("Bad", { "manifest.json": "bad", "a.gd": code }),
    await mod("Other"),
  ]);
  assert.deepEqual(
    result.manifestIssues.map((i) => i.kind),
    ["invalid", "fallback"],
  );
  assert.deepEqual(result.overlaps[0].shared, ["_ready"]);
});
test("rejects larger selections before reading", async () =>
  await assert.rejects(scan([{ size: 257 * 1024 ** 2 }]), /size/));
test("rejects unreadable archives", async () =>
  await assert.rejects(scan([new File(["bad"], "bad.zip")])));
test("ignores metadata and preserves a method called constructor", async () => {
  const file = await zip("bundle", {
    "__MACOSX/manifest.json": "{}",
    "mods/A/manifest.json": "{}",
    "mods/A/a.gd": code.replace("_ready", "constructor"),
    "mods/B/manifest.json": "{}",
    "mods/B/b.gd": code.replace("_ready", "constructor"),
  });
  const result = await scan([file]);
  assert.deepEqual(result.mods, ["A", "B"]);
  assert.deepEqual(result.overlaps[0].shared, ["constructor"]);
});
test("declared incompatibilities and repeated IDs are distinct from missing dependencies", async () => {
  const a = await zip("A", {
    "manifest.json": JSON.stringify({
      namespace: "My",
      name: "A",
      dependencies: ["My-C-1.0.0"],
      extra: { godot: { incompatibilities: ["My-B", "My-D"] } },
    }),
  });
  const b = await zip("B", {
    "manifest.json": '{"namespace":"My","name":"B"}',
  });
  const duplicate = await zip("C", {
    "manifest.json": '{"namespace":"My","name":"B"}',
  });
  const result = await scan([duplicate, b, a]);
  assert.deepEqual(result.manifestIssues, [
    { kind: "versioned", mod: "A", target: "My-C-1.0.0" },
    { kind: "incompatible", mod: "A", target: "My-B" },
    { kind: "duplicateId", mod: "C", target: "My-B" },
  ]);
});
test("trailing commas are tolerated without rewriting quoted strings", async () => {
  const only = await zip("A", {
    "manifest.json":
      '{"namespace":"My","name":"A","dependencies":["My-,}B",],}',
  });
  assert.deepEqual((await scan([only])).manifestIssues, [
    { kind: "missing", mod: "A", target: "My-,}B" },
  ]);
});
