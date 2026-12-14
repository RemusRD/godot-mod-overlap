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
test("single mod", async () =>
  await assert.rejects(scan([await mod("A")]), /pair/));
test("missing scripts", async () =>
  await assert.rejects(
    scan([
      await zip("AB", { "A/manifest.json": "{}", "B/manifest.json": "{}" }),
    ]),
    /scripts/,
  ));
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
