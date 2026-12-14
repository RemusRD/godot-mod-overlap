import { chromium } from "playwright";
import {
  ZipWriter,
  BlobWriter,
  TextReader,
} from "@zip.js/zip.js/index-native.js";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
});
try {
  const page = await browser.newPage({ locale: "en-US" });
  const url = new URL("../docs/index.html", import.meta.url).href;
  const requests = [],
    errors = [];
  page.on("request", (req) => requests.push(req.url()));
  page.on("pageerror", (err) => errors.push(err.message));
  page.setDefaultTimeout(5000);
  await page.goto(url);
  await page.click("#demo");
  assert.equal(await page.textContent("#summary"), "1 shared method");
  await page.click("#lang");
  assert.equal(await page.textContent("#summary"), "1 método compartido");
  assert.match(await page.textContent("#checks"), /Local-MenuKit/);
  await page.click("#reset");
  const writer = new ZipWriter(new BlobWriter(), { useWebWorkers: false });
  for (const name of ["A", "B"]) {
    await writer.add(
      name + "/manifest.json",
      new TextReader(
        JSON.stringify({
          name,
          namespace: "Kit",
          dependencies: name === "A" ? ["Kit-B", "Kit-Missing"] : [],
        }),
      ),
    );
    await writer.add(
      name + "/menu.gd",
      new TextReader('extends "res://menu.gd"\nfunc _ready():\n    pass'),
    );
  }
  const blob = await writer.close();
  const file = {
    name: "pair.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(await blob.arrayBuffer()),
  };
  await page.setInputFiles("#files", { ...file, buffer: Buffer.from("bad") });
  await page.waitForFunction(() =>
    document.querySelector("#status").textContent.startsWith("No se pudo"),
  );
  await page.setInputFiles("#files", file);
  await page.waitForSelector("#results:visible");
  assert.match(await page.textContent("#checks"), /Kit-Missing/);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.click("#download"),
  ]);
  const report = JSON.parse(readFileSync(await download.path()));
  assert.deepEqual(report.manifestIssues, [
    { kind: "missing", mod: "A", target: "Kit-Missing" },
  ]);
  assert.deepEqual(report.mods, ["A", "B"]);
  assert.deepEqual(
    report.overlaps[0].scripts.map((s) => s.methods),
    [{ _ready: 2 }, { _ready: 2 }],
  );
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, [url]);
  console.log(
    "Offline scan, language switch, recovery, export and layout passed.",
  );
} finally {
  await browser.close();
}
